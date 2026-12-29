/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState } from 'react';
import api from '@/shared/api/httpClient.js';
import {
  DEFAULT_WORKSPACE_PREFERENCES,
  persistWorkspacePreferences,
  readWorkspacePreferences,
} from '@/shared/lib/workspacePreferences.js';

const AuthContext = createContext();
const AUTH_TOKEN_KEY = 'auth_token';
const AUTH_USER_KEY = 'user';

function getStoredUser() {
  const token = localStorage.getItem(AUTH_TOKEN_KEY);
  const savedUser = localStorage.getItem(AUTH_USER_KEY);

  if (!token || !savedUser) {
    return null;
  }

  try {
    const parsed = JSON.parse(savedUser);
    if (!Array.isArray(parsed?.permissions)) {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      localStorage.removeItem(AUTH_USER_KEY);
      return null;
    }
    return parsed;
  } catch (error) {
    console.error('Error parsing saved user:', error);
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(AUTH_USER_KEY);
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(getStoredUser);
  const [loading] = useState(false);
  const [workspaceSettings, setWorkspaceSettings] = useState(() => user ? readWorkspacePreferences() : { ...DEFAULT_WORKSPACE_PREFERENCES });
  const userId = user?.id;

  useEffect(() => {
    let active = true;
    if (!userId) {
      persistWorkspacePreferences(DEFAULT_WORKSPACE_PREFERENCES);
      return () => { active = false; };
    }

    api.get('/workspace/settings')
      .then(({ data }) => {
        if (!active) return;
        const normalized = persistWorkspacePreferences(data);
        setWorkspaceSettings(normalized);
      })
      .catch(() => {
        // The app stays usable with the legacy locale/currency if settings are unavailable.
      });

    return () => { active = false; };
  }, [userId]);

  const updateWorkspaceSettings = (settings) => {
    const normalized = persistWorkspacePreferences(settings);
    setWorkspaceSettings(normalized);
  };

  const persistSession = (payload) => {
    const { access_token, user: userData } = payload;
    localStorage.setItem(AUTH_TOKEN_KEY, access_token);
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(userData));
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
    localStorage.setItem('oidc_state', state);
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
    const expectedState = localStorage.getItem('oidc_state');
    if (expectedState && expectedState !== state) {
      throw new Error('SSO state validation failed');
    }

    const response = await api.post('/auth/sso/oidc/exchange', { code, state });
    localStorage.removeItem('oidc_state');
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
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(AUTH_USER_KEY);
    setUser(null);
    setWorkspaceSettings(persistWorkspacePreferences(DEFAULT_WORKSPACE_PREFERENCES));
  };

  // Check if user is authenticated
  const isAuthenticated = () => {
    return !!user && !!localStorage.getItem(AUTH_TOKEN_KEY);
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
    workspaceSettings,
    updateWorkspaceSettings,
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
