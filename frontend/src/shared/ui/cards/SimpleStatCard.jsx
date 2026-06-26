import { cloneElement } from 'react';

/**
 * SimpleStatCard — Enterprise KPI card.
 * Matches the CRM dashboard design: plain white card, muted icon,
 * large tabular number, no colored icon backgrounds.
 */
export default function SimpleStatCard({
  icon,
  label,
  value,
  subValue,
  color = 'slate',
  progress,
}) {
  const progressColors = {
    indigo:  'bg-indigo-500',
    emerald: 'bg-emerald-500',
    amber:   'bg-amber-500',
    blue:    'bg-blue-500',
    slate:   'bg-slate-400',
    purple:  'bg-violet-500',
    orange:  'bg-orange-500',
    rose:    'bg-rose-500',
  };

  const iconColors = {
    indigo:  'text-indigo-400',
    emerald: 'text-emerald-400',
    amber:   'text-amber-400',
    blue:    'text-blue-400',
    slate:   'text-slate-400',
    purple:  'text-violet-400',
    orange:  'text-orange-400',
    rose:    'text-rose-400',
  };

  const barColor = progressColors[color] || progressColors.slate;
  const iconColor = iconColors[color] || iconColors.slate;

  // Clone icon with a uniform size + colour derived from the color prop
  const styledIcon = icon
    ? cloneElement(icon, { size: 15, className: iconColor })
    : null;

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5 hover:border-slate-300 hover:shadow-sm transition-all">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">
            {label}
          </p>
          <p className="text-2xl font-semibold text-slate-900 tabular-nums tracking-tight">
            {value ?? '—'}
          </p>
          {subValue && (
            <p className="text-[11px] text-slate-400 font-medium leading-snug">{subValue}</p>
          )}
        </div>
        <div className="mt-0.5 shrink-0">{styledIcon}</div>
      </div>

      {progress !== undefined && (
        <div className="mt-4 w-full bg-slate-100 rounded-full h-1.5">
          <div
            className={`h-1.5 rounded-full transition-all duration-500 ${barColor}`}
            style={{ width: `${Math.min(progress, 100)}%` }}
          />
        </div>
      )}
    </div>
  );
}
