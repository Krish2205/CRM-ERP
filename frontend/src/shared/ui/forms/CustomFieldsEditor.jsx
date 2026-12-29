import { useEffect, useState } from 'react';
import api from '@/shared/api/httpClient.js';
import { showError } from '@/shared/lib/errors.js';

export default function CustomFieldsEditor({ entityType, values = {}, onChange, readOnly = false, applyDefaults = false }) {
  const [definitions, setDefinitions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    api.get('/api/v1/custom-fields/definitions', {
      params: { entity_type: entityType },
      signal: controller.signal,
    })
      .then(({ data }) => { if (active) setDefinitions(data || []); })
      .catch((error) => {
        if (active && error?.code !== 'ERR_CANCELED' && error?.name !== 'CanceledError') {
          showError(error, 'Unable to load additional fields');
        }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => {
      active = false;
      controller.abort();
    };
  }, [entityType]);

  useEffect(() => {
    if (!applyDefaults || readOnly || loading || !onChange) return;
    const defaults = Object.fromEntries(definitions
      .filter((d) => d.default_value != null && values[d.field_key] === undefined)
      .map((d) => [d.field_key, d.default_value]));
    if (Object.keys(defaults).length) onChange({ ...values, ...defaults });
  }, [applyDefaults, readOnly, loading, definitions, values, onChange]);

  if (!loading && definitions.length === 0) return null;

  const update = (key, value) => onChange?.({ ...values, [key]: value });

  return (
    <section className="md:col-span-2 rounded-card border border-line bg-surface p-4">
      <div className="mb-4">
        <h3 className="text-section font-semibold text-ink">Additional fields</h3>
        <p className="mt-0.5 text-label text-ink-muted">Workspace-defined information for this record.</p>
      </div>
      {loading ? (
        <p className="py-2 text-body text-ink-muted">Loading additional fields…</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {definitions.map((definition) => (
            <FieldInput
              key={definition.id}
              definition={definition}
              value={values?.[definition.field_key]}
              readOnly={readOnly}
              onChange={(value) => update(definition.field_key, value)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function FieldInput({ definition, value, onChange, readOnly }) {
  const id = `custom-${definition.entity_type}-${definition.field_key}`;
  const controlClass = 'mt-1.5 h-10 w-full rounded-control border border-control bg-surface px-3 text-body text-ink focus:border-accent-strong focus:outline-2 focus:outline-accent';
  const shared = { id, required: definition.is_required, className: controlClass, placeholder: definition.placeholder || undefined };

  if (readOnly) {
    const displayValue = Array.isArray(value) ? value.join(', ') : value == null || value === '' ? '—' : typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value);
    return (
      <div className="block min-w-0">
        <span className="text-label font-medium text-ink-secondary">{definition.label}</span>
        <p className="mt-1.5 min-h-10 rounded-control border border-line bg-sunken px-3 py-2 text-body text-ink">{displayValue}</p>
      </div>
    );
  }

  return (
    <label htmlFor={id} className="block min-w-0">
      <span className="text-label font-medium text-ink-secondary">
        {definition.label}{definition.is_required && <span className="ml-1 text-danger" aria-hidden="true">*</span>}
      </span>
      {definition.data_type === 'select' ? (
        <select {...shared} value={value ?? ''} onChange={(event) => onChange(event.target.value || null)}>
          <option value="">{definition.placeholder || 'Choose…'}</option>
          {(definition.options || []).map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      ) : definition.data_type === 'multi_select' ? (
        <select
          {...shared}
          multiple
          value={Array.isArray(value) ? value : []}
          className={`${controlClass} h-auto min-h-10 py-2`}
          onChange={(event) => onChange([...event.target.selectedOptions].map((option) => option.value))}
        >
          {(definition.options || []).map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      ) : definition.data_type === 'boolean' ? (
        <select {...shared} value={value == null ? '' : String(value)} onChange={(event) => onChange(event.target.value === '' ? null : event.target.value === 'true')}>
          <option value="">Choose…</option>
          <option value="true">Yes</option>
          <option value="false">No</option>
        </select>
      ) : (
        <input
          {...shared}
          type={definition.data_type === 'number' ? 'number' : definition.data_type === 'date' ? 'date' : 'text'}
          value={value ?? ''}
          onChange={(event) => {
            const nextValue = event.target.value;
            onChange(nextValue === '' ? null : definition.data_type === 'number' ? Number(nextValue) : nextValue);
          }}
        />
      )}
    </label>
  );
}
