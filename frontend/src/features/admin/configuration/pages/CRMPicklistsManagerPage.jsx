import { useCallback, useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Edit2, Plus, Save, Trash2, User, X } from 'lucide-react';
import api from '@/shared/api/httpClient.js';
import { confirmAction, showError, showMessage } from '@/shared/lib/errors.js';

const PICKLISTS = [
  {
    field: 'campaign-owner',
    key: 'campaignOwners',
    title: 'Campaign Owners',
    description: 'People users can select as campaign owner.',
    icon: User,
  },
  {
    field: 'campaign-type',
    key: 'campaignTypes',
    title: 'Campaign Types',
    description: 'Campaign channels and categories users can select.',
    icon: Check,
  },
  {
    field: 'lead-source',
    key: 'leadSources',
    title: 'Lead Sources',
    description: 'Where leads originate, such as referrals or web inquiries.',
    icon: Plus,
  },
  {
    field: 'activity-type',
    key: 'activityTypes',
    title: 'Activity Types',
    description: 'Types users can select when logging lead activities.',
    icon: Edit2,
  },
];

const emptyForm = {
  value: '',
  description: '',
  sequence: 0,
  is_active: true,
};

const PICKLIST_KEY_BY_FIELD = {
  'campaign-type': 'campaignTypes',
  'lead-source': 'leadSources',
  'lead-stage': 'leadStages',
  'activity-type': 'activityTypes',
};

const STARTER_TEMPLATES = [
  {
    id: 'professional-services',
    name: 'Professional services',
    description: 'A relationship-led sales flow for consulting and service teams.',
    values: {
      'campaign-type': ['Referral Program', 'Webinar', 'Thought Leadership'],
      'lead-source': ['Referral', 'Website', 'Partner', 'Webinar'],
      'lead-stage': ['New', 'Discovery', 'Needs Review', 'Proposal', 'Negotiation', 'Won', 'Lost'],
      'activity-type': ['Call', 'Email', 'Meeting', 'Workshop', 'Other'],
    },
  },
  {
    id: 'manufacturing-distribution',
    name: 'Manufacturing and distribution',
    description: 'A pipeline for product evaluation, quoting, and channel sales.',
    values: {
      'campaign-type': ['Trade Show', 'Product Launch', 'Distributor Outreach'],
      'lead-source': ['Trade Show', 'Distributor', 'Website', 'Referral', 'Partner'],
      'lead-stage': ['New', 'Qualified', 'Sample Review', 'Quotation', 'Negotiation', 'Won', 'Lost'],
      'activity-type': ['Call', 'Email', 'Meeting', 'Site Visit', 'Sample Review', 'Other'],
    },
  },
  {
    id: 'subscription-sales',
    name: 'Subscription sales',
    description: 'A recurring-revenue flow for trials, onboarding, and renewals.',
    values: {
      'campaign-type': ['Lifecycle Email', 'Product Webinar', 'Referral Program'],
      'lead-source': ['Website', 'Product Signup', 'Referral', 'Partner'],
      'lead-stage': ['New', 'Trial', 'Evaluation', 'Proposal', 'Won', 'Lost'],
      'activity-type': ['Call', 'Email', 'Meeting', 'Product Demo', 'Renewal Review', 'Other'],
    },
  },
];

export default function CRMPicklistsManagerPage() {
  const [picklists, setPicklists] = useState({ campaignOwners: [], campaignTypes: [], leadSources: [], leadStages: [], activityTypes: [] });
  const [forms, setForms] = useState({});
  const [editing, setEditing] = useState({});
  const [loading, setLoading] = useState(false);
  const [pipelines, setPipelines] = useState([]);
  const [activePipelineId, setActivePipelineId] = useState('');
  const [pipelineName, setPipelineName] = useState('Default Lead Pipeline');
  const [pipelineIsDefault, setPipelineIsDefault] = useState(false);
  const [stageDraft, setStageDraft] = useState([]);
  const [rules, setRules] = useState([]);
  const [ruleDraft, setRuleDraft] = useState({ name: '', from_stage: '', to_stage: '', activity_type: '', notes: '', due_in_days: 0 });

  const loadPicklists = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get('/config/crm-picklists');
      setPicklists({
        campaignOwners: response.data?.campaignOwners || [],
        campaignTypes: response.data?.campaignTypes || [],
        leadSources: response.data?.leadSources || [],
        leadStages: response.data?.leadStages || [],
        activityTypes: response.data?.activityTypes || [],
      });
    } catch (error) {
      showError(error, 'Failed to load CRM fields');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadPipelines = useCallback(async (preferredId = '') => {
    try {
      const response = await api.get('/api/v1/workflows/pipelines', { params: { entity_type: 'lead' } });
      const rows = response.data || [];
      setPipelines(rows);
      const selected = rows.find((item) => item.id === Number(preferredId)) || rows.find((item) => item.is_default) || rows[0];
      if (selected) {
        setActivePipelineId(String(selected.id));
        setPipelineName(selected.name);
        setPipelineIsDefault(Boolean(selected.is_default));
        setStageDraft(selected.stages || []);
        const rulesResponse = await api.get('/api/v1/workflows/rules', { params: { pipeline_id: selected.id } });
        setRules(rulesResponse.data || []);
      }
    } catch (error) {
      showError(error, 'Failed to load workflow pipelines');
    }
  }, []);

  useEffect(() => {
    loadPicklists();
    loadPipelines();
  }, [loadPicklists, loadPipelines]);

  const selectPipeline = async (pipelineId) => {
    const selected = pipelines.find((item) => item.id === Number(pipelineId));
    if (!selected) return;
    setActivePipelineId(String(selected.id));
    setPipelineName(selected.name);
    setPipelineIsDefault(Boolean(selected.is_default));
    setStageDraft(selected.stages || []);
    try {
      const response = await api.get('/api/v1/workflows/rules', { params: { pipeline_id: selected.id } });
      setRules(response.data || []);
    } catch (error) {
      showError(error, 'Failed to load workflow rules');
    }
  };

  const savePipeline = async () => {
    if (!pipelineName.trim() || !stageDraft.length) {
      showMessage('Add a pipeline name and at least one stage.');
      return;
    }
    try {
      const payload = { name: pipelineName.trim(), entity_type: 'lead', stages: stageDraft, is_default: pipelineIsDefault, is_active: true };
      const response = activePipelineId
        ? await api.put(`/api/v1/workflows/pipelines/${activePipelineId}`, payload)
        : await api.post('/api/v1/workflows/pipelines', payload);
      showMessage('Pipeline saved.');
      await loadPipelines(activePipelineId);
      setActivePipelineId(String(response.data.id));
      setPipelineName(response.data.name);
      setPipelineIsDefault(Boolean(response.data.is_default));
      setStageDraft(response.data.stages || []);
      const rulesResponse = await api.get('/api/v1/workflows/rules', { params: { pipeline_id: response.data.id } });
      setRules(rulesResponse.data || []);
    } catch (error) {
      showError(error, 'Could not save pipeline');
    }
  };

  const addPipeline = async () => {
    setActivePipelineId('');
    setPipelineName('New Lead Pipeline');
    setPipelineIsDefault(false);
    setStageDraft([]);
    setRules([]);
    setRuleDraft({ name: '', from_stage: '', to_stage: '', activity_type: '', notes: '', due_in_days: 0 });
  };

  const saveRule = async () => {
    if (!activePipelineId || !ruleDraft.name.trim() || !ruleDraft.to_stage) {
      showMessage('Choose a target stage and enter a rule name.');
      return;
    }
    try {
      const response = await api.post(`/api/v1/workflows/pipelines/${activePipelineId}/rules`, {
        name: ruleDraft.name.trim(),
        from_stage: ruleDraft.from_stage || null,
        to_stage: ruleDraft.to_stage,
        action_type: 'create_activity',
        action_config: { activity_type: ruleDraft.activity_type || 'Task', notes: ruleDraft.notes || ruleDraft.name, assigned_to: ruleDraft.assigned_to || null, due_in_days: Number(ruleDraft.due_in_days) || 0 },
        is_active: true,
      });
      setRules((current) => [...current, response.data]);
      setRuleDraft({ name: '', from_stage: '', to_stage: '', activity_type: '', notes: '', assigned_to: '', due_in_days: 0 });
      showMessage('Workflow rule added.');
    } catch (error) {
      showError(error, 'Could not add workflow rule');
    }
  };

  const deleteRule = async (rule) => {
    if (!(await confirmAction(`Delete workflow rule “${rule.name}”?`, { confirmLabel: 'Delete' }))) return;
    try {
      await api.delete(`/api/v1/workflows/rules/${rule.id}`);
      setRules((current) => current.filter((item) => item.id !== rule.id));
    } catch (error) {
      showError(error, 'Could not delete workflow rule');
    }
  };

  const setFormValue = (field, value) => {
    setForms((prev) => ({
      ...prev,
      [field]: {
        ...(prev[field] || emptyForm),
        value,
      },
    }));
  };

  const setFormProperty = (field, property, value) => {
    setForms((prev) => ({
      ...prev,
      [field]: { ...(prev[field] || emptyForm), [property]: value },
    }));
  };

  const resetForm = (field) => {
    setForms((prev) => ({ ...prev, [field]: emptyForm }));
    setEditing((prev) => ({ ...prev, [field]: null }));
  };

  const startEdit = (field, item) => {
    setEditing((prev) => ({ ...prev, [field]: item.id }));
    setForms((prev) => ({
      ...prev,
      [field]: {
        value: item.value,
        description: item.description || '',
        sequence: item.sequence || 0,
        is_active: item.is_active !== false,
      },
    }));
  };

  const saveValue = async (field) => {
    const form = forms[field] || emptyForm;
    if (!form.value.trim()) {
      showMessage('Enter a value first', { type: 'error' });
      return;
    }

    try {
      const editingId = editing[field];
      if (editingId) {
        await api.put(`/config/crm-picklists/${field}/values/${editingId}`, form);
        showMessage('Value updated', { type: 'success' });
      } else {
        await api.post(`/config/crm-picklists/${field}/values`, form);
        showMessage('Value added', { type: 'success' });
      }
      resetForm(field);
      loadPicklists();
    } catch (error) {
      showError(error, 'Could not save value');
    }
  };

  const deleteValue = async (field, item) => {
    if (!(await confirmAction(`Delete "${item.value}"?`, { confirmLabel: 'Delete' }))) return;

    try {
      await api.delete(`/config/crm-picklists/${field}/values/${item.id}`);
      showMessage('Value deleted', { type: 'success' });
      loadPicklists();
    } catch (error) {
      showError(error, 'Could not delete value');
    }
  };

  const applyTemplate = async (template) => {
    if (loading) return;
    if (!(await confirmAction(`Add missing values from “${template.name}”? Existing values will stay and all added values can be edited afterward.`, { confirmLabel: 'Add values' }))) return;
    try {
      for (const [field, values] of Object.entries(template.values)) {
        const list = picklists[PICKLIST_KEY_BY_FIELD[field]] || [];
        for (const value of values) {
          const existing = list.find((item) => item.value.toLowerCase() === value.toLowerCase());
          if (existing?.is_active === false) {
            await api.put(`/config/crm-picklists/${field}/values/${existing.id}`, { ...existing, is_active: true });
          } else if (!existing) {
            await api.post(`/config/crm-picklists/${field}/values`, { value, is_active: true });
          }
        }
      }
      const pipelineResponse = await api.get('/api/v1/workflows/pipelines', { params: { entity_type: 'lead' } });
      const defaultPipeline = (pipelineResponse.data || []).find((pipeline) => pipeline.is_default);
      if (defaultPipeline) {
        const oldStages = defaultPipeline.stages || [];
        const oldNames = new Set(oldStages.map((stage) => stage.name.toLowerCase()));
        const addedNames = (template.values['lead-stage'] || []).filter((name) => !oldNames.has(name.toLowerCase()));
        if (addedNames.length) {
          const allNames = [...oldStages.map((stage) => stage.name), ...addedNames];
          const mergedStages = [
            ...oldStages.map((stage) => ({
              ...stage,
              allowed_next_stages: stage.allowed_next_stages?.length
                ? [...new Set([...stage.allowed_next_stages, ...addedNames])]
                : [],
            })),
            ...addedNames.map((name) => ({ name, required_fields: [], allowed_next_stages: allNames })),
          ];
          await api.put(`/api/v1/workflows/pipelines/${defaultPipeline.id}`, { ...defaultPipeline, stages: mergedStages });
        }
      }
      await loadPicklists();
      await loadPipelines(activePipelineId);
      showMessage(`${template.name} values added. You can edit them below.`, { type: 'success' });
    } catch (error) {
      showError(error, 'Could not apply starter configuration');
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-ink">CRM Fields</h2>
        <p className="text-sm text-ink-muted mt-1">Manage workspace dropdown values used across CRM records.</p>
      </div>

      <section className="ui-panel ui-panel-padding ">
        <h3 className="font-semibold text-ink">Starter configurations</h3>
        <p className="mt-1 text-sm text-ink-muted">Add a set of suggested options. Existing values stay in place, and each option remains editable below.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {STARTER_TEMPLATES.map((template) => (
            <article key={template.id} className="rounded-lg border border-line bg-sunken p-4">
              <h4 className="text-sm font-semibold text-ink">{template.name}</h4>
              <p className="mt-1 min-h-10 text-xs leading-relaxed text-ink-muted">{template.description}</p>
              <button type="button" onClick={() => applyTemplate(template)} disabled={loading} className="mt-3 rounded-md bg-brand px-3 py-2 text-xs font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-50">Add suggested values</button>
            </article>
          ))}
        </div>
      </section>

      <section className="ui-panel ui-panel-padding space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="min-w-52 flex-1 text-xs font-semibold text-ink-secondary">
            Lead pipeline
            <select value={activePipelineId} onChange={(event) => selectPipeline(event.target.value)} className="mt-1 block h-10 w-full rounded-card border border-line bg-surface px-3 text-sm text-ink">
              {pipelines.map((pipeline) => <option key={pipeline.id} value={pipeline.id}>{pipeline.name}{pipeline.is_default ? ' (default)' : ''}</option>)}
              {!activePipelineId && <option value="">New pipeline</option>}
            </select>
          </label>
          <button type="button" onClick={addPipeline} className="h-10 rounded-lg border border-line px-4 text-sm font-semibold text-ink-secondary">New pipeline</button>
          <label className="min-w-52 flex-1 text-xs font-semibold text-ink-secondary">
            Pipeline name
            <input value={pipelineName} onChange={(event) => setPipelineName(event.target.value)} className="mt-1 block h-10 w-full rounded-lg border border-line px-3 text-sm" />
          </label>
          <label className="flex h-10 items-center gap-2 px-2 text-xs text-ink-secondary">
            <input type="checkbox" checked={pipelineIsDefault} onChange={(event) => setPipelineIsDefault(event.target.checked)} />
            Default pipeline
          </label>
          <button type="button" onClick={savePipeline} className="h-10 rounded-lg bg-brand px-4 text-sm font-semibold text-on-brand hover:bg-brand-hover">Save pipeline</button>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-ink">Stages and transitions</h3>
              <p className="text-xs text-ink-muted">Leave allowed next stages empty to allow any transition. Required fields use lead field keys, separated by commas.</p>
            </div>
            <button type="button" onClick={() => setStageDraft((current) => [...current, { name: '', required_fields: [], allowed_next_stages: [] }])} className="rounded-md border border-line px-3 py-2 text-xs font-semibold text-ink-secondary">Add stage</button>
          </div>
          {stageDraft.map((stage, index) => (
            <div key={`${index}-${stage.name}`} className="grid gap-2 rounded-lg border border-line bg-sunken p-3 lg:grid-cols-[1fr_1.2fr_1.6fr_auto]">
              <label className="text-[11px] font-semibold text-ink-muted">Stage name
                <input value={stage.name} onChange={(event) => setStageDraft((current) => current.map((item, i) => i === index ? { ...item, name: event.target.value } : item))} className="mt-1 h-9 w-full rounded border border-line bg-surface px-2 text-sm text-ink" />
              </label>
              <label className="text-[11px] font-semibold text-ink-muted">Required fields
                <input value={(stage.required_fields || []).join(', ')} onChange={(event) => setStageDraft((current) => current.map((item, i) => i === index ? { ...item, required_fields: event.target.value.split(',').map((part) => part.trim()).filter(Boolean) } : item))} placeholder="company, email" className="mt-1 h-9 w-full rounded border border-line bg-surface px-2 text-sm text-ink" />
              </label>
              <label className="text-[11px] font-semibold text-ink-muted">Allowed next stages
                <select multiple value={stage.allowed_next_stages || []}
                  onChange={(event) => setStageDraft((current) => current.map((item, i) => i === index
                    ? { ...item, allowed_next_stages: Array.from(event.target.selectedOptions, (option) => option.value) } : item))}
                  className="mt-1 w-full rounded border border-line bg-surface px-2 py-1 text-sm text-ink">
                  {[...new Set([...stageDraft.map((s) => s.name).filter(Boolean), ...(stage.allowed_next_stages || [])])]
                    .map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
              </label>
              <div className="flex self-end gap-1">
                <button type="button" disabled={index === 0} onClick={() => setStageDraft((current) => { const next = [...current]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; return next; })} className="rounded border border-line p-2 text-ink-secondary disabled:opacity-40" title="Move stage up"><ArrowUp size={14} /></button>
                <button type="button" disabled={index === stageDraft.length - 1} onClick={() => setStageDraft((current) => { const next = [...current]; [next[index], next[index + 1]] = [next[index + 1], next[index]]; return next; })} className="rounded border border-line p-2 text-ink-secondary disabled:opacity-40" title="Move stage down"><ArrowDown size={14} /></button>
                <button type="button" onClick={() => setStageDraft((current) => current.filter((_, i) => i !== index))} className="rounded border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600">Remove</button>
              </div>
            </div>
          ))}
        </div>

        {activePipelineId && (
          <div className="border-t border-slate-100 pt-5 space-y-3">
            <div>
              <h3 className="font-semibold text-ink">Stage automation</h3>
              <p className="text-xs text-ink-muted">Create an assigned activity when a lead enters a selected stage.</p>
            </div>
            <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-8">
              <input value={ruleDraft.name} onChange={(event) => setRuleDraft((current) => ({ ...current, name: event.target.value }))} placeholder="Rule name" className="h-10 rounded border border-line px-3 text-sm" />
              <select value={ruleDraft.from_stage} onChange={(event) => setRuleDraft((current) => ({ ...current, from_stage: event.target.value }))} className="h-10 rounded border border-line px-3 text-sm"><option value="">From any stage</option>{stageDraft.map((stage) => <option key={stage.name} value={stage.name}>{stage.name}</option>)}</select>
              <select value={ruleDraft.to_stage} onChange={(event) => setRuleDraft((current) => ({ ...current, to_stage: event.target.value }))} className="h-10 rounded border border-line px-3 text-sm"><option value="">When entering…</option>{stageDraft.map((stage) => <option key={stage.name} value={stage.name}>{stage.name}</option>)}</select>
              <select value={ruleDraft.activity_type} onChange={(event) => setRuleDraft((current) => ({ ...current, activity_type: event.target.value }))} className="h-10 rounded border border-line px-3 text-sm"><option value="">Activity type</option>{(picklists.activityTypes || []).filter((item) => item.is_active !== false).map((item) => <option key={item.id} value={item.value}>{item.value}</option>)}</select>
              <input value={ruleDraft.notes} onChange={(event) => setRuleDraft((current) => ({ ...current, notes: event.target.value }))} placeholder="Activity notes" className="h-10 rounded border border-line px-3 text-sm" />
              <input value={ruleDraft.assigned_to || ''} onChange={(event) => setRuleDraft((current) => ({ ...current, assigned_to: event.target.value }))} placeholder="Assign to" className="h-10 rounded border border-line px-3 text-sm" />
              <input type="number" min="0" value={ruleDraft.due_in_days} onChange={(event) => setRuleDraft((current) => ({ ...current, due_in_days: Number(event.target.value) || 0 }))} placeholder="Due in days" className="h-10 rounded border border-line px-3 text-sm" />
              <button type="button" onClick={saveRule} className="h-10 rounded bg-solid px-3 text-sm font-semibold text-white">Add rule</button>
            </div>
            <div className="space-y-2">
              {rules.map((rule) => (
                <div key={rule.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-line px-3 py-2 text-xs">
                  <span className="font-semibold text-ink">{rule.name}: {rule.from_stage || 'any stage'} → {rule.to_stage} · {rule.action_config?.activity_type || 'Task'}</span>
                  <button type="button" onClick={() => deleteRule(rule)} className="text-rose-600">Delete</button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {PICKLISTS.map((list) => {
          const Icon = list.icon;
          const form = forms[list.field] || emptyForm;
          const editingId = editing[list.field];
          const values = picklists[list.key] || [];

          return (
            <section key={list.field} className="bg-surface border border-line rounded-card shadow-raised overflow-hidden">
              <div className="px-6 py-5 border-b border-slate-100 flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Icon size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-ink">{list.title}</h3>
                  <p className="text-sm text-ink-muted">{list.description}</p>
                </div>
              </div>

              <div className="p-6 space-y-4">
                <div className="flex gap-2">
                  <input
                    value={form.value}
                    onChange={(event) => setFormValue(list.field, event.target.value)}
                    placeholder={editingId ? 'Update value' : 'Add new value'}
                    className="flex-1 px-4 py-2.5 border border-line rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                  />
                  <button
                    onClick={() => saveValue(list.field)}
                    className="px-4 py-2.5 bg-brand text-on-brand rounded-control text-sm font-semibold hover:bg-brand-hover transition-colors flex items-center gap-2"
                  >
                    {editingId ? <Save size={16} /> : <Plus size={16} />}
                    {editingId ? 'Save' : 'Add'}
                  </button>
                  {editingId && (
                    <button
                      onClick={() => resetForm(list.field)}
                      className="px-3 py-2.5 border border-line text-ink-muted rounded-lg hover:bg-sunken"
                      title="Cancel edit"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs text-ink-secondary">
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={form.is_active !== false} onChange={(event) => setFormProperty(list.field, 'is_active', event.target.checked)} />
                    Active in record forms
                  </label>
                  <label className="flex items-center gap-2">
                    Display order
                    <input type="number" value={form.sequence || 0} onChange={(event) => setFormProperty(list.field, 'sequence', Number(event.target.value) || 0)} className="w-20 rounded border border-line px-2 py-1" />
                  </label>
                </div>

                <div className="space-y-2">
                  {loading ? (
                    <p className="text-sm text-ink-muted py-4">Loading values...</p>
                  ) : values.length === 0 ? (
                    <p className="text-sm text-ink-muted py-4 border border-dashed border-line rounded-lg text-center">
                      No values configured yet.
                    </p>
                  ) : (
                    values.map((item) => (
                      <div key={item.id} className="flex items-center justify-between gap-3 px-4 py-3 border border-slate-100 rounded-lg bg-sunken">
                        <div>
                          <p className="text-sm font-semibold text-ink">{item.value}</p>
                          {!item.is_active && <p className="text-xs text-ink-muted">Inactive</p>}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => startEdit(list.field, item)}
                            className="p-2 text-ink-muted hover:text-indigo-600 hover:bg-surface rounded-md"
                            title="Edit"
                          >
                            <Edit2 size={16} />
                          </button>
                          <button
                            onClick={() => deleteValue(list.field, item)}
                            className="p-2 text-ink-muted hover:text-red-600 hover:bg-surface rounded-md"
                            title="Delete"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
