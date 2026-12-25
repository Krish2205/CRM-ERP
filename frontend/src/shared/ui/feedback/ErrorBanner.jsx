import { AlertCircle } from 'lucide-react';

export default function ErrorBanner({
  message,
  onRetry,
  retryLabel = 'Try again',
  className = '',
}) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className={`flex items-center gap-3 rounded-card bg-danger-soft px-4 py-3 text-body text-danger ${className}`}
    >
      <AlertCircle size={18} className="shrink-0" />
      <p className="min-w-0 flex-1 font-medium">{message}</p>
      {typeof onRetry === 'function' && (
        <button
          type="button"
          onClick={onRetry}
          className="shrink-0 rounded-full border border-danger/25 bg-surface px-3 py-1 text-label font-medium text-danger hover:bg-danger/5 active:scale-[0.98]"
        >
          {retryLabel}
        </button>
      )}
    </div>
  );
}
