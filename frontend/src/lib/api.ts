const TOKEN_KEY = 'quiet-campus-token';
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export interface AuthenticatedUser {
  id: string;
  email: string;
  full_name: string;
  role: 'student' | 'teacher' | 'admin' | 'owner' | 'canteen_owner' | 'xerox_owner';
}

export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

export function getAuthToken() {
  return window.sessionStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string) {
  window.sessionStorage.setItem(TOKEN_KEY, token);
}

export function clearAuthToken() {
  window.sessionStorage.removeItem(TOKEN_KEY);
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const token = getAuthToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;
  const response = await fetch(url, { ...init, headers });
  const responseText = await response.text();

  // Try to parse as JSON, but handle HTML error pages gracefully
  let payload: unknown;
  try {
    payload = responseText ? JSON.parse(responseText) : null;
  } catch (e) {
    // Response is not valid JSON (e.g., HTML error page)
    // Use the text as the error message
    payload = { error: responseText.substring(0, 200) };
  }

  if (!response.ok) {
    const message = typeof payload === 'object' && payload !== null && 'error' in payload
      ? String(payload.error)
      : `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status);
  }
  return payload as T;
}

export async function apiDownload(path: string): Promise<Blob> {
  const headers = new Headers();
  const token = getAuthToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const response = await fetch(`${API_BASE_URL}${path}`, { headers });
  if (!response.ok) {
    const responseText = await response.text();
    let message = `Request failed with status ${response.status}`;
    try {
      const payload = JSON.parse(responseText) as { error?: string };
      if (payload.error) message = payload.error;
    } catch {
      if (responseText) message = responseText.slice(0, 200);
    }
    throw new ApiError(message, response.status);
  }
  return response.blob();
}
