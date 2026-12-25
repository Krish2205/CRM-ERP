import { Menu } from 'lucide-react';

export default function MobileTopBar({ isOpen, onOpen }) {
  return (
    <header className="md:hidden sticky top-0 z-(--z-topbar) flex h-14 shrink-0 items-center gap-3 border-b border-line bg-surface px-4">
      <button
        type="button"
        onClick={onOpen}
        aria-label="Open navigation"
        aria-expanded={isOpen}
        className="inline-flex size-11 items-center justify-center rounded-full text-ink hover:bg-sunken cursor-pointer"
      >
        <Menu size={20} />
      </button>
      <div className="min-w-0">
        <span className="truncate text-section font-semibold text-ink">BOPP ERP</span>
      </div>
    </header>
  );
}
