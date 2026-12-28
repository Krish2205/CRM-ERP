export const WORKSPACE_PREFERENCES_KEY = 'workspace_preferences';

export const DEFAULT_WORKSPACE_PREFERENCES = Object.freeze({
  industry_profile: 'general',
  currency_code: 'INR',
  locale: 'en-IN',
  timezone: 'UTC',
  terminology: {},
});

export function readWorkspacePreferences() {
  try {
    const saved = localStorage.getItem(WORKSPACE_PREFERENCES_KEY);
    return saved
      ? { ...DEFAULT_WORKSPACE_PREFERENCES, ...JSON.parse(saved) }
      : { ...DEFAULT_WORKSPACE_PREFERENCES };
  } catch {
    return { ...DEFAULT_WORKSPACE_PREFERENCES };
  }
}

export function persistWorkspacePreferences(preferences) {
  const normalized = { ...DEFAULT_WORKSPACE_PREFERENCES, ...preferences };
  try {
    localStorage.setItem(WORKSPACE_PREFERENCES_KEY, JSON.stringify(normalized));
  } catch {
    // Formatting continues with in-memory defaults if browser storage is unavailable.
  }
  return normalized;
}

export function getWorkspaceLabel(key, fallback) {
  if (!key) return fallback;
  const preferences = readWorkspacePreferences();
  const label = preferences.terminology?.[key];
  return typeof label === 'string' && label.trim() ? label : fallback;
}
