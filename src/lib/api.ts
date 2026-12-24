let csrf = '';

export class ApiError extends Error {
  constructor(message: string, public status: number, public code: string) {
    super(message);
    this.name = 'ApiError';
  }
}

export function setCsrf(token: string) {
  csrf = token;
}

export async function api<T>(path: string, options: {
  method?: string; body?: object | FormData; signal?: AbortSignal;
} = {}): Promise<T> {
  const { method = 'GET', body, signal } = options;
  const headers = new Headers({ Accept: 'application/json' });
  if (method !== 'GET' && csrf) headers.set('X-CSRF-Token', csrf);
  if (body && !(body instanceof FormData)) headers.set('Content-Type', 'application/json');

  const response = await fetch('/api/' + path, {
    method, headers, signal, cache: 'no-store', credentials: 'same-origin',
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload || !('data' in payload)) {
    const unavailable = response.status === 404 && !payload;
    const status = unavailable ? 503 : response.status;
    if (status === 401) window.dispatchEvent(new Event('portfolio:session-expired'));
    throw new ApiError(
      payload?.error?.message || (unavailable ? 'Backend portofolio belum terpasang.' : 'Layanan sedang tidak dapat diakses.'),
      status, payload?.error?.code || (unavailable ? 'SETUP_REQUIRED' : 'UNAVAILABLE'),
    );
  }
  if (typeof payload.data?.csrf === 'string') setCsrf(payload.data.csrf);
  return payload.data as T;
}

export function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : 'Tidak dapat terhubung. Silakan coba lagi.';
}
