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
];

const emptyForm = {
  value: '',
  description: '',
  sequence: 0,
  is_active: true,
};

export default function CRMPicklistsManagerPage() {
  const [picklists, setPicklists] = useState({ campaignOwners: [], campaignTypes: [] });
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

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">CRM Fields</h2>
        <p className="text-sm text-slate-500 mt-1">Manage campaign dropdown values used by CRM users.</p>
      </div>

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
