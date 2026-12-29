import { useEffect, useState } from 'react';
import api from '@/shared/api/httpClient.js';
import { Button, Input } from '@/shared/ui/primitives/Controls.jsx';
import { showError, showMessage } from '@/shared/lib/errors.js';

const empty = { key: '', name: '', values: '', is_active: true };
const base = '/configuration-packages/lists';

export default function ConfigurationLists() {
  const [lists, setLists] = useState([]);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const load = () => api.get(base).then(({ data }) => setLists(data)).catch((e) => showError(e, 'Unable to load choice lists'));
  useEffect(() => { load(); }, []);
  const update = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const save = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const payload = { ...form, values: form.values.split('\n').map((v) => v.trim()).filter(Boolean) };
      if (editing) await api.put(base + '/' + form.key, payload);
      else await api.post(base, payload);
      setForm(empty); setEditing(false); await load(); showMessage('Choice list saved');
    } catch (error) { showError(error, 'Unable to save choice list'); }
    finally { setBusy(false); }
  };
  return <div className="space-y-5">
    <section className="ui-panel ui-panel-padding">
      <h2 className="text-section font-semibold text-ink">{editing ? 'Edit choice list' : 'New choice list'}</h2>
      <p className="mt-1 text-label text-ink-muted">Create reusable choices to copy into custom fields.</p>
      <form onSubmit={save} className="mt-4 grid gap-3 md:grid-cols-2">
        <label className="text-label text-ink-secondary">Name<Input required maxLength={120} className="mt-1 w-full" value={form.name} onChange={(e) => update('name', e.target.value)} /></label>
        <label className="text-label text-ink-secondary">Stable key<Input required pattern="[a-z][a-z0-9_]+" minLength={2} maxLength={80} disabled={editing} className="mt-1 w-full" value={form.key} onChange={(e) => update('key', e.target.value)} /></label>
        <label className="text-label text-ink-secondary md:col-span-2">Choices, one per line
          <textarea required rows={5} className="ui-input mt-1 w-full" value={form.values} onChange={(e) => update('values', e.target.value)} />
        </label>
        <label className="flex items-center gap-2 text-body text-ink"><input type="checkbox" checked={form.is_active} onChange={(e) => update('is_active', e.target.checked)} /> Active</label>
        <div className="flex justify-end gap-2">
          {editing && <Button type="button" variant="secondary" onClick={() => { setForm(empty); setEditing(false); }}>Cancel</Button>}
          <Button type="submit" loading={busy}>Save list</Button>
        </div>
      </form>
    </section>
    <section className="ui-panel ui-panel-padding">
      <h2 className="text-section font-semibold text-ink">Saved lists</h2>
      <Input aria-label="Search choice lists" placeholder="Search lists" className="mt-3 w-full" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="mt-3 divide-y divide-line">
        {lists.filter((l) => (l.name + ' ' + l.key).toLowerCase().includes(query.toLowerCase())).map((l) =>
          <div key={l.key} className="flex items-center justify-between gap-3 py-3">
            <div><p className="font-medium text-ink">{l.name}</p><p className="text-label text-ink-muted">{l.key} · {l.values.length} choices · {l.is_active ? 'Active' : 'Archived'}</p></div>
            <Button variant="secondary" onClick={() => { setEditing(true); setForm({ key: l.key, name: l.name, values: l.values.join('\n'), is_active: l.is_active }); }}>Edit</Button>
          </div>)}
        {!lists.length && <p className="py-3 text-ink-muted">No choice lists yet.</p>}
      </div>
    </section>
  </div>;
}
