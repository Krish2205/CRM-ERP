/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState } from 'react';
import api from '@/shared/api/httpClient.js';

const AuthContext = createContext();
const AUTH_TOKEN_KEY = 'auth_token';
const AUTH_USER_KEY = 'user';

function clearLegacyPersistentSession() {
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_USER_KEY);
}

function getStoredUser() {
  clearLegacyPersistentSession();
  const token = sessionStorage.getItem(AUTH_TOKEN_KEY);
  const savedUser = sessionStorage.getItem(AUTH_USER_KEY);

  if (!token || !savedUser) {
    return null;
  }

  try {
    const parsed = JSON.parse(savedUser);
    if (!Array.isArray(parsed?.permissions)) {
      sessionStorage.removeItem(AUTH_TOKEN_KEY);
      sessionStorage.removeItem(AUTH_USER_KEY);
      return null;
    }
    return parsed;
  } catch (error) {
    console.error('Error parsing saved user:', error);
    sessionStorage.removeItem(AUTH_TOKEN_KEY);
    sessionStorage.removeItem(AUTH_USER_KEY);
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(getStoredUser);
  const [loading] = useState(false);

  const persistSession = (payload) => {
    const { access_token, user: userData } = payload;
    clearLegacyPersistentSession();
    sessionStorage.setItem(AUTH_TOKEN_KEY, access_token);
    sessionStorage.setItem(AUTH_USER_KEY, JSON.stringify(userData));
    setUser(userData);
  };

  const login = async (email, password) => {
    const form = new URLSearchParams({
      username: email,
      password,
    });

    const response = await api.post('/auth/login', 
      form,
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }
    );

    persistSession(response.data);
    return {
      success: true,
      requiresPasswordChange: Boolean(response.data?.user?.must_change_password),
    };
  };

  const startOidcLogin = async () => {
    const response = await api.get('/auth/sso/oidc/authorize-url');
    const { authorization_url, state } = response.data;
    sessionStorage.setItem('oidc_state', state);
    window.location.href = authorization_url;
  };

  const startSamlLogin = async () => {
    const returnTo = `${window.location.origin}/auth/sso/callback`;
    const response = await api.get('/auth/sso/saml/login-url', { params: { return_to: returnTo } });
    const { login_url } = response.data;
    window.location.href = login_url;
  };

  const getSSOProviders = async () => {
    const response = await api.get('/auth/sso/providers');
    return response.data;
  };

  const exchangeOidcCode = async (code, state) => {
    const expectedState = sessionStorage.getItem('oidc_state');
    if (expectedState && expectedState !== state) {
      throw new Error('SSO state validation failed');
    }

    const response = await api.post('/auth/sso/oidc/exchange', { code, state });
    sessionStorage.removeItem('oidc_state');
    persistSession(response.data);
    return response.data;
  };

  const consumeSamlCallback = (samlToken, samlUserBase64) => {
    if (!samlToken || !samlUserBase64) {
      throw new Error('Missing SAML callback data');
    }

    const normalized = samlUserBase64.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
    const decoded = atob(padded);
    const userData = JSON.parse(decoded);
    persistSession({
      access_token: samlToken,
      user: userData,
    });
  };

  const changeFirstLoginPassword = async (currentPassword, newPassword) => {
    await api.post('/auth/password/change-first-login', {
      current_password: currentPassword,
      new_password: newPassword,
    });
    logout();
  };

  // Logout function
  const logout = () => {
    sessionStorage.removeItem(AUTH_TOKEN_KEY);
    sessionStorage.removeItem(AUTH_USER_KEY);
    clearLegacyPersistentSession();
    setUser(null);
  };

  // Check if user is authenticated
  const isAuthenticated = () => {
    return !!user && !!sessionStorage.getItem(AUTH_TOKEN_KEY);
  };

  const hasPermission = (permissionCode) => {
    if (!permissionCode) return true;
    const permissions = user?.permissions || [];
    return permissions.includes('*') || permissions.includes(permissionCode);
  };

  const value = {
    user,
    login,
    startOidcLogin,
    startSamlLogin,
    getSSOProviders,
    exchangeOidcCode,
    consumeSamlCallback,
    changeFirstLoginPassword,
    logout,
    isAuthenticated,
    hasPermission,
    loading
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};
