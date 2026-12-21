import { QueryClient, QueryClientProvider, useQueries, useQuery } from '@tanstack/react-query';
import Constants from 'expo-constants';
import * as Crypto from 'expo-crypto';
import { getLocales } from 'expo-localization';
import { useNetworkState } from 'expo-network';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { applyDirection, i18n, pickLanguage, setupI18n, type Language } from '@/i18n';
import { createApi, type Page } from '@/lib/api';
import { isUnreachable, readThrough } from '@/lib/cached';
import { getPref, setPref, sqliteCache, sqliteQueueStore } from '@/lib/db';
import { clearInvoicePdfs } from '@/lib/invoice-pdf';
import { nativeSession } from '@/lib/native-session';
import { createQueue, type QueueItem } from '@/lib/queue';
import { serverAddress } from '@/lib/server-address';
import { RequestError, type Profile } from '@/lib/session';

/** The server address comes from the build (.env, EAS); see README and serverAddress for {metro}. */
export const API_URL = serverAddress(process.env.EXPO_PUBLIC_API_URL, Constants.expoConfig?.hostUri, __DEV__);

setupI18n('en');

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Queries run even offline so readThrough can answer with the saved copy.
      networkMode: 'always',
      staleTime: 30_000,
      retry: (count, error) => count < 1 && isUnreachable(error) && error instanceof RequestError,
    },
    mutations: { networkMode: 'always', retry: false },
  },
});

let notify: () => void = () => {};

// Protected decision "401 wipes everything": the native session wipes the
// token, then these two clear the cache and the outbox, then sign-in shows.
const session = nativeSession(
  API_URL || 'http://unset.invalid',
  async () => {
    queryClient.clear();
    // An invoice PDF opened on this phone is cached customer data too.
    await Promise.all([sqliteCache.clear(), clearInvoicePdfs()]);
  },
  () => sqliteQueueStore.clear(),
  () => notify(),
  () => i18n.language || 'en',
);

const queue = createQueue(sqliteQueueStore, {
  send: (path, init) => session.request(path, init),
  company: () => session.company,
  uuid: () => Crypto.randomUUID(),
  changed: () => notify(),
});

const api = createApi(session);

const readProfile = () => session.profile;
const readCompany = () => session.company;

type Saved = { profile: Profile; company?: number };
type Status = 'starting' | 'signed-out' | 'choose-company' | 'ready';

type AppValue = {
  status: Status;
  online: boolean;
  profile?: Profile;
  company?: Profile['companies'][number];
  access: NonNullable<typeof session.access>;
  outbox: QueueItem[];
  language: Language;
  api: typeof api;
  queue: typeof queue;
  session: typeof session;
  hasServer: boolean;
  /** Resolves true when DEKA must be reopened to change reading direction (Arabic). */
  setLanguage(language: Language): Promise<boolean>;
  signIn(login: string, password: string): Promise<void>;
  chooseCompany(id: number): void;
  signOut(): Promise<void>;
  newKey(): string;
};

const AppContext = createContext<AppValue | null>(null);

export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp outside AppProvider');
  return value;
}

/** Reads from the server, falling back to the last saved copy when unreachable. */
export function useServerQuery<T>(key: (string | number)[], fetcher: () => Promise<T>, options: { enabled?: boolean; keep?: (data: T) => unknown } = {}) {
  const { status, company } = useApp();
  const cacheKey = [company?.id ?? 0, ...key].join(':');
  return useQuery({
    queryKey: [company?.id ?? 0, ...key],
    queryFn: () => readThrough(sqliteCache, cacheKey, fetcher, { keep: options.keep }),
    enabled: status === 'ready' && (options.enabled ?? true),
  });
}

/**
 * A list read page by page through the same saved-copy cache: page 1 shows
 * at once offline, "Show more" asks for the next page. Rows keep the server's
 * order; nothing is counted or summed here.
 */
export function useServerPages<T>(key: (string | number)[], fetchPage: (page: number) => Promise<Page<T>>, pages: number, options: { enabled?: boolean } = {}) {
  const { status, company } = useApp();
  const results = useQueries({
    queries: Array.from({ length: Math.max(1, pages) }, (_, i) => {
      const page = i + 1;
      return {
        queryKey: [company?.id ?? 0, ...key, 'page', page],
        queryFn: () => readThrough(sqliteCache, [company?.id ?? 0, ...key, 'page', page].join(':'), () => fetchPage(page)),
        enabled: status === 'ready' && (options.enabled ?? true),
      };
    }),
  });
  const first = results[0];
  const last = results[results.length - 1];
  return {
    rows: results.flatMap(result => result.data?.data.data ?? []),
    /** How many there are in all, as the server says. */
    total: first.data?.data.meta?.total,
    isPending: first.isPending,
    error: first.error,
    moreError: results.length > 1 ? last.error : null,
    loadingMore: results.length > 1 && last.isPending,
    hasMore: Boolean(last.data?.data.links?.next) || Boolean(last.data && last.data.data.meta && last.data.data.meta.current_page < last.data.data.meta.last_page),
    fromCache: Boolean(first.data?.fromCache),
    savedAt: first.data?.savedAt,
    isRefetching: results.some(result => result.isRefetching),
    refetch: () => Promise.all(results.map(result => result.refetch())),
  };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [started, setStarted] = useState(false);
  const [outbox, setOutbox] = useState<QueueItem[]>([]);
  const [language, setLanguageState] = useState<Language>('en');
  const network = useNetworkState();
  const online = network.isConnected !== false && network.isInternetReachable !== false;
  const explicitLanguage = useRef(false);

  useEffect(() => {
    notify = () => {
      void queue.items().then(setOutbox).catch(() => {});
    };
    return () => { notify = () => {}; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const saved = await getPref('language').catch(() => null);
      explicitLanguage.current = Boolean(saved);
      const lang = pickLanguage([saved, ...getLocales().map(locale => locale.languageCode)]);
      await i18n.changeLanguage(lang);
      // Takes effect from the next start (React Native reads it at launch).
      applyDirection(lang);
      if (!cancelled) setLanguageState(lang);
      try {
        await session.restore();
      } catch (error) {
        // No connection at start: carry on with the last profile for offline work.
        if (!(error instanceof RequestError)) {
          const last = await sqliteCache.read<Saved>('session').catch(() => null);
          if (last) session.resume(last.data);
        }
      }
      if (!cancelled) {
        setOutbox(await queue.items().catch(() => []));
        setStarted(true);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // The session lives outside React, so it must be subscribed to. Read plainly
  // during render, a sign-in that worked never reached the screen, and the
  // React Compiler (on in app.json) keeps the first, empty values for good:
  // the person stayed on sign-in and a second try said "Something went wrong"
  // (found on the owner's phone, 2026-12-19). Test: tests/screens/app-state.
  const profile = useSyncExternalStore(session.subscribe, readProfile);
  const companyId = useSyncExternalStore(session.subscribe, readCompany);

  // Remember who was signed in, for an offline start. Wiped with the cache.
  useEffect(() => {
    if (profile) void sqliteCache.write('session', { profile, company: companyId } satisfies Saved, new Date().toISOString()).catch(() => {});
  }, [profile, companyId]);

  // The person's own language from the server, unless chosen on this phone.
  useEffect(() => {
    if (!profile || explicitLanguage.current) return;
    const lang = pickLanguage([profile.user.language]);
    if (lang !== i18n.language) void i18n.changeLanguage(lang).then(() => { applyDirection(lang); setLanguageState(lang); });
  }, [profile]);

  const ready = started && Boolean(profile) && Boolean(companyId);

  // Send waiting work when the phone is online, on start, and when it comes back.
  useEffect(() => {
    if (ready && online) void queue.flush().catch(() => {});
  }, [ready, online]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active' && ready && online) void queue.flush().catch(() => {});
    });
    return () => sub.remove();
  }, [ready, online]);

  const setLanguage = useCallback(async (lang: Language) => {
    explicitLanguage.current = true;
    await i18n.changeLanguage(lang);
    setLanguageState(lang);
    await setPref('language', lang).catch(() => {});
    // Server texts (statuses, names) come in the chosen language on the next read.
    void queryClient.invalidateQueries();
    return applyDirection(lang);
  }, []);

  const value = useMemo<AppValue>(() => ({
    status: !started ? 'starting' : !profile ? 'signed-out' : !companyId ? 'choose-company' : 'ready',
    online,
    profile,
    company: profile?.companies.find(c => c.id === companyId),
    access: (companyId ? profile?.capabilities[companyId] : undefined) ?? {},
    outbox,
    language,
    api,
    queue,
    session,
    hasServer: Boolean(API_URL),
    setLanguage,
    async signIn(login, password) {
      await session.login(login, password);
    },
    chooseCompany(id) {
      session.choose(id);
      void queue.flush().catch(() => {});
    },
    async signOut() {
      await session.logout().catch(() => {});
    },
    newKey: () => Crypto.randomUUID(),
  }), [started, profile, companyId, online, outbox, language, setLanguage]);

  return (
    <QueryClientProvider client={queryClient}>
      <AppContext.Provider value={value}>{children}</AppContext.Provider>
    </QueryClientProvider>
  );
}
