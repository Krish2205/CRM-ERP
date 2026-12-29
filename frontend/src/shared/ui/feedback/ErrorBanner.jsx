import ErrorState from '@/shared/ui/feedback/ErrorState.jsx';

export default function ErrorBanner({
  message,
  onRetry,
  retryLabel = 'Try again',
  className = '',
}) {
  if (!message) return null;

  return (
    <ErrorState title={message} onRetry={onRetry} retryLabel={retryLabel} className={className} />
  );
}
