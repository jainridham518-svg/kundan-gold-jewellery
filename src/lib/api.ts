const rawBase = (import.meta as any).env?.VITE_API_BASE_URL || '';
export const API_BASE = rawBase.replace(/\/$/, '');

export function apiUrl(path: string): string {
  if (!path.startsWith('/')) return `${API_BASE}/${path}`;
  return `${API_BASE}${path}`;
}

export function mediaUrl(path: string): string {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) return path;
  if (path.startsWith('/uploads/') && API_BASE) {
    return `${API_BASE}${path}`;
  }
  return path;
}
