import { X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { drawer, scrim } from '@/shared/motion/motion.js';
import { useOverlayA11y } from '@/shared/ui/overlay/useOverlayA11y.js';
import { FormGuardContext, useFormCloseGuard } from '@/shared/ui/forms/formGuard.js';

export default function Drawer({ isOpen, onClose, title, children, position = 'right', layerClassName = 'z-(--z-drawer)' }) {
  const panelRef = useRef(null);
  const titleId = useId();
  const { guard, requestClose } = useFormCloseGuard(onClose);

  useOverlayA11y(isOpen, requestClose, panelRef);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  const positionClasses = {
    right: 'right-0 inset-y-0 w-full sm:max-w-md border-l border-line sm:rounded-l-overlay',
    left: 'left-0 inset-y-0 w-full sm:max-w-md border-r border-line sm:rounded-r-overlay',
    top: 'top-0 inset-x-0 max-h-[90dvh] border-b border-line rounded-b-overlay',
    bottom: 'bottom-0 inset-x-0 max-h-[90dvh] border-t border-line rounded-t-overlay',
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className={`fixed inset-0 ${layerClassName}`}>
          {/* Backdrop */}
          <Motion.div
            variants={scrim}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="absolute inset-0 bg-black/50"
            onClick={requestClose}
          />

          {/* Drawer */}
          <Motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            tabIndex={-1}
            variants={drawer(position)}
            initial="hidden"
            animate="visible"
            exit="exit"
            className={`fixed ${positionClasses[position] || positionClasses.right} flex flex-col bg-surface shadow-overlay outline-none`}
          >
            {/* Header */}
            <div className="ui-panel-heading flex flex-shrink-0 items-center justify-between border-b border-line">
              <h2 id={titleId} className="text-section font-semibold text-ink">
                {title}
              </h2>
              <button
                type="button"
                onClick={requestClose}
                aria-label="Close drawer"
                className="inline-flex size-9 pointer-coarse:size-11 items-center justify-center rounded-full text-ink-muted hover:bg-sunken hover:text-ink cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Content */}
            <div className="min-h-0 flex-1 overflow-y-auto ui-panel-padding">
              <FormGuardContext.Provider value={guard}>{children}</FormGuardContext.Provider>
            </div>
          </Motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
