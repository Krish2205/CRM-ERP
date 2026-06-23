import { X } from 'lucide-react';
import { useEffect } from 'react';

export default function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  size = 'md',
  showCloseButton = true,
  actions = null,
  maxHeightClass = 'max-h-[92vh]',
  contentScrollable = true,
  contentPaddingClass = 'p-6',
  contentClassName = '',
}) {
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

  if (!isOpen) return null;

  const sizeClasses = {
    xs: 'max-w-[400px]',
    sm: 'max-w-[540px]',
    md: 'max-w-[720px]',
    lg: 'max-w-[960px]',
    xl: 'max-w-[1200px]',
    full: 'max-w-[calc(100vw-64px)]',
  };

  return (
    <div className="fixed inset-0 z-[999] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-slate-900/45 transition-opacity duration-200"
        onClick={onClose}
      />

      {/* Modal */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative z-[1000] pointer-events-auto bg-white rounded-lg shadow-lg w-full ${sizeClasses[size]} ${maxHeightClass} flex flex-col border border-slate-200 overflow-hidden`}>
        
        {/* Header */}
        {title && (
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">{title}</h2>
                {subtitle && (
                  <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-3">
              {actions}
              {showCloseButton && (
                <button
                  onClick={onClose}
                  className="w-9 h-9 flex items-center justify-center bg-white hover:bg-slate-100 rounded-lg transition-colors text-slate-600"
                >
                  <X size={18} />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Content */}
        <div className={`${contentPaddingClass} ${contentScrollable ? 'overflow-y-auto overflow-x-hidden' : 'overflow-hidden'} flex-1 min-h-0 ${contentClassName}`}>
          {children}
        </div>
      </div>
    </div>
  );
}
