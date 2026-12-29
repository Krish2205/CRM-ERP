import { useEffect, useState } from 'react';
import api from '@/shared/api/httpClient.js';
import { Button, Input } from '@/shared/ui/primitives/Controls.jsx';
import { useAuth } from '@/features/auth/state/AuthProvider.jsx';
import { showError, showMessage } from '@/shared/lib/errors.js';

const labels = [
  ['procurement', 'Procurement'], ['suppliers', 'Suppliers'],
  ['purchaseRequisitions', 'Requisitions'], ['purchaseOrders', 'Purchase orders'], ['goodsReceipts', 'Goods receipts'],
];

export default function ProcurementPreferences() {
  const [settings, setSettings] = useState(null);
  const [terms, setTerms] = useState({});
  const [saving, setSaving] = useState(false);
  const { updateWorkspaceSettings } = useAuth();
  useEffect(() => {
    api.get('/api/v1/workspace/settings').then(({ data }) => {
      setSettings(data); setTerms(data.terminology || {});
    }).catch((e) => showError(e, 'Unable to load procurement preferences'));
  }, []);
  const save = async (event) => {
    event.preventDefault();
    if (!settings || saving) return;
    setSaving(true);
    try {
      const terminology = Object.fromEntries(Object.entries(terms).map(([key, value]) => [key, value.trim()]).filter(([, value]) => value));
      const { data } = await api.put('/api/v1/workspace/settings', { ...settings, terminology });
      setSettings(data); setTerms(data.terminology); updateWorkspaceSettings(data);
      showMessage('Procurement preferences saved');
    } catch (e) { showError(e, 'Unable to save procurement preferences'); }
    finally { setSaving(false); }
  };
  return <section className="ui-panel ui-panel-padding">
    <h2 className="text-section font-semibold text-ink">Procurement terminology</h2>
    <p className="mt-1 text-label text-ink-muted">Customize the labels shown in Procurement. Clear a label to use its default.</p>
    <form onSubmit={save} className="mt-4 grid gap-4 md:grid-cols-2">
      {labels.map(([key, fallback]) => <label key={key} className="text-label text-ink-secondary">{fallback}
        <Input className="mt-1 w-full" maxLength={100} placeholder={fallback} value={terms[key] || ''}
          onChange={(e) => setTerms((t) => ({ ...t, [key]: e.target.value }))} />
      </label>)}
      <div className="md:col-span-2"><Button type="submit" disabled={!settings} loading={saving}>Save preferences</Button></div>
    </form>
  </section>;
}
