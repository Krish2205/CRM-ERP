import { Menu } from 'lucide-react';

export default function MobileTopBar({ isOpen, onOpen }) {
  return (
    <div className="flex shrink-0 items-center lg:hidden">
      <button
        type="button"
        onClick={onOpen}
        aria-label="Open navigation"
        aria-expanded={isOpen}
        className="inline-flex size-10 pointer-coarse:size-11 items-center justify-center rounded-control text-ink hover:bg-sunken cursor-pointer"
      >
        <Menu size={20} />
      </button>
    </div>
  );
}
