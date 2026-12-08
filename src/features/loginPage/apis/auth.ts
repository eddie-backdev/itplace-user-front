import api from '../../../apis/axiosInstance';
import axios from 'axios';
import type { AxiosResponse } from 'axios';
import { USER_API_BASE_URL } from '../../../apis/apiConfig';
import { attachCsrfHeader, clearCsrfToken } from '../../../apis/csrf';

const refreshApi = axios.create({
  baseURL: USER_API_BASE_URL,
  withCredentials: true,
});

refreshApi.interceptors.request.use(attachCsrfHeader);

const EXPIRED_AUTH_KEY = 'itplace.auth.expired';
const definitiveRefreshFailureCodes = new Set([
  'REFRESH_TOKEN_REQUIRE',
  'REFRESH_TOKEN_EXPIRED',
  'INVALID_TOKEN',
  'INVALID_TOKEN_TYPE',
]);

let refreshPromise: Promise<AxiosResponse> | null = null;
let authGeneration = 0;
let pendingExpiration = false;
let pathnameRevision = 0;
let applyPendingExpiration: (() => void) | null = null;

export const getAuthGeneration = () => authGeneration;

export const noteSuccessfulLogin = () => {
  authGeneration += 1;
  clearPendingAuthExpiration();
};

export const hasPendingAuthExpiration = () => {
  if (pendingExpiration) return true;
  try {
    return window.sessionStorage.getItem(EXPIRED_AUTH_KEY) === '1';
  } catch {
    return false;
  }
};

export const markAuthExpirationPending = () => {
  pendingExpiration = true;
  try {
    window.sessionStorage.setItem(EXPIRED_AUTH_KEY, '1');
  } catch {
    // redux-persist stores only auth in this key, so deleting it also covers reloads.
    try {
      window.localStorage.removeItem('persist:root');
    } catch {
      // In-memory state still handles client-side pathname changes.
    }
  }
};

export const clearPendingAuthExpiration = () => {
  pendingExpiration = false;
  try {
    window.sessionStorage.removeItem(EXPIRED_AUTH_KEY);
  } catch {
    // Storage may be unavailable in restricted browser contexts.
  }
};

export const getAuthPathnameRevision = () => pathnameRevision;

export const setAuthExpirationHandler = (handler: (() => void) | null) => {
  applyPendingExpiration = handler;
};

export const notifyAuthPathnameNavigation = () => {
  pathnameRevision += 1;
  if (hasPendingAuthExpiration()) applyPendingExpiration?.();
};

export const finishDefinitiveRefreshFailure = (startedAtGeneration: number, startedAtPathRevision: number) => {
  if (authGeneration !== startedAtGeneration) return;
  markAuthExpirationPending();
  if (pathnameRevision !== startedAtPathRevision) applyPendingExpiration?.();
};

export const isDefinitiveRefreshFailure = (error: unknown) => {
  if (!axios.isAxiosError(error) || error.response?.status !== 401) return false;
  const body = error.response.data as { code?: unknown } | undefined;
  return typeof body?.code === 'string' && definitiveRefreshFailureCodes.has(body.code);
};

export const refreshToken = () => {
  if (refreshPromise) return refreshPromise;
  const pending = refreshApi.post(
    '/api/v1/auth/reissue',
    {},
    {
      headers: {
        'Content-Type': 'application/json',
      },
    }
  );
  refreshPromise = pending.finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
};

export const login = async (email: string, password: string) => {
  const response = await refreshApi.post(
    '/api/v1/auth/login',
    { email, password },
    {
      headers: {
        'Content-Type': 'application/json',
      },
    }
  );
  noteSuccessfulLogin();
  clearCsrfToken();
  return response;
};

export const kakaoOAuthLogin = (code: string) => {
  return api.post('/api/v1/auth/oauth/kakao', { code });
};

export const getOAuthResult = () => {
  return api.get('/api/v1/auth/oauth/result');
};
