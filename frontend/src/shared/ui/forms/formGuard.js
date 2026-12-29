import { createContext, useCallback, useMemo, useRef } from 'react';
import { confirmAction } from '@/shared/lib/errors.js';

export const FormGuardContext = createContext(null);

export const confirmDiscard = () => confirmAction('You have unsaved changes. Discard them?', {
  title: 'Unsaved changes', confirmLabel: 'Discard changes', cancelLabel: 'Keep editing',
});

export function useFormCloseGuard(onClose) {
  const forms = useRef(new Map());
  const register = useCallback((id, state) => {
    forms.current.set(id, state);
    return () => forms.current.delete(id);
  }, []);
  const guard = useMemo(() => ({ register }), [register]);
  const requestClose = useCallback(async () => {
    const current = [...forms.current.values()];
    if (current.some((form) => form.saving.current)) return;
    if (current.some((form) => form.dirty.current) && !(await confirmDiscard())) return;
    onClose?.();
  }, [onClose]);
  return { guard, requestClose };
}
