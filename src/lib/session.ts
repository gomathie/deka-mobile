export type Capabilities = {
  owner_home?: boolean;
  approvals?: boolean;
  push?: boolean;
  driver?: boolean;
  /** Fleet booking (lead, 2026-12-22): request a vehicle; review everyone's requests. */
  fleet_booking?: boolean;
  fleet_booking_review?: boolean;
  /** Draft sales (plan MA-A4; flag name proposed to the lead 2026-12-22): start a quotation, also offline. */
  sales?: boolean;
  // Requested from the lead 2026-12-18 (agent-chat): one flag per work area.
  // A missing flag hides the area; the server refuses regardless.
  accounting?: boolean;
  payments?: boolean;
  expenses?: boolean;
  inventory?: boolean;
  transfers?: boolean;
  stock_count?: boolean;
  manufacturing?: boolean;
  quality_check?: boolean;
  procedures?: boolean;
  // Water factory gate, one flag per duty (plan 13 §8, lead 2026-12-21).
  materials?: boolean;
  bagger_register?: boolean;
  gate_sale?: boolean;
  gate_loading?: boolean;
  invoice_waiting?: boolean;
  gate_collections?: boolean;
  /** May record money for a guard who has no smartphone (D-GF-16). */
  gate_collections_for_others?: boolean;
  handover?: boolean;
  day_close?: boolean;
  /** The manager's duty to decide differences (lead, GF-9: flag `differences`). */
  differences?: boolean;
};

export type Profile = {
  user: { id: number; language: string | null; name: string; email?: string; username?: string };
  /** `timezone` (IANA name) added by the lead (14:40) for the overdue rule. */
  companies: { id: number; name: string; currency: string; timezone?: string | null }[];
  default_company_id?: number;
  capabilities: Record<string, Capabilities>;
};

export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

// `file`: the answer is a document (an invoice PDF), read as bytes. It goes
// through the same headers and the same 401 rule as every other call, so the
// token never has to be put in a download URL (protected decision MA-D4).
export type RequestInit = { method?: Method; body?: unknown; key?: string; file?: boolean };

type Storage = {
  read(): Promise<string | null>;
  save(token: string): Promise<void>;
  wipe(): Promise<void>;
};

export class RequestError extends Error {
  readonly status: number;
  readonly errors?: Record<string, string[]>;
  constructor(status: number, message: string, errors?: Record<string, string[]>) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

export function createSession(
  base: string,
  storage: Storage,
  signedOut: () => void,
  language: () => string = () => 'en',
) {
  let profile: Profile | undefined;
  let company: number | undefined;
  let generation = 0;
  let clearing: Promise<void> | undefined;
  const listeners = new Set<() => void>();
  const changed = () => listeners.forEach(listener => listener());

  function clear() {
    if (clearing) return clearing;
    generation++;
    profile = undefined;
    company = undefined;
    clearing = storage.wipe().finally(() => {
      clearing = undefined;
      signedOut();
      changed();
    });
    return clearing;
  }

  async function send<T>(path: string, init: RequestInit = {}): Promise<T> {
    const { body, key, file } = init;
    const method = init.method ?? (body === undefined ? 'GET' : 'POST');
    const current = generation;
    // Accept-Language: record data (statuses, names) comes translated by the server.
    const headers: Record<string, string> = { Accept: file ? 'application/pdf, application/json' : 'application/json', 'Accept-Language': language() };
    if (path !== '/login') {
      // Only bootstrap can run before the server supplies the allowed companies.
      if (path !== '/me') {
        if (!company) throw new RequestError(403, 'company');
        headers['X-Company-Id'] = String(company);
      }
      const token = await storage.read();
      if (!token || current !== generation) throw new RequestError(401, 'session');
      headers.Authorization = 'Bearer ' + token;
    }
    if (key) headers['Idempotency-Key'] = key;
    const multipart = typeof FormData !== 'undefined' && body instanceof FormData;
    if (body !== undefined && !multipart) headers['Content-Type'] = 'application/json';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), multipart || file ? 60000 : 15000);
    try {
      const result = await fetch(base + path, {
        method, headers,
        body: body === undefined ? undefined : multipart ? (body as FormData) : JSON.stringify(body),
        signal: controller.signal,
      });
      // A late response must never expire or populate a newer session.
      if (current !== generation) throw new RequestError(401, 'session');
      if (result.status === 401 && path !== '/login') {
        await clear();
        throw new RequestError(401, 'session');
      }
      if (file && result.ok) {
        const bytes = await result.arrayBuffer();
        if (current !== generation) throw new RequestError(401, 'session');
        return bytes as T;
      }
      const data = result.status === 204 ? undefined : await result.json().catch(() => null);
      if (current !== generation) throw new RequestError(401, 'session');
      if (!result.ok) {
        throw new RequestError(result.status, data?.errors?.login?.[0] ?? data?.message ?? 'request', data?.errors);
      }
      if (data === null) throw new RequestError(502, 'response');
      return data as T;
    } finally {
      clearTimeout(timeout);
    }
  }

  async function bootstrap() {
    const me = await send<Profile>('/me');
    profile = me;
    company = me.companies.length === 1 ? me.companies[0].id : undefined;
    changed();
    return me;
  }

  let busy = false;
  return {
    async login(login: string, password: string) {
      if (busy || profile || clearing) throw new RequestError(409, 'busy');
      busy = true;
      try {
        const result = await send<{ token: string }>('/login', {
          body: { login: login.trim(), password, abilities: ['read', 'write'] },
        });
        if (!result.token) throw new RequestError(502, 'response');
        await storage.save(result.token);
        try { return await bootstrap(); }
        catch (error) {
          if (await storage.read()) await clear();
          throw error;
        }
      } finally { busy = false; }
    },
    async restore() {
      if (await storage.read()) return bootstrap();
    },
    /**
     * Opening the app with no connection: use the last profile seen with the
     * saved token so offline work can go on. The server still checks the token
     * on the next call, and a 401 then wipes everything as usual.
     */
    resume(saved: { profile: Profile; company?: number }) {
      if (profile || clearing) return;
      profile = saved.profile;
      const allowed = saved.profile.companies.some(c => c.id === saved.company);
      company = allowed ? saved.company : saved.profile.companies.length === 1 ? saved.profile.companies[0].id : undefined;
      changed();
    },
    /** Only a company the server listed for this person can be opened (plan MA-D3). */
    choose(id: number) {
      if (!profile?.companies.some(c => c.id === id)) throw new RequestError(403, 'company');
      company = id;
      changed();
    },
    get profile() { return profile; },
    get company() { return company; },
    get access(): Capabilities | undefined { return company ? profile?.capabilities[company] : undefined; },
    /** A document the server sends, as bytes (see RequestInit.file). */
    file(path: string) {
      return this.request<ArrayBuffer>(path, { file: true });
    },
    request<T>(path: string, init?: RequestInit) {
      if (!company || !/^\/[a-z][a-z0-9/_-]*(\?[^#]*)?$/.test(path) || /^\/(login|logout|me)(\?|$)/.test(path))
        throw new RequestError(403, 'scope');
      return send<T>(path, init);
    },
    // Push device registration lives under /me but is company-scoped (lead, 2026-12-18).
    device<T>(init: RequestInit & { id?: number }) {
      if (!company) throw new RequestError(403, 'scope');
      return send<T>(init.id ? '/me/devices/' + init.id : '/me/devices', init);
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    async logout() {
      try {
        if (company) await send('/logout', { body: {} });
      } finally {
        if (profile) await clear();
      }
    },
  };
}

export type Session = ReturnType<typeof createSession>;
