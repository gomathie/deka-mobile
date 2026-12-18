export type Profile = {
  user: { id: number; locale: string; name: string };
  companies: { id: number; name: string; currency: string }[];
  capabilities: Record<string, { owner_home: boolean; approvals: string[]; push: boolean; driver?: boolean }>;
};

type Storage = {
  read(): Promise<string | null>;
  save(token: string): Promise<void>;
  wipe(): Promise<void>;
};

export class RequestError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function createSession(base: string, storage: Storage, signedOut: () => void) {
  let profile: Profile | undefined;
  let company: number | undefined;
  let generation = 0;
  let clearing: Promise<void> | undefined;

  function clear() {
    if (clearing) return clearing;
    generation++;
    profile = undefined;
    company = undefined;
    clearing = storage.wipe().finally(() => {
      clearing = undefined;
      signedOut();
    });
    return clearing;
  }

  async function send<T>(path: string, body?: unknown, key?: string): Promise<T> {
    const current = generation;
    const headers: Record<string, string> = { Accept: 'application/json' };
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
    const multipart = body instanceof FormData;
    if (body !== undefined && !multipart) headers['Content-Type'] = 'application/json';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const result = await fetch(base + path, {
        method: body === undefined ? 'GET' : 'POST', headers,
        body: multipart ? body : JSON.stringify(body), signal: controller.signal,
      });
      // A late response must never expire or populate a newer session.
      if (current !== generation) throw new RequestError(401, 'session');
      if (result.status === 401 && path !== '/login') {
        await clear();
        throw new RequestError(401, 'session');
      }
      const data = result.status === 204 ? undefined : await result.json().catch(() => null);
      if (current !== generation) throw new RequestError(401, 'session');
      if (!result.ok) throw new RequestError(result.status, data?.errors?.login?.[0] ?? data?.message ?? 'request');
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
    return me;
  }

  let busy = false;
  return {
    async login(login: string, password: string) {
      if (busy || profile || clearing) throw new RequestError(409, 'busy');
      busy = true;
      try {
        const result = await send<{ token: string }>('/login', {
          login: login.trim(), password, abilities: ['read', 'write'],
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
    choose(id: number) {
      if (company || !profile?.companies.some(c => c.id === id)) throw new RequestError(403, 'company');
      company = id;
    },
    get company() { return company; },
    get access() { return company ? profile?.capabilities[company] : undefined; },
    request<T>(path: string, body?: unknown, key?: string) {
      if (!company || !/^\/[a-z][a-z0-9/-]*(\?[^#]*)?$/.test(path) || /^\/(login|logout|me)(\?|$)/.test(path))
        throw new RequestError(403, 'scope');
      return send<T>(path, body, key);
    },
    async logout() {
      try {
        if (company) await send('/logout', {});
      } finally {
        if (profile) await clear();
      }
    },
  };
}
