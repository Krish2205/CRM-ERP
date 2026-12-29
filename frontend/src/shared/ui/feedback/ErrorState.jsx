import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/shared/ui/primitives/Controls.jsx';

export default function ErrorState({
  title = 'Something went wrong', message, children, onRetry, retryLabel = 'Try again',
  retrying = false, tone = 'danger', className = '',
}) {
  const toneClass = tone === 'warning' ? 'bg-warning-soft text-warning' : 'bg-danger-soft text-danger';
  return (
    <div role="alert" className={`flex flex-col gap-4 rounded-card p-4 sm:flex-row sm:items-center sm:justify-between ${toneClass} ${className}`}>
      <div className="flex min-w-0 items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-control bg-surface" aria-hidden="true">
          <AlertCircle size={20} />
        </span>
        <div className="min-w-0">
          <p className="text-body font-semibold">{title}</p>
          {message && <p className="mt-1 text-label">{message}</p>}
          {children}
        </div>
      </div>
      {onRetry && <Button type="button" variant="secondary" onClick={onRetry} loading={retrying} className="shrink-0 self-start sm:self-auto">
        {!retrying && <RefreshCw size={15} aria-hidden="true" />} {retryLabel}
      </Button>}
    </div>
  );
}
