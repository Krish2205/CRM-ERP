import { Inbox, SearchX, CloudOff } from 'lucide-react';

export default function EmptyState({
  icon: Icon,
  title,
  message,
  hint,
  action = null,
  kind = 'empty',
  className = '',
}) {
  const DefaultIcon = kind === 'filtered' ? SearchX : kind === 'unavailable' ? CloudOff : Inbox;
  const StateIcon = kind === 'filtered' || kind === 'unavailable' ? DefaultIcon : Icon || DefaultIcon;
  const heading = title || message || (kind === 'filtered' ? 'No matching results' : kind === 'unavailable' ? 'Data unavailable' : 'Nothing here yet');
  const description = (title ? message || hint : hint) || (kind === 'filtered' ? 'Try adjusting your filters.' : undefined);

  return (
    <div className={`flex flex-col items-center justify-center gap-2 text-center py-8 px-4 ${className}`}>
      <span className="mb-1 grid size-12 place-items-center rounded-control bg-sunken text-ink-muted" aria-hidden="true">
        <StateIcon size={24} strokeWidth={1.5} />
      </span>
      <p className="text-body font-semibold text-ink">{heading}</p>
      {description && (
        <p className="max-w-sm text-label text-ink-muted">{description}</p>
      )}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
