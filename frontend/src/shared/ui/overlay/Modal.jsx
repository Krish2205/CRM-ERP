import { X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { dialog, scrim } from '@/shared/motion/motion.js';
import { useOverlayA11y } from '@/shared/ui/overlay/useOverlayA11y.js';
import { FormGuardContext, useFormCloseGuard } from '@/shared/ui/forms/formGuard.js';

export default function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  size = 'md',
  showCloseButton = true,
  actions = null,
  maxHeightClass = 'max-h-[92dvh]',
  contentScrollable = true,
  contentPaddingClass = 'p-5',
  contentClassName = '',
  role = 'dialog',
  ariaDescribedBy,
  zIndexClass = 'z-(--z-modal)',
}) {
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

  const sizeClasses = {
    xs: 'sm:max-w-[400px]',
    sm: 'sm:max-w-md',
    md: 'sm:max-w-2xl',
    lg: 'sm:max-w-4xl',
    xl: 'sm:max-w-6xl',
    full: 'sm:max-w-[calc(100vw-64px)]',
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className={`fixed inset-0 ${zIndexClass} flex items-end justify-center sm:items-center sm:p-4`}>
          {/* Backdrop */}
          <Motion.div
            variants={scrim}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="absolute inset-0 bg-slate-900/50"
            onClick={requestClose}
          />

          {/* Modal */}
          <Motion.div
            ref={panelRef}
            role={role}
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            aria-describedby={ariaDescribedBy}
            tabIndex={-1}
            variants={dialog}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            className={`relative z-10 pointer-events-auto flex w-full flex-col overflow-hidden rounded-t-overlay sm:rounded-overlay border border-line bg-surface shadow-overlay outline-none ${sizeClasses[size] || sizeClasses.md} ${maxHeightClass}`}
          >
            {/* Header */}
            {(title || actions || showCloseButton) && (
              <div className="ui-panel-heading flex flex-shrink-0 items-center justify-between border-b border-line">
                <div className="min-w-0 pr-2">
                  {title && (
                    <h2 id={titleId} className="text-section font-semibold text-ink truncate">
                      {title}
                    </h2>
                  )}
                  {subtitle && (
                    <p className="mt-0.5 text-label text-ink-muted">{subtitle}</p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {actions}
                  {showCloseButton && (
                    <button
                      type="button"
                      onClick={requestClose}
                      aria-label="Close dialog"
                      className="inline-flex size-9 pointer-coarse:size-11 items-center justify-center rounded-full text-ink-muted hover:bg-sunken hover:text-ink cursor-pointer"
                    >
                      <X size={18} />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Content */}
            <div
              className={`${contentPaddingClass} ${
                contentScrollable ? 'overflow-y-auto overflow-x-hidden' : 'overflow-hidden'
              } flex-1 min-h-0 ${contentClassName}`}
            >
              <FormGuardContext.Provider value={guard}>{children}</FormGuardContext.Provider>
            </div>
          </Motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
