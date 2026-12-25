export default function StatusBadge({ status }) {
  const configs = {
    // BOM Status
    Draft: { variant: 'neutral', label: 'Draft' },
    'Under Review': { variant: 'warning', label: 'Under Review' },
    Approved: { variant: 'success', label: 'Approved' },
    Locked: { variant: 'neutral', label: 'Locked' },

    // Material Types
    RM: { variant: 'neutral', label: 'Raw Material' },
    SF: { variant: 'info', label: 'Semi-Finished' },
    FG: { variant: 'neutral', label: 'Finished Good' },

    // Production Status
    Planned: { variant: 'neutral', label: 'Planned' },
    Released: { variant: 'info', label: 'Released' },
    'In-Progress': { variant: 'warning', label: 'In Progress' },
    Completed: { variant: 'success', label: 'Completed' },
    Cancelled: { variant: 'danger', label: 'Cancelled' },
  };

  const config = configs[status] || { variant: 'neutral', label: status };

  const variantClasses = {
    neutral: 'bg-sunken text-ink-secondary',
    info: 'bg-info-soft text-info',
    warning: 'bg-warning-soft text-warning',
    success: 'bg-success-soft text-success',
    danger: 'bg-danger-soft text-danger',
  };

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-chip px-2 py-0.5 text-label font-medium ${variantClasses[config.variant]}`}>
      <span className="size-1.5 rounded-full bg-current shrink-0" aria-hidden="true" />
      {config.label}
    </span>
  );
}
