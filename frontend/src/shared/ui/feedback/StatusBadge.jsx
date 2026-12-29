import { Badge } from '@/shared/ui/primitives/Controls.jsx';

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

  return (
    <Badge variant={config.variant} dot>
      {config.label}
    </Badge>
  );
}
