import { createElement, useId, useRef } from 'react';
import { LoaderCircle } from 'lucide-react';

const buttonVariants = {
  primary: 'ui-button-primary',
  secondary: 'ui-button-secondary',
  ghost: 'ui-button-ghost',
  danger: 'ui-button-danger',
};

export function Button({ variant = 'primary', loading = false, disabled, className = '', children, ...props }) {
  return (
    <button
      {...props}
      className={`ui-button ${buttonVariants[variant] || buttonVariants.primary} ${className}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

function FieldControl({ as: elementType, controlClass, error, className = '', ...props }) {
  const errorId = useId();
  const describedBy = [props['aria-describedby'], error ? errorId : null].filter(Boolean).join(' ') || undefined;
  return (
    <>
      {createElement(elementType, {
        ...props,
        className: `${controlClass} ${className}`,
        'aria-invalid': error ? true : props['aria-invalid'],
        'aria-describedby': describedBy,
      })}
      {error && <p id={errorId} className="ui-field-error">{error}</p>}
    </>
  );
}

export function Input(props) {
  return <FieldControl {...props} as="input" controlClass="ui-input" />;
}

export function Select(props) {
  return <FieldControl {...props} as="select" controlClass="ui-select" />;
}

export function Card({ as: elementType = 'div', className = '', ...props }) {
  return createElement(elementType, { ...props, className: `ui-panel ui-panel-padding ${className}` });
}

const badgeVariants = new Set(['neutral', 'info', 'success', 'warning', 'danger']);

export function Badge({ variant = 'neutral', dot = false, className = '', children, ...props }) {
  const tone = badgeVariants.has(variant) ? variant : 'neutral';
  return (
    <span {...props} className={`ui-badge ui-badge-${tone} ${className}`}>
      {dot && <span className="size-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />}
      {children}
    </span>
  );
}

export function Tabs({ items, value, onChange, label, className = '' }) {
  const refs = useRef(new Map());
  const enabled = items.filter((item) => !item.disabled);

  const handleKeyDown = (event, current) => {
    if (!enabled.length || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const index = enabled.findIndex((item) => item.value === current);
    const next = event.key === 'Home' ? enabled[0]
      : event.key === 'End' ? enabled[enabled.length - 1]
        : enabled[(index + (event.key === 'ArrowRight' ? 1 : -1) + enabled.length) % enabled.length];
    refs.current.get(next.value)?.focus();
    onChange(next.value);
  };

  return (
    <div role="tablist" aria-label={label} className={`ui-tabs ${className}`}>
      {items.map((item) => (
        <button
          key={item.value}
          ref={(node) => { if (node) refs.current.set(item.value, node); else refs.current.delete(item.value); }}
          type="button"
          role="tab"
          aria-selected={value === item.value}
          aria-controls={item.panelId}
          id={item.id}
          tabIndex={value === item.value ? 0 : -1}
          disabled={item.disabled}
          className="ui-tab"
          onClick={() => onChange(item.value)}
          onKeyDown={(event) => handleKeyDown(event, item.value)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function Table({ className = '', containerClassName = '', ...props }) {
  return (
    <div className={`overflow-auto rounded-card border border-line bg-surface ${containerClassName}`}>
      <table {...props} className={`ui-table ${className}`} />
    </div>
  );
}
