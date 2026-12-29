export default function EmptyState({
  icon: Icon,
  title,
  message,
  hint,
  action = null,
  className = '',
}) {
  const heading = title || message || 'Nothing here yet';
  const description = title ? message || hint : hint;

  return (
    <div className={`flex flex-col items-center justify-center gap-2 text-center py-8 px-4 ${className}`}>
      {Icon && (
        <span className="grid size-10 place-items-center rounded-control border border-line bg-sunken text-ink-muted mb-1">
          <Icon size={24} strokeWidth={1.5} />
        </span>
      )}
      <p className="text-body font-semibold text-ink">{heading}</p>
      {description && (
        <p className="max-w-sm text-label text-ink-muted">{description}</p>
      )}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
