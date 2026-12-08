import { AxiosError, AxiosRequestConfig } from 'axios';
import api from './axiosInstance';
import {
  finishDefinitiveRefreshFailure,
  getAuthGeneration,
  getAuthPathnameRevision,
  hasPendingAuthExpiration,
  isDefinitiveRefreshFailure,
  refreshToken,
} from '../features/loginPage/apis/auth';
import { clearCsrfToken, isUnsafeMethod } from './csrf';

let isConfigured = false;

export const setupInterceptors = () => {
  if (isConfigured) return;
  isConfigured = true;

  api.interceptors.response.use(
    (response) => {
      const url = response.config.url ?? '';
      if (url.includes('/api/v1/auth/login') || url.includes('/api/v1/auth/logout')) {
        clearCsrfToken();
      }
      return response;
    },
    async (error: AxiosError) => {
      const originalRequest = error.config as (AxiosRequestConfig & {
        _retry?: boolean;
        _csrfRetry?: boolean;
      }) | undefined;

      if (
        error.response?.status === 403 &&
        originalRequest &&
        isUnsafeMethod(originalRequest.method) &&
        !originalRequest._csrfRetry
      ) {
        originalRequest._csrfRetry = true;
        clearCsrfToken();
        return api(originalRequest);
      }

      if (
        error.response?.status === 401 &&
        originalRequest &&
        !originalRequest._retry &&
        !hasPendingAuthExpiration()
      ) {
        originalRequest._retry = true;
        const startedAtGeneration = getAuthGeneration();
        const startedAtPathRevision = getAuthPathnameRevision();

        try {
          await refreshToken();
          if (getAuthGeneration() !== startedAtGeneration) return Promise.reject(error);
          return api(originalRequest);
        } catch (refreshError) {
          if (isDefinitiveRefreshFailure(refreshError)) {
            finishDefinitiveRefreshFailure(startedAtGeneration, startedAtPathRevision);
          }
          return Promise.reject(refreshError);
        }
      }

      return Promise.reject(error);
    }
  );
};
