import { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw, ShoppingCart, Trash2 } from 'lucide-react';
import api from '@/shared/api/httpClient.js';
import { PageHeader, PageRoot, TableShell } from '@/shared/ui/layout/PageShell.jsx';
import { Badge, Button, Input, Select, Tabs } from '@/shared/ui/primitives/Controls.jsx';
import Drawer from '@/shared/ui/overlay/Drawer.jsx';
import EmptyState from '@/shared/ui/feedback/EmptyState.jsx';
import { getWorkspaceLabel } from '@/shared/lib/workspacePreferences.js';

const tabs = [
  { value: 'suppliers', label: 'Suppliers' },
  { value: 'requisitions', label: 'Requisitions' },
  { value: 'orders', label: 'Purchase orders' },
  { value: 'receipts', label: 'Goods receipts' },
];
const termKeys = { suppliers: 'suppliers', requisitions: 'purchaseRequisitions', orders: 'purchaseOrders', receipts: 'goodsReceipts' };
const titles = { suppliers: 'Supplier', requisitions: 'Requisition', orders: 'Purchase order' };
const blankLine = () => ({ material_id: '', quantity: '', unit_cost: '' });
const statusLabel = (s) => s?.toLowerCase().replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase());
const tone = (s) => ({ APPROVED: 'success', RECEIVED: 'success', ORDERED: 'info', PARTIALLY_RECEIVED: 'warning' }[s] || 'neutral');
const errorMessage = (e) => typeof e?.response?.data?.detail === 'string' ? e.response.data.detail : 'Could not complete the request. Please try again.';
const date = (value) => value ? new Date(value).toLocaleDateString() : '—';

function Field({ label, children }) {
  return <label className="flex flex-col gap-1.5 text-label font-medium text-ink">{label}{children}</label>;
}

export default function ProcurementPage() {
  const [tab, setTab] = useState('suppliers');
  const [data, setData] = useState({ suppliers: [], requisitions: [], orders: [], receipts: [], materials: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState(null);
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const keys = ['suppliers', 'requisitions', 'orders', 'receipts'];
      const responses = await Promise.all([...keys.map((key) => api.get('/procurement/' + key)), api.get('/materials/')]);
      setData(Object.fromEntries([...keys, 'materials'].map((key, i) => [key, responses[i].data || []])));
      setError('');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const open = (kind, record = null) => {
    setFormError('');
    if (kind === 'suppliers') {
      setForm({ kind, id: record?.id, name: record?.name || '', contact_name: record?.contact_name || '',
        email: record?.email || '', phone: record?.phone || '', notes: record?.notes || '', is_active: record?.is_active ?? true });
    } else if (kind === 'receive') {
      setForm({ kind, id: record.id, notes: '', lines: record.items
        .filter((i) => i.quantity - i.received_quantity > 1e-9)
        .map((i) => ({ id: i.id, label: i.material_name || i.material_code, remaining: i.quantity - i.received_quantity, quantity: '' })) });
    } else if (kind === 'convert') {
      setForm({ kind, id: record.id, supplier_id: '' });
    } else {
      setForm({ kind, requester: '', supplier_id: '', notes: '', lines: [blankLine()] });
    }
  };
  const update = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const updateLine = (index, key, value) => setForm((f) => ({ ...f, lines: f.lines.map((l, i) => i === index ? { ...l, [key]: value } : l) }));
  const act = async (path) => {
    if (busy) return;
    setBusy(true);
    try { await api.post(path); await load(); }
    catch (e) { setError(errorMessage(e)); }
    finally { setBusy(false); }
  };
  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setFormError('');
    try {
      const base = '/procurement/';
      if (form.kind === 'suppliers') {
        const { name, contact_name, email, phone, notes, is_active } = form;
        const payload = { name, contact_name, email, phone, notes, is_active };
        if (form.id) await api.put(base + 'suppliers/' + form.id, payload);
        else await api.post(base + 'suppliers', payload);
      } else if (form.kind === 'convert') {
        await api.post(base + 'requisitions/' + form.id + '/create-order', { supplier_id: Number(form.supplier_id) });
        setTab('orders');
      } else if (form.kind === 'receive') {
        const items = form.lines.filter((l) => Number(l.quantity) > 0)
          .map((l) => ({ purchase_order_item_id: l.id, quantity: Number(l.quantity) }));
        if (!items.length) { setFormError('Enter a quantity for at least one line.'); return; }
        await api.post(base + 'orders/' + form.id + '/receipts', { items, notes: form.notes });
        setTab('receipts');
      } else {
        const items = form.lines.map((l) => ({ material_id: Number(l.material_id), quantity: Number(l.quantity), unit_cost: Number(l.unit_cost) }));
        const payload = { items, notes: form.notes, ...(form.kind === 'requisitions'
          ? { requester: form.requester } : { supplier_id: Number(form.supplier_id) }) };
        await api.post(base + form.kind, payload);
      }
      setForm(null);
      await load();
    } catch (e) { setFormError(errorMessage(e)); }
    finally { setBusy(false); }
  };
  const supplierSelect = () => <Field label="Supplier">
    <Select required value={form.supplier_id} onChange={(e) => update('supplier_id', e.target.value)}>
      <option value="">Select supplier</option>
      {data.suppliers.filter((s) => s.is_active).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
    </Select>
  </Field>;

  return <PageRoot>
    <PageHeader section="Operations" title={getWorkspaceLabel('procurement', 'Procurement')} subtitle="Manage suppliers, purchasing requests and incoming stock."
      actions={<><Button variant="secondary" onClick={load} disabled={loading}><RefreshCw size={16} /> Refresh</Button>
        {titles[tab] && <Button onClick={() => open(tab)}><Plus size={16} /> New {titles[tab]}</Button>}</>} />
    <Tabs label="Procurement sections" items={tabs.map((item) => ({ ...item, label: getWorkspaceLabel(termKeys[item.value], item.label) }))} value={tab} onChange={setTab} />
    {error && <div role="alert" className="ui-panel ui-panel-padding text-ink">{error} <Button variant="secondary" onClick={load}>Retry</Button></div>}
    <TableShell>
      {loading ? <p className="p-5 text-ink-muted">Loading procurement records…</p> :
        !data[tab].length ? <EmptyState icon={ShoppingCart} title="No records yet"
          message={tab === 'receipts' ? 'Receive an ordered purchase order to record incoming stock.' : 'Create a record to get started.'} /> :
        <table className="ui-table w-full text-left">
          <thead><tr>
            {(tab === 'suppliers' ? ['Supplier', 'Contact', 'Status', 'Actions'] :
              tab === 'requisitions' ? ['Reference', 'Requester', 'Lines', 'Status', 'Actions'] :
                tab === 'orders' ? ['Order', 'Supplier', 'Lines', 'Status', 'Actions'] :
                  ['Receipt', 'Purchase order', 'Date', 'Lines']).map((h) => <th key={h} className="px-4 py-3">{h}</th>)}
          </tr></thead>
          <tbody>{data[tab].map((r) => <tr key={r.id}>
            <td className="px-4 py-3 font-medium text-ink">{r.name || r.reference || r.po_number}</td>
            {tab === 'suppliers' ? <>
              <td className="px-4 py-3">{r.contact_name || r.email || '—'}</td>
              <td className="px-4 py-3"><Badge variant={r.is_active ? 'success' : 'neutral'}>{r.is_active ? 'Active' : 'Inactive'}</Badge></td>
              <td className="px-4 py-3"><Button variant="secondary" onClick={() => open('suppliers', r)}>Edit</Button></td>
            </> : tab === 'receipts' ? <>
              <td className="px-4 py-3">{data.orders.find((o) => o.id === r.purchase_order_id)?.po_number || '—'}</td>
              <td className="px-4 py-3">{date(r.received_at)}</td><td className="px-4 py-3">{r.items.length}</td>
            </> : <>
              <td className="px-4 py-3">{tab === 'requisitions' ? r.requester : r.supplier_name}</td>
              <td className="px-4 py-3">{r.items.length}</td>
              <td className="px-4 py-3"><Badge variant={tone(r.status)}>{statusLabel(r.status)}</Badge></td>
              <td className="px-4 py-3">
                {tab === 'requisitions' && r.status === 'DRAFT' && <Button variant="secondary" disabled={busy} onClick={() => act('/procurement/requisitions/' + r.id + '/approve')}>Approve</Button>}
                {tab === 'requisitions' && r.status === 'APPROVED' && <Button variant="secondary" onClick={() => open('convert', r)}>Create order</Button>}
                {tab === 'orders' && r.status === 'DRAFT' && <Button variant="secondary" disabled={busy} onClick={() => act('/procurement/orders/' + r.id + '/order')}>Mark ordered</Button>}
                {tab === 'orders' && ['ORDERED', 'PARTIALLY_RECEIVED'].includes(r.status) && <Button variant="secondary" onClick={() => open('receive', r)}>Receive</Button>}
              </td>
            </>}
          </tr>)}</tbody>
        </table>}
    </TableShell>
    <Drawer isOpen={Boolean(form)} onClose={() => !busy && setForm(null)} title={form?.kind === 'convert' ? 'Create purchase order' : form?.kind === 'receive' ? 'Receive goods' : (form?.id ? 'Edit ' : 'New ') + (titles[form?.kind] || '')}>
      {form && <form onSubmit={submit} className="flex flex-col gap-4">
        {formError && <p role="alert" className="ui-field-error">{formError}</p>}
        {form.kind === 'suppliers' && <>
          {[['name', 'Supplier name'], ['contact_name', 'Contact name'], ['email', 'Email'], ['phone', 'Phone']].map(([key, label]) =>
            <Field key={key} label={label}><Input required={key === 'name'} type={key === 'email' ? 'email' : 'text'} value={form[key]} onChange={(e) => update(key, e.target.value)} /></Field>)}
          <label className="flex items-center gap-2 text-ink"><input type="checkbox" checked={form.is_active} onChange={(e) => update('is_active', e.target.checked)} /> Active supplier</label>
        </>}
        {form.kind === 'requisitions' && <Field label="Requester"><Input required value={form.requester} onChange={(e) => update('requester', e.target.value)} /></Field>}
        {['orders', 'convert'].includes(form.kind) && supplierSelect()}
        {['orders', 'requisitions'].includes(form.kind) && <>
          {form.lines.map((l, i) => <div key={i} className="ui-panel ui-panel-padding flex flex-col gap-3">
            <Field label={'Material ' + (i + 1)}><Select required value={l.material_id} onChange={(e) => updateLine(i, 'material_id', e.target.value)}>
              <option value="">Select material</option>{data.materials.map((m) => <option key={m.id} value={m.id}>{m.code} · {m.name} ({m.base_uom})</option>)}
            </Select></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Quantity"><Input type="number" min="0.000000001" step="any" required value={l.quantity} onChange={(e) => updateLine(i, 'quantity', e.target.value)} /></Field>
              <Field label="Unit cost"><Input type="number" min="0" step="any" value={l.unit_cost} onChange={(e) => updateLine(i, 'unit_cost', e.target.value)} /></Field>
            </div>
            {form.lines.length > 1 && <Button type="button" variant="ghost" onClick={() => update('lines', form.lines.filter((_, n) => n !== i))}><Trash2 size={16} /> Remove line</Button>}
          </div>)}
          <Button type="button" variant="secondary" onClick={() => update('lines', [...form.lines, blankLine()])}><Plus size={16} /> Add line</Button>
        </>}
        {form.kind === 'receive' && form.lines.map((l, i) => <Field key={l.id} label={l.label + ' · ' + l.remaining + ' remaining'}>
          <Input type="number" min="0" max={l.remaining} step="any" value={l.quantity} onChange={(e) => updateLine(i, 'quantity', e.target.value)} />
        </Field>)}
        {form.kind !== 'convert' && <Field label="Notes"><textarea className="ui-input" value={form.notes} onChange={(e) => update('notes', e.target.value)} /></Field>}
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" disabled={busy} onClick={() => setForm(null)}>Cancel</Button>
          <Button type="submit" loading={busy}>Save</Button></div>
      </form>}
    </Drawer>
  </PageRoot>;
}
