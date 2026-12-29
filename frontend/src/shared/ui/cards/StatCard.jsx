import { cloneElement, isValidElement } from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';
import AnimatedNumber from '@/shared/motion/AnimatedNumber.jsx';
import { Card } from '@/shared/ui/primitives/Controls.jsx';

const TONE_ICON_CLASSES = {
  neutral: 'text-ink',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
};

const TONE_BAR_CLASSES = {
  neutral: 'bg-ink',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
};

export default function StatCard({
  label,
  value,
  icon,
  trend,
  tone = 'neutral',
  subValue,
  progress,
  onClick,
  isText = false,
  className = '',
  ...props
}) {
  const iconToneClass = TONE_ICON_CLASSES[tone] || TONE_ICON_CLASSES.neutral;
  const barToneClass = TONE_BAR_CLASSES[tone] || TONE_BAR_CLASSES.neutral;

  const renderIcon = () => {
    if (!icon) return null;
    if (isValidElement(icon)) {
      return cloneElement(icon, {
        size: 16,
        className: `${iconToneClass} ${icon.props?.className || ''}`.trim(),
      });
    }
    const IconComp = icon;
    return <IconComp size={16} className={iconToneClass} />;
  };

  const renderTrend = () => {
    if (!trend) return null;
    if (typeof trend === 'string') {
      const isUp = trend === 'up';
      return (
        <span
          className={`inline-flex items-center gap-1 text-label font-medium ${
            isUp ? 'text-success' : 'text-danger'
          }`}
        >
          {isUp ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
          {trend}
        </span>
      );
    }
    return trend;
  };

  const displayValue = value ?? '–';
  const clickable = typeof onClick === 'function';
  const Tag = clickable ? 'button' : 'div';

  return (
    <Card
      as={Tag}
      type={clickable ? 'button' : undefined}
      onClick={onClick}
      className={`min-w-0 text-left ${
        clickable
          ? 'cursor-pointer hover:bg-slate-50 active:scale-[0.99] transition-colors'
          : ''
      } ${className}`}
      {...props}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2 text-label font-medium text-ink-muted">
          {icon && (
            <span className="grid size-10 shrink-0 place-items-center rounded-control bg-sunken">
              {renderIcon()}
            </span>
          )}
          <span className="truncate">{label}</span>
        </div>
        {renderTrend()}
      </div>

      <p
        className={`mt-3 truncate font-extrabold tabular-nums text-ink ${
          isText ? 'text-section' : 'text-kpi'
        }`}
        title={displayValue !== null && displayValue !== undefined ? String(displayValue) : ''}
      >
        {Number.isInteger(value) ? <AnimatedNumber value={value} /> : displayValue}
      </p>

      {subValue && (
        <p className="mt-1 text-label font-medium text-ink-muted leading-snug">{subValue}</p>
      )}

      {progress !== undefined && (
        <div className="mt-3 h-1.5 w-full rounded-full bg-sunken">
          <div
            className={`h-1.5 rounded-full transition-[width] duration-[var(--duration-normal)] ${barToneClass}`}
            style={{ width: `${Math.min(progress, 100)}%` }}
          />
        </div>
      )}
    </Card>
  );
}
