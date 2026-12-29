import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Button } from '@/shared/ui/primitives/Controls.jsx';
import { confirmDiscard, FormGuardContext } from '@/shared/ui/forms/formGuard.js';

const FormActionsContext = createContext(null);

export function ManagedForm({ onSubmit, onChange, children, ...props }) {
  const guard = useContext(FormGuardContext);
  const id = useRef(Symbol('form'));
  const dirty = useRef(false);
  const savingRef = useRef(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => guard?.register(id.current, { dirty, saving: savingRef }), [guard]);
  useEffect(() => {
    const beforeUnload = (event) => {
      if (dirty.current || savingRef.current) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      const result = await onSubmit?.(event);
      if (result === true) dirty.current = false;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };
  const cancel = async (callback) => {
    if (savingRef.current) return;
    if (!dirty.current || await confirmDiscard()) callback?.();
  };

  return (
    <FormActionsContext.Provider value={{ saving, cancel }}>
      <form
        {...props}
        className={`ui-managed-form ${props.className || ''}`}
        aria-busy={saving || undefined}
        onChange={(event) => { dirty.current = true; onChange?.(event); }}
        onSubmit={submit}
      >
        {children}
      </form>
    </FormActionsContext.Provider>
  );
}

export function FormSection({ title, description, children, className = '' }) {
  return (
    <section className={`space-y-4 ${className}`}>
      {(title || description) && <div>
        {title && <h3 className="text-section font-bold text-ink">{title}</h3>}
        {description && <p className="text-label text-ink-muted">{description}</p>}
      </div>}
      {children}
    </section>
  );
}

export function FormErrorSummary({ errors }) {
  const messages = Object.entries(errors || {}).filter(([, value]) => typeof value === 'string' && value);
  if (!messages.length) return null;
  return (
    <div role="alert" className="rounded-card bg-danger-soft p-4 text-body text-danger">
      <p className="font-semibold">Review the highlighted fields</p>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {messages.map(([field, message]) => (
          <li key={field}><span className="capitalize">{field.replace(/([A-Z])/g, ' $1')}</span> — {message}</li>
        ))}
      </ul>
    </div>
  );
}

export function FormActions({ onCancel, cancelLabel = 'Cancel', submitLabel, disabled = false }) {
  const form = useContext(FormActionsContext);
  return (
    <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
      {onCancel && <Button type="button" variant="secondary" disabled={form?.saving}
        onClick={() => form ? form.cancel(onCancel) : onCancel()}>{cancelLabel}</Button>}
      <Button type="submit" disabled={disabled} loading={form?.saving}>
        {form?.saving ? 'Saving…' : submitLabel}
      </Button>
    </div>
  );
}
