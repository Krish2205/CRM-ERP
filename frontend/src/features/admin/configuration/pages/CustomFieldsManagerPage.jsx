import { ManagedForm } from "@/shared/ui/forms/FormPatterns.jsx";
import { useCallback, useEffect, useState } from 'react';
import { Check, Edit3, Plus, Save, ToggleLeft, ToggleRight, X } from 'lucide-react';
import api from '@/shared/api/httpClient.js';
import { showError, showMessage } from '@/shared/lib/errors.js';
import { useAuth } from '@/features/auth/state/AuthProvider.jsx';

const FIELD_TYPES = [
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'date', label: 'Date' },
  { value: 'boolean', label: 'Yes / No' },
  { value: 'select', label: 'Single choice' },
  { value: 'multi_select', label: 'Multiple choice' },
];

const EMPTY_FORM = { field_key: '', label: '', data_type: 'text', is_required: false, options: '', sort_order: 0, default_value: null, placeholder: '' };

export default function CustomFieldsManagerPage({ initialEntity = 'lead' }) {
  const [entityType, setEntityType] = useState(initialEntity || 'lead');
  const [entityTypeInput, setEntityTypeInput] = useState(initialEntity || 'lead');
  const [definitions, setDefinitions] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [choiceLists, setChoiceLists] = useState([]);
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('custom_fields:create');
  const canUpdate = hasPermission('custom_fields:update');

  const loadDefinitions = useCallback(async (type = entityType) => {
    setLoading(true);
    try {
      const { data } = await api.get('/api/v1/custom-fields/definitions', {
        params: { entity_type: type, include_inactive: true },
      });
      setDefinitions(data || []);
    } catch (error) {
      showError(error, 'Unable to load custom fields');
    } finally {
      setLoading(false);
    }
  }, [entityType]);

  useEffect(() => {
    loadDefinitions(entityType);
  }, [entityType, loadDefinitions]);

  useEffect(() => {
    api.get('/configuration-packages/lists').then(({ data }) => setChoiceLists(data.filter((l) => l.is_active)))
      .catch((error) => showError(error, 'Unable to load choice lists'));
  }, []);

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
  };

  const startEdit = (definition) => {
    setEditingId(definition.id);
    setForm({
      field_key: definition.field_key,
      label: definition.label,
      data_type: definition.data_type,
      is_required: definition.is_required,
      options: (definition.options || []).join('\n'),
      sort_order: definition.sort_order || 0,
      default_value: definition.default_value ?? null,
      placeholder: definition.placeholder || '',
    });
  };

  const saveField = async (event) => {
    event.preventDefault();
    const options = ['select', 'multi_select'].includes(form.data_type)
      ? form.options.split('\n').map((option) => option.trim()).filter(Boolean)
      : [];
    const payload = {
      label: form.label.trim(),
      is_required: form.is_required,
      options,
      sort_order: Number(form.sort_order) || 0,
      default_value: form.default_value,
      placeholder: form.placeholder.trim() || null,
    };
    if (!editingId) {
      payload.entity_type = entityType;
      payload.field_key = form.field_key.trim().toLowerCase();
      payload.data_type = form.data_type;
    }

    setSaving(true);
    try {
      if (editingId) {
        await api.patch(`/api/v1/custom-fields/definitions/${editingId}`, payload);
        showMessage('Custom field updated');
      } else {
        await api.post('/api/v1/custom-fields/definitions', payload);
        showMessage('Custom field created');
      }
      resetForm();
      await loadDefinitions(entityType);
      return true;
    } catch (error) {
      showError(error, 'Unable to save custom field');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (definition) => {
    try {
      await api.patch(`/api/v1/custom-fields/definitions/${definition.id}`, { is_active: !definition.is_active });
      await loadDefinitions(entityType);
      showMessage(definition.is_active ? 'Custom field archived' : 'Custom field enabled');
    } catch (error) {
      showError(error, 'Unable to update custom field');
    }
  };

  const selectEntityType = () => {
    const nextType = entityTypeInput.trim().toLowerCase();
    if (!nextType || nextType === entityType) return;
    resetForm();
    setEntityType(nextType);
  };

  return (
    <div className="space-y-4">
      <section className="ui-panel ui-panel-padding">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-section font-semibold text-ink">Custom fields</h2>
            <p className="mt-1 max-w-2xl text-body text-ink-muted">Define typed fields for a record type. Stable keys work across forms, APIs, imports, and reports; values are validated by the backend.</p>
          </div>
          <label className="block w-full sm:max-w-xs">
            <span className="mb-1.5 block text-label font-medium text-ink-secondary">Record type key</span>
            <div className="flex gap-2">
              <input value={entityTypeInput} onChange={(event) => setEntityTypeInput(event.target.value.toLowerCase())} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); selectEntityType(); } }} minLength={2} maxLength={80} className={inputClass} placeholder="e.g. lead or service_case" />
              <button type="button" onClick={selectEntityType} disabled={loading || entityTypeInput.trim().length < 2} className="h-10 shrink-0 rounded-full border border-line bg-surface px-4 text-body font-medium text-ink-secondary hover:bg-sunken disabled:opacity-50">Load</button>
            </div>
          </label>
        </div>
      </section>

      {(canCreate || (editingId && canUpdate)) && <section className="ui-panel ui-panel-padding">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-section font-semibold text-ink">{editingId ? 'Edit field definition' : 'Add a field'}</h3>
            <p className="mt-1 text-label text-ink-muted">Entity: <code className="rounded-chip bg-sunken px-1.5 py-0.5 text-ink-secondary">{entityType || '—'}</code></p>
          </div>
          {editingId && <button type="button" onClick={resetForm} className="inline-flex size-9 items-center justify-center rounded-full text-ink-muted hover:bg-sunken" aria-label="Cancel editing"><X size={17} /></button>}
        </div>

        <ManagedForm onSubmit={saveField} className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          {!editingId && <label className="block lg:col-span-3">
            <span className="mb-1.5 block text-label font-medium text-ink-secondary">Stable key</span>
            <input value={form.field_key} onChange={(event) => setForm((current) => ({ ...current, field_key: event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_') }))} minLength={2} maxLength={64} required className={inputClass} placeholder="customer_segment" />
          </label>}
          <label className={`block ${editingId ? 'lg:col-span-4' : 'lg:col-span-3'}`}>
            <span className="mb-1.5 block text-label font-medium text-ink-secondary">Label</span>
            <input value={form.label} onChange={(event) => setForm((current) => ({ ...current, label: event.target.value }))} maxLength={120} required className={inputClass} placeholder="Customer segment" />
          </label>
          {!editingId && <label className="block lg:col-span-2">
            <span className="mb-1.5 block text-label font-medium text-ink-secondary">Field type</span>
            <select value={form.data_type} onChange={(event) => setForm((current) => ({ ...current, data_type: event.target.value, options: '', default_value: null }))} className={inputClass}>
              {FIELD_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
            </select>
          </label>}
          <label className="block lg:col-span-2">
            <span className="mb-1.5 block text-label font-medium text-ink-secondary">Order</span>
            <input type="number" min="0" max="10000" value={form.sort_order} onChange={(event) => setForm((current) => ({ ...current, sort_order: event.target.value }))} className={inputClass} />
          </label>
          <label className="flex items-center gap-2 self-end pb-2 text-body text-ink-secondary lg:col-span-2">
            <input type="checkbox" checked={form.is_required} onChange={(event) => setForm((current) => ({ ...current, is_required: event.target.checked }))} className="size-4 accent-ink" />
            Required
          </label>
          <label className="block lg:col-span-6">
            <span className="mb-1.5 block text-label font-medium text-ink-secondary">Placeholder</span>
            <input value={form.placeholder} maxLength={200} onChange={(e) => setForm((f) => ({ ...f, placeholder: e.target.value }))} className={inputClass} />
          </label>
          <label className="block lg:col-span-6">
            <span className="mb-1.5 block text-label font-medium text-ink-secondary">Default value</span>
            {['select', 'multi_select', 'boolean'].includes(form.data_type) ? <select
              multiple={form.data_type === 'multi_select'}
              value={form.data_type === 'multi_select' ? (Array.isArray(form.default_value) ? form.default_value : [])
                : form.default_value == null ? '' : String(form.default_value)}
              onChange={(e) => setForm((f) => ({ ...f, default_value: f.data_type === 'multi_select'
                ? Array.from(e.target.selectedOptions, (o) => o.value)
                : e.target.value === '' ? null : f.data_type === 'boolean' ? e.target.value === 'true' : e.target.value }))}
              className={inputClass}>
              {form.data_type !== 'multi_select' && <option value="">No default</option>}
              {(form.data_type === 'boolean' ? ['true', 'false'] : form.options.split('\n').map((v) => v.trim()).filter(Boolean))
                .map((v) => <option key={v} value={v}>{v}</option>)}
            </select> : <input type={form.data_type === 'number' ? 'number' : form.data_type === 'date' ? 'date' : 'text'} step="any"
              value={form.default_value ?? ''} onChange={(e) => setForm((f) => ({ ...f, default_value: e.target.value === '' ? null
                : f.data_type === 'number' ? Number(e.target.value) : e.target.value }))} className={inputClass} />}
          </label>
          {['select', 'multi_select'].includes(form.data_type) && <label className="block lg:col-span-10">
            <span className="mb-1.5 block text-label font-medium text-ink-secondary">Choices, one per line</span>
            {choiceLists.length > 0 && <select aria-label="Copy choices from a saved list" className="ui-select mb-2 w-full"
              value="" onChange={(event) => {
                const list = choiceLists.find((l) => l.key === event.target.value);
                if (list) setForm((current) => ({ ...current, options: list.values.join('\n') }));
              }}>
              <option value="">Copy from a saved choice list</option>
              {choiceLists.map((l) => <option key={l.key} value={l.key}>{l.name}</option>)}
            </select>}
            <textarea value={form.options} onChange={(event) => setForm((current) => ({ ...current, options: event.target.value }))} rows={3} className={`${inputClass} h-auto py-2`} placeholder={'Standard\nPremium\nEnterprise'} />
          </label>}
          <div className="flex items-end lg:col-span-2">
            <button type="submit" disabled={saving || !entityType.trim()} className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-control bg-brand px-4 text-body font-semibold text-on-brand shadow-primary hover:bg-brand-hover disabled:pointer-events-none disabled:opacity-50">
              {editingId ? <Save size={15} /> : <Plus size={15} />}
              {saving ? 'Saving…' : editingId ? 'Save changes' : 'Add field'}
            </button>
          </div>
        </ManagedForm>
        <div className="mt-4 rounded-control border border-line bg-sunken p-4">
          <h4 className="text-label font-semibold text-ink">Form preview</h4>
          <p className="mt-1 text-micro text-ink-muted">Preview updates as you edit the field.</p>
          <label className="mt-3 block text-label text-ink-secondary">
            {form.label || 'Field label'} {form.is_required && <span className="text-danger">*</span>}
            {form.data_type === 'boolean' ? <input type="checkbox" disabled className="ml-2" /> :
              ['select', 'multi_select'].includes(form.data_type) ?
                <select disabled className="ui-select mt-1 w-full" multiple={form.data_type === 'multi_select'}>
                  {form.data_type === 'select' && <option>Select an option</option>}
                  {form.options.split('\n').map((o) => o.trim()).filter(Boolean).map((o, i) => <option key={i}>{o}</option>)}
                </select> :
                <input disabled placeholder={form.placeholder || 'Enter value'} value={form.default_value ?? ''} readOnly type={form.data_type === 'number' ? 'number' : form.data_type === 'date' ? 'date' : 'text'} className="ui-input mt-1 w-full" />}
          </label>
        </div>
      </section>}

      <section className="overflow-hidden ui-panel">
        <div className="flex items-center justify-between border-b border-line ui-panel-heading">
          <div>
            <h3 className="text-section font-semibold text-ink">Defined fields</h3>
            <p className="mt-0.5 text-label text-ink-muted">{definitions.length} field{definitions.length === 1 ? '' : 's'} for {entityType || 'this record type'}</p>
          </div>
        </div>
        {loading ? <p className="px-5 py-8 text-center text-body text-ink-muted">Loading fields…</p> : definitions.length === 0 ? (
          <p className="px-5 py-10 text-center text-body text-ink-muted">No fields are defined for this record type yet.</p>
        ) : (
          <div className="divide-y divide-line">
            {definitions.map((definition) => (
              <div key={definition.id} className={`flex flex-col gap-3 px-5 py-3 sm:flex-row sm:items-center sm:justify-between ${definition.is_active ? '' : 'opacity-60'}`}>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-ink">{definition.label}</span>
                    {definition.is_required && <span className="rounded-chip bg-warning-soft px-2 py-0.5 text-micro font-medium text-warning">Required</span>}
                    {!definition.is_active && <span className="rounded-chip bg-sunken px-2 py-0.5 text-micro font-medium text-ink-muted">Archived</span>}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-label text-ink-muted">
                    <code>{definition.field_key}</code>
                    <span>{FIELD_TYPES.find((type) => type.value === definition.data_type)?.label || definition.data_type}</span>
                    {definition.options?.length > 0 && <span>{definition.options.join(' · ')}</span>}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {canUpdate && <button type="button" onClick={() => startEdit(definition)} aria-label={`Edit ${definition.label}`} className="inline-flex size-9 items-center justify-center rounded-full text-ink-muted hover:bg-sunken hover:text-ink"><Edit3 size={16} /></button>}
                  {canUpdate && <button type="button" onClick={() => toggleActive(definition)} aria-label={`${definition.is_active ? 'Archive' : 'Enable'} ${definition.label}`} className="inline-flex size-9 items-center justify-center rounded-full text-ink-muted hover:bg-sunken hover:text-ink">
                    {definition.is_active ? <ToggleRight size={18} /> : <ToggleLeft size={18} />}
                  </button>}
                  {definition.is_active && <Check size={15} className="ml-1 text-success" aria-label="Active" />}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

const inputClass = 'h-10 w-full rounded-control border border-control bg-surface px-3 text-body text-ink placeholder:text-ink-muted focus:border-accent-strong focus:outline-2 focus:outline-accent';
