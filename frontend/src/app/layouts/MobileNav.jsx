import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { X } from 'lucide-react';
import { drawer, scrim } from '@/shared/motion/motion.js';
import { useOverlayA11y } from '@/shared/ui/overlay/useOverlayA11y.js';
import { SidebarNavContent } from '@/app/layouts/Sidebar.jsx';

export default function MobileNav({ isOpen, onClose, density, onDensityChange }) {
  const panelRef = useRef(null);
  const { pathname } = useLocation();
  const prevPathRef = useRef(pathname);

  useOverlayA11y(isOpen, onClose, panelRef);

  useEffect(() => {
    if (prevPathRef.current !== pathname) {
      prevPathRef.current = pathname;
      onClose?.();
    }
  }, [pathname, onClose]);

  useEffect(() => {
    if (!isOpen) return undefined;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-(--z-drawer) md:hidden">
          <Motion.div
            variants={scrim}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="absolute inset-0 bg-slate-900/50"
            onClick={onClose}
          />

          <Motion.aside
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            tabIndex={-1}
            variants={drawer('left')}
            initial="hidden"
            animate="visible"
            exit="exit"
              className="workspace-nav fixed inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col border-r border-line text-ink shadow-overlay outline-none"
          >
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-line px-4">
              <div className="min-w-0">
                <h1 className="truncate text-section font-bold text-ink">BOPP ERP</h1>
                <p className="truncate text-micro text-nav-muted">Manufacturing CRM</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close navigation"
                className="inline-flex size-11 items-center justify-center rounded-full text-nav-muted hover:bg-sunken hover:text-ink cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <SidebarNavContent collapsed={false} onNavigate={onClose} density={density} onDensityChange={onDensityChange} />
          </Motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
