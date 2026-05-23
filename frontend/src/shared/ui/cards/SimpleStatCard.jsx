export default function SimpleStatCard({
  icon,
  label,
  value,
  subValue,
  color = 'slate',
  progress,
}) {
  const styles = {
    indigo: { badge: 'bg-indigo-50', progress: 'bg-indigo-500' },
    emerald: { badge: 'bg-emerald-50', progress: 'bg-emerald-500' },
    amber: { badge: 'bg-amber-50', progress: 'bg-amber-500' },
    blue: { badge: 'bg-blue-50', progress: 'bg-blue-500' },
    slate: { badge: 'bg-slate-100', progress: 'bg-slate-500' },
    purple: { badge: 'bg-purple-50', progress: 'bg-purple-500' },
    orange: { badge: 'bg-orange-50', progress: 'bg-orange-500' },
  };

  const palette = styles[color] || styles.slate;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-3">
        <div className={`p-3 rounded-lg ${palette.badge}`}>
          {icon}
        </div>
      </div>
      <div className="text-2xl font-bold text-slate-900 mb-1">{value}</div>
      <div className="text-xs text-slate-600 mb-1 font-medium">{label}</div>
      <div className="text-xs text-slate-500">{subValue}</div>
      {progress !== undefined ? (
        <div className="mt-3 w-full bg-slate-100 rounded-full h-1.5">
          <div
            className={`h-1.5 rounded-full ${palette.progress}`}
            style={{ width: `${Math.min(progress, 100)}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}
