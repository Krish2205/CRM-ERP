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
    slate: 'bg-slate-100 text-slate-700 border border-slate-200',
    blue: 'bg-blue-100 text-blue-700 border border-blue-200',
    indigo: 'bg-indigo-100 text-indigo-700 border border-indigo-200',
    amber: 'bg-amber-100 text-amber-700 border border-amber-200',
    emerald: 'bg-emerald-100 text-emerald-700 border border-emerald-200',
    red: 'bg-red-100 text-red-700 border border-red-200',
  };

  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium ${colorClasses[config.color]}`}>
      {config.label}
    </span>
  );
}
