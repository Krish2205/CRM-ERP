import { ManagedForm } from "@/shared/ui/forms/FormPatterns.jsx";
import { useEffect, useState } from 'react';
import { Plus, Save, Settings2, Trash2 } from 'lucide-react';
import api from '@/shared/api/httpClient.js';
import { showError, showMessage } from '@/shared/lib/errors.js';
import { DEFAULT_WORKSPACE_PREFERENCES } from '@/shared/lib/workspacePreferences.js';
import { useAuth } from '@/features/auth/state/AuthProvider.jsx';

const EMPTY_SETTINGS = DEFAULT_WORKSPACE_PREFERENCES;

export default function WorkspaceSettingsPage() {
  const [settings, setSettings] = useState(EMPTY_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [terms, setTerms] = useState([]);
  const { updateWorkspaceSettings, hasPermission } = useAuth();
  const canUpdate = hasPermission('workspace:update');

  useEffect(() => {
    let active = true;
    api.get('/api/v1/workspace/settings')
      .then(({ data }) => {
        if (!active) return;
        setSettings({ ...EMPTY_SETTINGS, ...data });
        setTerms(Object.entries(data?.terminology || {}).map(([key, label]) => ({ key, label })));
      })
      .catch((error) => showError(error, 'Unable to load workspace settings'))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const update = (field, value) => setSettings((current) => ({ ...current, [field]: value }));

  const save = async (event) => {
    event.preventDefault();
    const terminology = Object.fromEntries(
      terms.map(({ key, label }) => [key.trim(), label.trim()]).filter(([key, label]) => key && label)
    );
    setSaving(true);
    try {
      const { data } = await api.put('/api/v1/workspace/settings', { ...settings, terminology });
      setSettings({ ...EMPTY_SETTINGS, ...data });
      updateWorkspaceSettings(data);
      setTerms(Object.entries(data?.terminology || {}).map(([key, label]) => ({ key, label })));
      showMessage('Workspace settings saved');
      return true;
    } catch (error) {
      showError(error, 'Unable to save workspace settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ManagedForm onSubmit={save} className="space-y-4">
      <section className="ui-panel ui-panel-padding">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent-strong">
            <Settings2 size={19} />
          </span>
          <div>
            <h2 className="text-section font-semibold text-ink">Workspace profile</h2>
            <p className="mt-1 text-body text-ink-muted">Save workspace defaults for modules as they adopt shared configuration.</p>
          </div>
        </div>

        {loading ? (
          <p className="mt-6 text-body text-ink-muted">Loading workspace settings…</p>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Industry profile" hint="Use any label. You can add starter packs and workflows later.">
              <input value={settings.industry_profile} onChange={(event) => update('industry_profile', event.target.value)} maxLength={100} required disabled={!canUpdate} className={inputClass} placeholder="e.g. manufacturing, services, distribution" />
            </Field>
            <Field label="Default currency" hint="Three-letter ISO currency code.">
              <input value={settings.currency_code} onChange={(event) => update('currency_code', event.target.value.toUpperCase())} maxLength={3} minLength={3} required disabled={!canUpdate} className={inputClass} placeholder="INR" />
            </Field>
            <Field label="Locale" hint="Language and formatting preference, such as en or en-GB.">
              <input value={settings.locale} onChange={(event) => update('locale', event.target.value)} maxLength={20} required disabled={!canUpdate} className={inputClass} placeholder="en-IN" />
            </Field>
            <Field label="Time zone" hint="IANA time zone name, such as America/Chicago.">
              <input value={settings.timezone} onChange={(event) => update('timezone', event.target.value)} maxLength={80} required disabled={!canUpdate} className={inputClass} placeholder="UTC" />
            </Field>
          </div>
        )}
      </section>

      <section className="ui-panel ui-panel-padding">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-section font-semibold text-ink">Workspace terminology</h2>
            <p className="mt-1 text-body text-ink-muted">For CRM headings, use keys such as leads, campaigns, quotations, salesOrders, and invoices.</p>
          </div>
          {canUpdate && <button type="button" onClick={() => setTerms((current) => [...current, { key: '', label: '' }])} className="inline-flex h-9 items-center gap-2 rounded-full border border-line bg-surface px-3 text-body font-medium text-ink-secondary hover:bg-sunken">
            <Plus size={16} /> Add label
          </button>}
        </div>

        <div className="mt-4 space-y-2">
          {terms.length === 0 && <p className="rounded-control border border-dashed border-line px-4 py-5 text-center text-body text-ink-muted">No terminology overrides. The application’s standard labels will be used.</p>}
          {terms.map((term, index) => (
            <div key={`${index}-${term.key}`} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_40px] gap-2">
              <input aria-label="Concept key" value={term.key} onChange={(event) => setTerms((current) => current.map((item, i) => i === index ? { ...item, key: event.target.value } : item))} maxLength={80} disabled={!canUpdate} className={inputClass} placeholder="Concept key (e.g. leads)" />
              <input aria-label="Workspace label" value={term.label} onChange={(event) => setTerms((current) => current.map((item, i) => i === index ? { ...item, label: event.target.value } : item))} maxLength={100} disabled={!canUpdate} className={inputClass} placeholder="Label shown to users" />
              {canUpdate && <button type="button" aria-label="Remove terminology label" onClick={() => setTerms((current) => current.filter((_, i) => i !== index))} className="inline-flex size-10 items-center justify-center rounded-full text-ink-muted hover:bg-danger-soft hover:text-danger">
                <Trash2 size={16} />
              </button>}
            </div>
          ))}
        </div>
      </section>

      {canUpdate && <div className="flex justify-end">
        <button type="submit" disabled={loading || saving} className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-5 text-body font-medium text-surface hover:brightness-110 disabled:pointer-events-none disabled:opacity-50">
          <Save size={16} /> {saving ? 'Saving…' : 'Save workspace settings'}
        </button>
      </div>}
    </ManagedForm>
  );
}

function Field({ label, hint, children }) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-label font-medium text-ink-secondary">{label}</span>
      {children}
      <span className="block text-micro text-ink-muted">{hint}</span>
    </label>
  );
}

const inputClass = 'h-10 w-full rounded-control border border-control bg-surface px-3 text-body text-ink placeholder:text-ink-muted focus:border-accent-strong focus:outline-2 focus:outline-accent disabled:bg-sunken disabled:text-ink-muted';
