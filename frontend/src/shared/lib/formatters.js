// Currency formatter
export const formatCurrency = (amount, options = {}) => {
  const {
    currency = 'INR',
    minimumFractionDigits = 2,
    maximumFractionDigits = 2,
    locale = 'en-IN',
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
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(number || 0);
};

// Date formatter
export const formatDate = (date, options = {}) => {
  if (!date) return '—';

  const {
    locale = 'en-IN',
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

  const {
    locale = 'en-IN',
    ...dateTimeOptions
  } = options;

  return new Date(date).toLocaleString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    ...dateTimeOptions,
  });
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
