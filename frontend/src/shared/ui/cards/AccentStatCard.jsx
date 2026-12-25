import StatCard from '@/shared/ui/cards/StatCard.jsx';

const ACCENT_TO_TONE = {
  slate: 'neutral',
  indigo: 'neutral',
  amber: 'warning',
  emerald: 'success',
};

export default function AccentStatCard({
  label,
  title,
  value,
  sub,
  icon,
  accent = 'slate',
  isText = false,
  ...props
}) {
  return (
    <StatCard
      label={label ?? title}
      value={value}
      subValue={sub}
      icon={icon}
      tone={ACCENT_TO_TONE[accent] || 'neutral'}
      isText={isText}
      {...props}
    />
  );
}
