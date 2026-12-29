import { createContext, useContext } from 'react';

export const ThemeContext = createContext(null);
export const themeOptions = ['system', 'light', 'dark'];
export const themeKey = (userId) => `ui:theme:user:${userId}`;

export function readTheme(userId) {
  try {
    const value = localStorage.getItem(userId == null ? 'ui:theme:last' : themeKey(userId));
    return themeOptions.includes(value) ? value : 'system';
  } catch {
    return 'system';
  }
}

export function useTheme() {
  return useContext(ThemeContext);
}
