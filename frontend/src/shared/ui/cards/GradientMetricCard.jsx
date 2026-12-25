import StatCard from '@/shared/ui/cards/StatCard.jsx';

const COLOR_TO_TONE = {
  indigo: 'neutral',
  blue: 'neutral',
  slate: 'neutral',
  emerald: 'success',
  amber: 'warning',
};

export default function GradientMetricCard({
  label,
  title,
  value,
  icon: IconComponent = null,
  color = 'indigo',
  trend = null,
  ...props
}) {
  return (
    <StatCard
      label={label ?? title}
      value={value}
      icon={IconComponent}
      trend={trend}
      tone={COLOR_TO_TONE[color] || 'neutral'}
      {...props}
    />
  );
}
