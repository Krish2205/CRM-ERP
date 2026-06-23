import { TrendingDown, TrendingUp } from 'lucide-react';

export default function GradientMetricCard({
  label,
  value,
  icon: IconComponent = null,
  color = 'indigo',
  trend = null,
}) {
  const colorClasses = {
    indigo: 'from-indigo-600 to-blue-600',
    emerald: 'from-emerald-600 to-teal-600',
    blue: 'from-blue-600 to-indigo-600',
    amber: 'from-amber-600 to-orange-600',
    slate: 'from-slate-600 to-slate-700',
  };

  const gradient = colorClasses[color] || colorClasses.indigo;

  return (
    <div className={`bg-gradient-to-br ${gradient} rounded-lg p-6 text-white shadow-lg`}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium opacity-90">{label}</span>
        {IconComponent ? <IconComponent size={20} /> : null}
      </div>
      <div className="flex items-end justify-between">
        <div className="text-3xl font-bold">{value}</div>
        {trend ? (trend === 'up' ? <TrendingUp size={20} /> : <TrendingDown size={20} />) : null}
      </div>
    </div>
  );
}
