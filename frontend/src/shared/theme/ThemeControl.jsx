import { ChevronDown, Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from './themeStore.js';

export default function ThemeControl() {
  const { preference, changeTheme } = useTheme();
  const Icon = preference === 'dark' ? Moon : preference === 'light' ? Sun : Monitor;
  return (
    <label className="theme-control inline-flex shrink-0 items-center gap-2 rounded-control border border-line bg-surface px-3 text-label font-medium text-ink-secondary transition-colors hover:bg-sunken focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-highlight">
      <Icon size={16} aria-hidden="true" />
      <span className="hidden lg:inline">Theme</span>
      <span className="relative inline-flex items-center">
        <select aria-label="Color theme" value={preference} onChange={(event) => changeTheme(event.target.value)} className="cursor-pointer appearance-none border-0 bg-transparent pr-5 text-ink outline-none">
          <option value="system">System</option>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </select>
        <ChevronDown size={14} aria-hidden="true" className="pointer-events-none absolute right-0 text-ink-muted" />
      </span>
    </label>
  );
}
