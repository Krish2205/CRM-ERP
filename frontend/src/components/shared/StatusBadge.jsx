export default function StatusBadge({ status, type = 'default' }) {
  const configs = {
    // BOM Status
    Draft: { color: 'slate', label: 'Draft' },
    'Under Review': { color: 'amber', label: 'Under Review' },
    Approved: { color: 'emerald', label: 'Approved' },
    Locked: { color: 'indigo', label: 'Locked' },
    
    // Material Types
    RM: { color: 'slate', label: 'Raw Material' },
    SF: { color: 'blue', label: 'Semi-Finished' },
    FG: { color: 'indigo', label: 'Finished Good' },
    
    // Production Status
    Planned: { color: 'slate', label: 'Planned' },
    Released: { color: 'blue', label: 'Released' },
    'In-Progress': { color: 'amber', label: 'In Progress' },
    Completed: { color: 'emerald', label: 'Completed' },
    Cancelled: { color: 'red', label: 'Cancelled' },
  };

  const config = configs[status] || { color: 'slate', label: status };

  const colorClasses = {
    slate: 'bg-slate-100 text-slate-700',
    blue: 'bg-blue-100 text-blue-700',
    indigo: 'bg-indigo-100 text-indigo-700',
    amber: 'bg-amber-100 text-amber-700',
    emerald: 'bg-emerald-100 text-emerald-700',
    red: 'bg-red-100 text-red-700',
  };

  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold ${colorClasses[config.color]}`}>
      {config.label}
    </span>
  );
}