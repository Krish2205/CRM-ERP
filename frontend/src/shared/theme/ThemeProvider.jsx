import { useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { ThemeContext, readTheme, themeKey, themeOptions } from './themeStore.js';

const mediaQuery = '(prefers-color-scheme: dark)';
const getSystemDark = () => window.matchMedia(mediaQuery).matches;
const subscribe = (callback) => {
  const media = window.matchMedia(mediaQuery);
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
};

export default function ThemeProvider({ userId, children }) {
  const [preference, setPreference] = useState(() => readTheme(userId));
  const systemDark = useSyncExternalStore(subscribe, getSystemDark, () => false);
  const theme = preference === 'system' ? (systemDark ? 'dark' : 'light') : preference;

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('ui:theme:last', preference);
    } catch {
      // Theme switching still works for this session.
    }
  }, [theme, preference]);

  const changeTheme = (value) => {
    if (!themeOptions.includes(value)) return;
    setPreference(value);
    try {
      if (userId != null) localStorage.setItem(themeKey(userId), value);
    } catch {
      // Theme switching still works for this session.
    }
  };

  return (
    <ThemeContext.Provider value={{ preference, theme, changeTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}
