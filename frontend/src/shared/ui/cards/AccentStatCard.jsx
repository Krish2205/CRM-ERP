export default function AccentStatCard({
  label,
  value,
  sub,
  icon,
  accent = 'slate',
  isText = false,
}) {
  const accents = {
    slate: 'border-slate-200 group-hover:border-slate-400',
    amber: 'border-amber-100 group-hover:border-amber-300 bg-amber-50/30',
    indigo: 'border-indigo-100 group-hover:border-indigo-300 bg-indigo-50/30',
    emerald: 'border-emerald-100 group-hover:border-emerald-300 bg-emerald-50/30',
  };

  const accentClass = accents[accent] || accents.slate;

  return (
    <div className={`relative bg-white border rounded-lg p-5 shadow-sm transition-all duration-500 group overflow-hidden ${accentClass}`}>
      <div className="flex items-start justify-between relative z-10">
        <div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{label}</p>
          <div className="flex items-baseline gap-2 mt-2">
            <p className={`font-black text-slate-900 ${isText ? 'text-lg uppercase tracking-tighter' : 'text-2xl tabular-nums'}`}>{value}</p>
            <span className="text-[9px] font-black text-slate-300 uppercase tracking-widest">{sub}</span>
          </div>
        </div>
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center bg-white border shadow-sm transition-transform group-hover:scale-110 ${accentClass}`}>
          {icon}
        </div>
      </div>
      <div className="absolute right-[-10%] bottom-[-20%] w-24 h-24 bg-slate-50 rounded-full opacity-0 group-hover:opacity-100 group-hover:scale-150 transition-all duration-700" />
    </div>
  );
}
