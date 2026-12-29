import { X } from 'lucide-react';

export default function FilterReset({ count, onReset }) {
  if (!count) return null;
  return (
    <button type="button" onClick={onReset}
      className="inline-flex h-9 pointer-coarse:h-11 items-center gap-1.5 rounded-control border border-line bg-sunken px-3 text-label font-medium text-ink-secondary hover:bg-surface">
      <X size={14} /> Clear filters ({count})
    </button>
  );
}
