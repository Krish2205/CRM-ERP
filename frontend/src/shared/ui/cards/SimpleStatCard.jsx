import StatCard from '@/shared/ui/cards/StatCard.jsx';

const COLOR_TO_TONE = {
  indigo: 'neutral',
  slate: 'neutral',
  blue: 'neutral',
  purple: 'neutral',
  emerald: 'success',
  amber: 'warning',
  orange: 'warning',
  rose: 'danger',
};

export default function SimpleStatCard({
  icon,
  label,
  title,
  value,
  subValue,
  color = 'slate',
  progress,
  ...props
}) {
  return (
    <StatCard
      icon={icon}
      label={label ?? title}
      value={value}
      subValue={subValue}
      progress={progress}
      tone={COLOR_TO_TONE[color] || 'neutral'}
      {...props}
    />
  );
}
