import { useEffect, useState } from 'react';
import { Check, Edit2, Plus, Save, Trash2, User, X } from 'lucide-react';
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
    field: 'lead-stage',
    key: 'leadStages',
    title: 'Lead Stages',
    description: 'Stages available in the lead pipeline.',
    icon: Check,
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

  const loadPicklists = async () => {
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
  };

  useEffect(() => {
    loadPicklists();
  }, []);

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
      await loadPicklists();
      showMessage(`${template.name} values added. You can edit them below.`, { type: 'success' });
    } catch (error) {
      showError(error, 'Could not apply starter configuration');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">CRM Fields</h2>
        <p className="text-sm text-slate-500 mt-1">Manage workspace dropdown values used across CRM records.</p>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="font-semibold text-slate-900">Starter configurations</h3>
        <p className="mt-1 text-sm text-slate-500">Add a set of suggested options. Existing values stay in place, and each option remains editable below.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {STARTER_TEMPLATES.map((template) => (
            <article key={template.id} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <h4 className="text-sm font-semibold text-slate-800">{template.name}</h4>
              <p className="mt-1 min-h-10 text-xs leading-relaxed text-slate-500">{template.description}</p>
              <button type="button" onClick={() => applyTemplate(template)} disabled={loading} className="mt-3 rounded-md bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">Add suggested values</button>
            </article>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {PICKLISTS.map((list) => {
          const Icon = list.icon;
          const form = forms[list.field] || emptyForm;
          const editingId = editing[list.field];
          const values = picklists[list.key] || [];

          return (
            <section key={list.field} className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
              <div className="px-6 py-5 border-b border-slate-100 flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Icon size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">{list.title}</h3>
                  <p className="text-sm text-slate-500">{list.description}</p>
                </div>
              </div>

              <div className="p-6 space-y-4">
                <div className="flex gap-2">
                  <input
                    value={form.value}
                    onChange={(event) => setFormValue(list.field, event.target.value)}
                    placeholder={editingId ? 'Update value' : 'Add new value'}
                    className="flex-1 px-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                  />
                  <button
                    onClick={() => saveValue(list.field)}
                    className="px-4 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-semibold hover:bg-indigo-700 transition-colors flex items-center gap-2"
                  >
                    {editingId ? <Save size={16} /> : <Plus size={16} />}
                    {editingId ? 'Save' : 'Add'}
                  </button>
                  {editingId && (
                    <button
                      onClick={() => resetForm(list.field)}
                      className="px-3 py-2.5 border border-slate-200 text-slate-500 rounded-lg hover:bg-slate-50"
                      title="Cancel edit"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={form.is_active !== false} onChange={(event) => setFormProperty(list.field, 'is_active', event.target.checked)} />
                    Active in record forms
                  </label>
                  <label className="flex items-center gap-2">
                    Display order
                    <input type="number" value={form.sequence || 0} onChange={(event) => setFormProperty(list.field, 'sequence', Number(event.target.value) || 0)} className="w-20 rounded border border-slate-200 px-2 py-1" />
                  </label>
                </div>

                <div className="space-y-2">
                  {loading ? (
                    <p className="text-sm text-slate-500 py-4">Loading values...</p>
                  ) : values.length === 0 ? (
                    <p className="text-sm text-slate-500 py-4 border border-dashed border-slate-200 rounded-lg text-center">
                      No values configured yet.
                    </p>
                  ) : (
                    values.map((item) => (
                      <div key={item.id} className="flex items-center justify-between gap-3 px-4 py-3 border border-slate-100 rounded-lg bg-slate-50">
                        <div>
                          <p className="text-sm font-semibold text-slate-800">{item.value}</p>
                          {!item.is_active && <p className="text-xs text-slate-400">Inactive</p>}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => startEdit(list.field, item)}
                            className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-white rounded-md"
                            title="Edit"
                          >
                            <Edit2 size={16} />
                          </button>
                          <button
                            onClick={() => deleteValue(list.field, item)}
                            className="p-2 text-slate-400 hover:text-red-600 hover:bg-white rounded-md"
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
