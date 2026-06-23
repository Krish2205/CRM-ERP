import axios from 'axios';
import { parseError } from '@/shared/lib/errors.js';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000, // 10 second timeout
});

// Request interceptor
api.interceptors.request.use(
  (config) => {
    // Route legacy CRM endpoints (/api/*) to backend root when baseURL includes /api/v1.
    // This keeps existing modules working while others continue using /api/v1 routes.
    const rawUrl = typeof config.url === 'string' ? config.url : '';
    if (rawUrl.startsWith('/api/')) {
      try {
        const base = new URL(config.baseURL || api.defaults.baseURL || window.location.origin, window.location.origin);
        config.baseURL = `${base.protocol}//${base.host}`;
      } catch {
        // Fallback for malformed/non-absolute base URLs
        config.baseURL = '';
      }
    }

    // Read token from localStorage so session persists across browser restarts
    const token = localStorage.getItem('auth_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    console.error('Request Error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    // Ignore expected request cancellations (AbortController/route changes/tab switches).
    if (error?.code === 'ERR_CANCELED' || error?.name === 'CanceledError') {
      return Promise.reject(error);
    }

    const normalized = parseError(error);
    error.normalized = normalized;
    error.message = normalized.message;

    if (error.response?.data && typeof error.response.data === 'object') {
      error.response.data.message = normalized.message;
      error.response.data.detail = normalized.message;
      error.response.data.error = {
        ...(error.response.data.error || {}),
        message: normalized.message,
        code: normalized.code,
        request_id: normalized.requestId,
      };
    }

    console.error('Response Error:', error.response?.status, normalized.message);

    // Only redirect to login on 401 if there is no stored token at all
    // (i.e., the user was never logged in, not because the token expired).
    if (error.response?.status === 401) {
      const token = localStorage.getItem('auth_token');
      if (!token && window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }

    return Promise.reject(error);
  }
);

export default api;
