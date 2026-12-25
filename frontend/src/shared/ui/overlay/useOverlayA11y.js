import { useEffect, useRef } from 'react';

const stack = [];
const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

export function useOverlayA11y(isOpen, onClose, panelRef) {
  const closeRef = useRef(onClose);
  const openerRef = useRef(null);
  // captured during render, before any autoFocus inside the panel runs
  // eslint-disable-next-line react-hooks/refs
  if (!isOpen) openerRef.current = null;
  // eslint-disable-next-line react-hooks/refs
  else if (!openerRef.current) openerRef.current = document.activeElement;

  useEffect(() => { closeRef.current = onClose; });

  useEffect(() => {
    if (!isOpen) return undefined;
    const id = {};
    stack.push(id);
    const opener = openerRef.current;
    const frame = requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (panel && !panel.contains(document.activeElement)) panel.focus();
    });
    const onKey = (e) => {
      const panel = panelRef.current;
      if (!panel || stack[stack.length - 1] !== id) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeRef.current?.();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = [...panel.querySelectorAll(FOCUSABLE)].filter((el) => el.getClientRects().length);
      if (!items.length) { e.preventDefault(); return; }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!panel.contains(active)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && (active === first || active === panel)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKey, true);
      stack.splice(stack.indexOf(id), 1);
      opener?.focus?.();
    };
  }, [isOpen, panelRef]);
}
