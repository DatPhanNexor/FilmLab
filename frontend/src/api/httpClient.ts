export const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'http://localhost:3000/api/v1';

export const SUPABASE_URL = ((import.meta.env.VITE_SUPABASE_URL as string | undefined) || '')
  .trim()
  .replace(/\/+$/, '');

export const SUPABASE_PUBLISHABLE_KEY = (
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) || ''
).trim();

export const IS_SUPABASE_CONFIGURED = Boolean(
  SUPABASE_URL.startsWith('https://') &&
    !SUPABASE_URL.includes('YOUR_PROJECT_REF') &&
    SUPABASE_PUBLISHABLE_KEY &&
    !SUPABASE_PUBLISHABLE_KEY.includes('YOUR_'),
);

export const IS_DEMO_MODE =
  (import.meta.env.VITE_DEMO_MODE as string | undefined) === 'true' ||
  import.meta.env.MODE === 'test';

const TOKEN_STORAGE_KEY = 'filmlab_access_token';
const ALLOWED_CALLBACK_PREFIXES = [
  'http://localhost:5173/auth/callback',
  'http://127.0.0.1:5173/auth/callback',
  'filmlab://auth-callback',
];

export function validateSafeAuthRedirectUrl(rawUrl: string): boolean {
  if (ALLOWED_CALLBACK_PREFIXES.some((prefix) => rawUrl.startsWith(prefix))) {
    return true;
  }
  if (typeof window !== 'undefined' && window.location.origin) {
    return rawUrl.startsWith(`${window.location.origin}/auth/callback`);
  }
  return false;
}

export async function supabaseAuthRequest<T>(
  path: string,
  options: { method?: string; body?: unknown; accessToken?: string } = {},
): Promise<T> {
  if (!IS_SUPABASE_CONFIGURED) {
    throw new ApiError(503, 'Supabase Auth is not configured for this environment');
  }
  const res = await fetch(`${SUPABASE_URL}/auth/v1${path}`, {
    method: options.method ?? 'POST',
    headers: {
      'content-type': 'application/json',
      apikey: SUPABASE_PUBLISHABLE_KEY,
      ...(options.accessToken ? { authorization: `Bearer ${options.accessToken}` } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as {
      msg?: string;
      error_description?: string;
      message?: string;
    };
    throw new ApiError(
      res.status,
      errBody.error_description || errBody.msg || errBody.message || `Supabase Auth HTTP ${res.status}`,
    );
  }
  if (res.status === 204) return {} as T;
  return (await res.json()) as T;
}

export function getStoredAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredAccessToken(token: string | null) {
  if (typeof window === 'undefined') return;
  if (token) window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  else window.localStorage.removeItem(TOKEN_STORAGE_KEY);
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly errorCode?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiRequest<T>(
  path: string,
  options: { method?: string; body?: unknown; headers?: Record<string, string> } = {},
): Promise<T> {
  const token = getStoredAccessToken();
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method ?? 'GET',
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(options.headers ?? {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { detail?: string; errorCode?: string };
    throw new ApiError(res.status, errBody.detail || `HTTP ${res.status}`, errBody.errorCode);
  }
  return (await res.json()) as T;
}
