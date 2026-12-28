import { DEFAULT_WORKSPACE_PREFERENCES, readWorkspacePreferences } from './workspacePreferences.js';

// Currency formatter
export const formatCurrency = (amount, options = {}) => {
  const preferences = readWorkspacePreferences();
  const {
    currency = preferences.currency_code || DEFAULT_WORKSPACE_PREFERENCES.currency_code,
    minimumFractionDigits = 2,
    maximumFractionDigits = 2,
    locale = preferences.locale || DEFAULT_WORKSPACE_PREFERENCES.locale,
  } = options;

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits,
    maximumFractionDigits,
  }).format(amount || 0);
};

// Number formatter
export const formatNumber = (number, decimals = 2) => {
  const preferences = readWorkspacePreferences();
  return new Intl.NumberFormat(preferences.locale || DEFAULT_WORKSPACE_PREFERENCES.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(number || 0);
};

// Date formatter
export const formatDate = (date, options = {}) => {
  if (!date) return '—';

  const preferences = readWorkspacePreferences();
  const {
    locale = preferences.locale || DEFAULT_WORKSPACE_PREFERENCES.locale,
    ...dateOptions
  } = options;

  return new Date(date).toLocaleDateString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...dateOptions,
  });
};

// Short date formatter (no year by default)
export const formatShortDate = (date, options = {}) => {
  if (!date) return '—';
  return formatDate(date, {
    day: 'numeric',
    month: 'short',
    ...options,
  });
};

// DateTime formatter
export const formatDateTime = (date, options = {}) => {
  if (!date) return '—';

  const preferences = readWorkspacePreferences();
  const {
    locale = preferences.locale || DEFAULT_WORKSPACE_PREFERENCES.locale,
    timeZone = preferences.timezone || DEFAULT_WORKSPACE_PREFERENCES.timezone,
    ...dateTimeOptions
  } = options;

  const formatOptions = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
    ...dateTimeOptions,
  };
  try {
    return new Date(date).toLocaleString(locale, formatOptions);
  } catch {
    const safeOptions = { ...formatOptions };
    delete safeOptions.timeZone;
    return new Date(date).toLocaleString(DEFAULT_WORKSPACE_PREFERENCES.locale, safeOptions);
  }
};

// Percentage formatter
export const formatPercent = (value, decimals = 2) => {
  return `${(value || 0).toFixed(decimals)}%`;
};

// File size formatter
export const formatFileSize = (bytes) => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
};
