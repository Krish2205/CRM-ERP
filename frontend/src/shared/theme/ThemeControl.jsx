import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from './themeStore.js';

export default function ThemeControl() {
  const { preference, changeTheme } = useTheme();
  const Icon = preference === 'dark' ? Moon : preference === 'light' ? Sun : Monitor;
  return (
    <label className="relative inline-flex h-9 shrink-0 items-center gap-2 rounded-control border border-line bg-surface px-2.5 text-label font-medium text-ink-secondary transition-colors hover:bg-sunken focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-highlight">
      <Icon size={16} aria-hidden="true" />
      <span className="sr-only">Color theme</span>
      <select aria-label="Color theme" value={preference} onChange={(event) => changeTheme(event.target.value)} className="cursor-pointer border-0 bg-transparent text-ink-secondary outline-none">
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  );
}
