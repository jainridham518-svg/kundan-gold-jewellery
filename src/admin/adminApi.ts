import { apiUrl } from '../lib/api.ts';

let csrfTokenMemory = '';

export function setCsrfToken(token: string) {
  csrfTokenMemory = token || '';
}

export function getCsrfToken(): string {
  return csrfTokenMemory;
}

export async function adminFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const method = (init.method || 'GET').toUpperCase();
  const headers = new Headers(init.headers || {});

  if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && csrfTokenMemory) {
    headers.set('X-CSRF-Token', csrfTokenMemory);
  }

  return fetch(apiUrl(path), {
    ...init,
    credentials: 'include',
    headers,
  });
}
