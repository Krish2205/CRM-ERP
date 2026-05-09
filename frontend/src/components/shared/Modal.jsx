import { X } from 'lucide-react';
import { useEffect } from 'react';

export default function Modal({ isOpen, onClose, title, subtitle, children, size = 'md', showCloseButton = true, actions = null }) {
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
      {/* Heavy Backdrop for Focus */}
      <div
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-md transition-opacity duration-300 animate-in fade-in"
        onClick={onClose}
      />

      {/* Industrial Grade Modal Box */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative z-[1000] pointer-events-auto bg-[#fcfcfc] rounded-[2.5rem] shadow-[0_40px_80px_-20px_rgba(0,0,0,0.25)] w-full ${sizeClasses[size]} max-h-[94vh] flex flex-col border border-white/40 animate-in zoom-in-95 duration-300 overflow-hidden ring-1 ring-slate-900/5`}>
        
        {/* Superior Header Design */}
        {title && (
          <div className="px-10 py-8 border-b border-slate-100 flex items-center justify-between flex-shrink-0 bg-white/50 backdrop-blur-xl">
            <div className="flex items-center gap-6">
              <div className="w-12 h-12 bg-slate-900 rounded-[1.25rem] flex items-center justify-center text-white shadow-2xl shadow-indigo-200 flex-shrink-0">
                 <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-md transform rotate-45" />
              </div>
              <div>
                <h2 className="text-[14px] font-black text-slate-900 uppercase tracking-[0.3em] leading-none mb-2">{title}</h2>
                {subtitle && (
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.1em]">{subtitle}</p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-3">
              {actions}
              {showCloseButton && (
                <button
                  onClick={onClose}
                  className="w-12 h-12 flex items-center justify-center bg-slate-50 hover:bg-slate-900 hover:text-white rounded-2xl transition-all duration-300 group shadow-sm hover:shadow-lg"
                >
                  <X size={20} strokeWidth={2.5} className="transition-transform group-hover:rotate-90" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Dynamic Content Reservoir */}
        <div className="p-10 overflow-y-auto flex-1 custom-scrollbar scroll-smooth">
          {children}
        </div>
      </div>
    </div>
  );
}
