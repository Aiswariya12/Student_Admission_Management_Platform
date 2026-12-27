import { useSyncExternalStore } from 'react';
import type { UserRoleType } from '../../shared/types.ts';

export interface AuthSessionUser {
  user_id: number;
  email: string;
  full_name: string;
  role: UserRoleType;
}

const TOKEN_KEY = 'eduadmit_jwt';
const USER_KEY = 'eduadmit_user';
export const AUTH_CHANGE_EVENT = 'eduadmit-auth-change';

let cachedTokenRaw: string | null = null;
let cachedUserRaw: string | null = null;
let cachedUserObj: AuthSessionUser | null = null;

function notifyAuthChange(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
  }
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function isTokenValid(token: string | null): boolean {
  if (!token) return false;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64)) as { exp?: number };
    if (typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now()) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function getStoredUser(): AuthSessionUser | null {
  const token = getStoredToken();
  if (!isTokenValid(token)) {
    cachedTokenRaw = null;
    cachedUserRaw = null;
    cachedUserObj = null;
    return null;
  }
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(USER_KEY);
  } catch {
    raw = null;
  }
  if (!raw) {
    cachedTokenRaw = token;
    cachedUserRaw = null;
    cachedUserObj = null;
    return null;
  }
  if (token === cachedTokenRaw && raw === cachedUserRaw) {
    return cachedUserObj;
  }
  try {
    const parsed = JSON.parse(raw) as AuthSessionUser;
    cachedTokenRaw = token;
    cachedUserRaw = raw;
    cachedUserObj = parsed;
    return parsed;
  } catch {
    cachedTokenRaw = null;
    cachedUserRaw = null;
    cachedUserObj = null;
    return null;
  }
}

function subscribeAuthStore(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key === TOKEN_KEY || e.key === USER_KEY) {
      callback();
    }
  };
  window.addEventListener(AUTH_CHANGE_EVENT, callback);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(AUTH_CHANGE_EVENT, callback);
    window.removeEventListener('storage', onStorage);
  };
}

/** Reactive auth snapshot hook synchronized across actions and browser tabs. */
export function useAuthUser(): AuthSessionUser | null {
  return useSyncExternalStore(subscribeAuthStore, getStoredUser, () => null);
}

export function getRoleHomePath(role: UserRoleType): string {
  switch (role) {
    case 'APPLICANT':
      return '/applicant/dashboard';
    case 'DOC_VERIFIER':
      return '/verifier/workbench';
    case 'ADMISSION_OFFICER':
      return '/officer/merit';
    case 'SUPER_ADMIN':
      return '/officer/analytics';
  }
}

export function setAuthSession(token: string, user: AuthSessionUser): void {
  const serialized = JSON.stringify(user);
  cachedTokenRaw = token;
  cachedUserRaw = serialized;
  cachedUserObj = user;
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, serialized);
  notifyAuthChange();
}

export function clearAuthSession(): void {
  const hadSession = Boolean(localStorage.getItem(TOKEN_KEY) || localStorage.getItem(USER_KEY));
  cachedTokenRaw = null;
  cachedUserRaw = null;
  cachedUserObj = null;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  if (hadSession) {
    notifyAuthChange();
  }
}

export class ApiError extends Error {
  status: number;
  data: Record<string, unknown>;
  constructor(status: number, message: string, data: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export async function apiFetch<T = unknown>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (token && isTokenValid(token)) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...options, headers });

  if (res.status === 401 && !url.includes('/auth/login')) {
    clearAuthSession();
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      throw new ApiError(res.status, String(data.error || res.statusText), data);
    }
    return data as T;
  }

  if (!res.ok) {
    const text = await res.text();
    throw new ApiError(res.status, text || res.statusText);
  }
  return (await res.text()) as unknown as T;
}
