import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from './themeStore.js';

const options = [
  { value: 'system', label: 'System', icon: <Monitor size={15} aria-hidden="true" /> },
  { value: 'light', label: 'Light', icon: <Sun size={15} aria-hidden="true" /> },
  { value: 'dark', label: 'Dark', icon: <Moon size={15} aria-hidden="true" /> },
];

export default function ThemeControl() {
  const { preference, changeTheme } = useTheme();
  return (
    <div className="theme-switcher flex h-9 shrink-0 items-center gap-2 rounded-control border border-line bg-canvas p-1 text-ink-secondary" role="group" aria-label="Color theme">
      <span className="hidden pl-2 pr-1 text-label font-semibold xl:inline" aria-hidden="true">Theme</span>
      {options.map(({ value, label, icon }) => (
        <button
          key={value}
          type="button"
          aria-label={label}
          aria-pressed={preference === value}
          title={label + ' theme'}
          onClick={() => changeTheme(value)}
          className={`inline-flex h-full min-w-7 items-center justify-center gap-1.5 rounded-[calc(var(--radius-control)-3px)] px-1.5 text-label font-medium transition-colors focus-visible:outline-offset-1 ${preference === value
            ? 'bg-nav-active text-on-nav-active shadow-sm'
            : 'text-ink-secondary hover:bg-sunken hover:text-ink'}`}
        >
          {icon}
          <span className="hidden xl:inline">{label}</span>
        </button>
      ))}
    </div>
  );
}
