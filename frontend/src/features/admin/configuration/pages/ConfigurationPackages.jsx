import { useEffect, useRef, useState } from 'react';
import { Download, History, Upload } from 'lucide-react';
import api from '@/shared/api/httpClient.js';
import { Button, Input } from '@/shared/ui/primitives/Controls.jsx';
import { confirmAction, showError, showMessage } from '@/shared/lib/errors.js';
import { useAuth } from '@/features/auth/state/AuthProvider.jsx';

const templates = [
  { name: 'General business', fields: [['lead', 'segment', 'Segment', 'text', []], ['quotation', 'project_ref', 'Project reference', 'text', []]] },
  { name: 'Professional services', fields: [['lead', 'service_area', 'Service area', 'text', []], ['quotation', 'delivery_date', 'Proposed delivery date', 'date', []]] },
  { name: 'Manufacturing', fields: [['lead', 'product_interest', 'Product interest', 'text', []], ['quotation', 'batch_size', 'Batch size', 'number', []]] },
  { name: 'Distribution', fields: [['lead', 'channel', 'Sales channel', 'select', ['Direct', 'Partner']], ['quotation', 'delivery_window', 'Delivery window', 'text', []]] },
  { name: 'Retail', fields: [['lead', 'store_location', 'Store location', 'text', []], ['campaign', 'promotion_code', 'Promotion code', 'text', []]] },
];
const base = '/configuration-packages';

export default function ConfigurationPackages() {
  const { updateWorkspaceSettings } = useAuth();
  const [versions, setVersions] = useState([]);
  const [label, setLabel] = useState('');
  const [preview, setPreview] = useState(null);
  const [source, setSource] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const load = () => api.get(base + '/versions').then(({ data }) => setVersions(data)).catch((e) => showError(e, 'Unable to load versions'));
  useEffect(() => { load(); }, []);
  const run = async (fn) => {
    if (busy) return;
    setBusy(true);
    try { await fn(); } catch (e) { showError(e, 'Configuration operation failed'); }
    finally { setBusy(false); }
  };
  const download = () => run(async () => {
    const { data } = await api.get(base + '/export');
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'workspace-configuration.json'; a.click();
    URL.revokeObjectURL(url);
  });
  const templatePreview = (template) => run(async () => {
    const { data } = await api.get(base + '/export');
    const fields = template.fields.map(([entity_type, field_key, label, data_type, options]) => ({
      entity_type, field_key, label, data_type, options, is_required: false, is_active: true, sort_order: 0,
    })).filter((f) => !data.fields.some((existing) => existing.entity_type === f.entity_type && existing.field_key === f.field_key));
    setPreview({ format_version: 1, workspace: data.workspace, fields });
    setSource(template.name + ' template');
  });
  const readFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      if (file.size > 2000000) throw new Error('File is too large');
      const data = JSON.parse(await file.text());
      if (data.format_version !== 1 || !data.workspace || !Array.isArray(data.fields)) throw new Error('Invalid configuration package');
      setPreview(data); setSource(file.name);
    } catch (e) { showError(e, 'Unable to read configuration file'); }
  };
  const showVersion = (id) => run(async () => {
    const { data } = await api.get(base + '/versions/' + id);
    setPreview(data); setSource('Version ' + id);
  });
  const apply = async () => {
    if (!(await confirmAction('Apply this package? Workspace preferences will be updated and matching fields merged. Other fields will be kept.', { confirmLabel: 'Apply package' }))) return;
    run(async () => {
      await api.post(base + '/import', preview);
      const { data } = await api.get('/api/v1/workspace/settings');
      updateWorkspaceSettings(data);
      setPreview(null); showMessage('Configuration applied'); await load();
    });
  };
  const save = () => run(async () => {
    await api.post(base + '/versions', { label: label.trim() });
    setLabel(''); showMessage('Version saved'); await load();
  });
  return <div className="space-y-5">
    <section className="ui-panel ui-panel-padding">
      <h2 className="text-section font-semibold text-ink">Configuration templates</h2>
      <p className="mt-1 text-label text-ink-muted">Preview editable starter fields for your industry. Existing field keys are preserved.</p>
      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {templates.map((t) => <div key={t.name} className="rounded-control border border-line p-3">
          <p className="font-medium text-ink">{t.name}</p>
          <Button className="mt-3" variant="secondary" disabled={busy} onClick={() => templatePreview(t)}>Preview</Button>
        </div>)}
      </div>
    </section>
    <section className="ui-panel ui-panel-padding">
      <h2 className="text-section font-semibold text-ink">Import & export</h2>
      <p className="mt-1 text-label text-ink-muted">Packages include workspace preferences, custom fields and choice lists. Product and CRM workflow editors remain separate.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="secondary" disabled={busy} onClick={download}><Download size={16} /> Export JSON</Button>
        <Button variant="secondary" disabled={busy} onClick={() => fileRef.current?.click()}><Upload size={16} /> Import JSON</Button>
        <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={readFile} />
      </div>
    </section>
    {preview && <section className="ui-panel ui-panel-padding">
      <h2 className="text-section font-semibold text-ink">Preview · {source}</h2>
      <p className="mt-2 text-label text-ink-muted">Workspace: {preview.workspace.industry_profile} · {preview.workspace.currency_code} · {preview.workspace.locale}</p>
      <ul className="mt-3 divide-y divide-line">
        {preview.fields.map((f, i) => <li key={i} className="flex flex-wrap items-center gap-2 py-2 text-body text-ink">
          <span className="text-label text-ink-muted">{f.entity_type} · {f.data_type}</span>
          <Input aria-label={'Label for ' + f.field_key} value={f.label} onChange={(e) => setPreview((p) => ({
            ...p, fields: p.fields.map((field, n) => n === i ? { ...field, label: e.target.value } : field),
          }))} />
          <Button variant="ghost" onClick={() => setPreview((p) => ({ ...p, fields: p.fields.filter((_, n) => n !== i) }))}>Exclude</Button>
        </li>)}
        {!preview.fields.length && <li className="py-2 text-ink-muted">No field changes in this package.</li>}
      </ul>
      {!!preview.lists?.length && <p className="mt-2 text-label text-ink-muted">Choice lists: {preview.lists.map((l) => l.name).join(', ')}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button disabled={busy} onClick={apply}>Apply package</Button>
        <Button variant="secondary" onClick={() => setPreview(null)}>Cancel</Button>
      </div>
    </section>}
    <section className="ui-panel ui-panel-padding">
      <h2 className="flex items-center gap-2 text-section font-semibold text-ink"><History size={18} /> Version history</h2>
      <p className="mt-1 text-label text-ink-muted">Workspace, field and choice list changes create versions automatically. Restoring merges records without deleting other definitions.</p>
      <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Input aria-label="Version label" placeholder="Version label" required maxLength={180} value={label} onChange={(e) => setLabel(e.target.value)} />
        <Button type="submit" disabled={busy || !label.trim()}>Save version</Button>
      </form>
      <div className="mt-4 divide-y divide-line">
        {!versions.length && <p className="py-3 text-ink-muted">No saved versions yet.</p>}
        {versions.map((v) => <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
          <div><p className="font-medium text-ink">{v.label}</p><p className="text-label text-ink-muted">{new Date(v.created_at).toLocaleString()}</p></div>
          <Button variant="secondary" disabled={busy} onClick={() => showVersion(v.id)}>Preview</Button>
        </div>)}
      </div>
    </section>
  </div>;
}
