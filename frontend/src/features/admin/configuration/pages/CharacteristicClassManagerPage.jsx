import { ManagedForm } from "@/shared/ui/forms/FormPatterns.jsx";
import React, { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, X, Check, AlertCircle, ChevronDown } from 'lucide-react';
import api from '@/shared/api/httpClient.js';
import { confirmAction } from '@/shared/lib/errors.js';

const CharacteristicClassManager = () => {
  const [classes, setClasses] = useState([]);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [usage, setUsage] = useState({});
  const [characteristics, setCharacteristics] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [expandedClass, setExpandedClass] = useState(null);
  const [addingCharToClass, setAddingCharToClass] = useState(null);
  const [addCharFormByClass, setAddCharFormByClass] = useState({});
  const [showRuleFormForClass, setShowRuleFormForClass] = useState(null);
  const [dependencyRulesByClass, setDependencyRulesByClass] = useState({});
  const [dependencyRuleForms, setDependencyRuleForms] = useState({});
  const [editingDependencyRuleByClass, setEditingDependencyRuleByClass] = useState({});

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    description: '',
    is_active: true,
    sequence: 0
  });

  // Fetch both classes and characteristics
  const fetchData = async () => {
    setLoading(true);
    setError('');
    try {
      const [classesRes, charsRes] = await Promise.all([
        api.get('/config/characteristic-classes'),
        api.get('/config/characteristics')
      ]);
      setClasses(classesRes.data);
      setCharacteristics(charsRes.data);
    } catch (err) {
      setError('Failed to load data: ' + (err.response?.data?.detail || err.message));
      console.error('Fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const defaultDependencyRule = {
    name: '',
    description: '',
    sequence: 0,
    is_active: true,
    conditions: [
      { source_characteristic_id: '', operator: 'EQUALS', values: [], sequence: 0 }
    ],
    actions: [
      { action_type: 'SHOW', target_characteristic_id: '', target_values: [], message: '', sequence: 0 }
    ]
  };

  useEffect(() => {
    api.get('/configuration-packages/catalog').then(({ data }) => {
      setUsage(Object.fromEntries(data.filter((e) => e.section === 'classes').map((e) => [e.id, e.usage])));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    fetchData();
  }, []);

  // Handle form input change
  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  // Create or update class
  const handleSaveClass = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!formData.name.trim() || !formData.code.trim()) {
      setError('Name and Code are required');
      return;
    }

    try {
      if (editingId) {
        await api.put(`/config/characteristic-classes/${editingId}`, formData);
        setSuccess('Class updated successfully');
      } else {
        await api.post('/config/characteristic-classes', formData);
        setSuccess('Class created successfully');
      }

      setShowForm(false);
      setEditingId(null);
      setFormData({
        name: '',
        code: '',
        description: '',
        is_active: true,
        sequence: 0
      });
      
      // Refresh after a short delay to ensure data is saved
      setTimeout(() => fetchData(), 300);
    } catch (err) {
      setError('Save failed: ' + (err.response?.data?.detail || err.message));
      console.error('Save error:', err);
    }
  };

  // Delete class
  const handleDelete = async (id) => {
    if (!(await confirmAction('Delete this class? This cannot be undone.'))) return;

    try {
      await api.delete(`/config/characteristic-classes/${id}`);
      setSuccess('Class deleted successfully');
      setExpandedClass(null);
      fetchData();
    } catch (err) {
      setError('Delete failed: ' + (err.response?.data?.detail || err.message));
    }
  };

  // Add characteristic to class
  const getAddCharForm = (classId) => addCharFormByClass[classId] || {
    characteristicId: '',
    is_required: false,
    sequence: 0,
  };

  const setAddCharFormField = (classId, field, value) => {
    setAddCharFormByClass(prev => ({
      ...prev,
      [classId]: {
        ...getAddCharForm(classId),
        [field]: value
      }
    }));
  };

  const openAddCharacteristicPanel = (classId) => {
    setAddingCharToClass(classId);
    if (!addCharFormByClass[classId]) {
      setAddCharFormByClass(prev => ({
        ...prev,
        [classId]: {
          characteristicId: '',
          is_required: false,
          sequence: 0,
        }
      }));
    }
  };

  const closeAddCharacteristicPanel = () => {
    setAddingCharToClass(null);
  };

  const handleAddCharToClass = async (classId, charId, options = {}) => {
    setError('');
    setSuccess('');

    try {
      await api.post(
        `/config/characteristic-classes/${classId}/characteristics/${charId}`,
        null,
        {
          params: {
            is_required: Boolean(options.is_required),
            sequence: Number(options.sequence) || 0,
          }
        }
      );
      setSuccess('Characteristic added successfully');
      setAddCharFormByClass(prev => ({
        ...prev,
        [classId]: {
          characteristicId: '',
          is_required: false,
          sequence: 0,
        }
      }));
      closeAddCharacteristicPanel();
      fetchData();
    } catch (err) {
      setError('Failed to add: ' + (err.response?.data?.detail || err.message));
      console.error('Add char error:', err);
    }
  };

  const handleUpdateClassCharacteristicSettings = async (classId, charId, updates = {}) => {
    setError('');
    setSuccess('');

    try {
      await api.put(
        `/config/characteristic-classes/${classId}/characteristics/${charId}`,
        updates
      );
      setSuccess('Characteristic setting updated');
      fetchData();
    } catch (err) {
      setError('Failed to update characteristic setting: ' + (err.response?.data?.detail || err.message));
      console.error('Update class characteristic error:', err);
    }
  };

  // Remove characteristic from class
  const handleRemoveCharFromClass = async (classId, charId) => {
    if (!(await confirmAction('Remove this characteristic from the class?'))) return;

    setError('');
    setSuccess('');

    try {
      await api.delete(
        `/config/characteristic-classes/${classId}/characteristics/${charId}`
      );
      setSuccess('Characteristic removed successfully');
      fetchData();
    } catch (err) {
      setError('Failed to remove: ' + (err.response?.data?.detail || err.message));
    }
  };

  // Edit class
  const handleEdit = (classItem) => {
    setFormData(classItem);
    setEditingId(classItem.id);
    setShowForm(true);
  };

  // Cancel form
  const handleCancel = () => {
    setShowForm(false);
    setEditingId(null);
    setFormData({
      name: '',
      code: '',
      description: '',
      is_active: true,
      sequence: 0
    });
    setError('');
  };

  // Get available characteristics for a class (not already in it)
  const getAvailableCharacteristics = (classId) => {
    const classItem = classes.find(c => c.id === classId);
    const inClassIds = classItem?.class_items?.map(item => item.characteristic_id) || [];
    return characteristics.filter(c => !inClassIds.includes(c.id) && c.is_active);
  };

  const getClassCharacteristics = (classItem) => {
    const ids = (classItem?.class_items || []).map(item => item.characteristic_id);
    return characteristics.filter(c => ids.includes(c.id));
  };

  const fetchDependencyRules = async (classId) => {
    try {
      const res = await api.get(`/config/characteristic-classes/${classId}/v2-dependency-rules`);
      setDependencyRulesByClass(prev => ({ ...prev, [classId]: res.data || [] }));
    } catch (err) {
      setError('Failed to load dependency rules: ' + (err.response?.data?.detail || err.message));
    }
  };

  const handleExpandClass = (classId) => {
    const next = expandedClass === classId ? null : classId;
    setExpandedClass(next);
    if (next) fetchDependencyRules(next);
  };

  const getRuleForm = (classId) => dependencyRuleForms[classId] || defaultDependencyRule;
  const getEditingDependencyRuleId = (classId) => editingDependencyRuleByClass[classId] || null;

  const setRuleFormField = (classId, field, value) => {
    setDependencyRuleForms(prev => ({
      ...prev,
      [classId]: {
        ...getRuleForm(classId),
        [field]: value
      }
    }));
  };

  const handleEditDependencyRule = (classId, rule) => {
    setDependencyRuleForms(prev => ({
      ...prev,
      [classId]: {
        ...defaultDependencyRule,
        name: rule.name || '',
        description: rule.description || '',
        is_active: rule.is_active ?? true,
        sequence: rule.sequence ?? 0,
        conditions: rule.conditions?.length ? rule.conditions.map(c => ({
          ...c, source_characteristic_id: String(c.source_characteristic_id)
        })) : [{ source_characteristic_id: '', operator: 'EQUALS', values: [], sequence: 0 }],
        actions: rule.actions?.length ? rule.actions.map(a => ({
          ...a, target_characteristic_id: String(a.target_characteristic_id), target_values: a.target_values || []
        })) : [{ action_type: 'SHOW', target_characteristic_id: '', target_values: [], message: '', sequence: 0 }]
      }
    }));
    setEditingDependencyRuleByClass(prev => ({ ...prev, [classId]: rule.id }));
    setShowRuleFormForClass(classId);
  };

  const resetDependencyRuleForm = (classId) => {
    setDependencyRuleForms(prev => ({ ...prev, [classId]: { ...defaultDependencyRule } }));
    setEditingDependencyRuleByClass(prev => ({ ...prev, [classId]: null }));
  };

  const handleSaveDependencyRule = async (classItem) => {
    const classId = classItem.id;
    const editingRuleId = getEditingDependencyRuleId(classId);
    const form = getRuleForm(classId);
    setError('');
    setSuccess('');

    if (!form.name.trim()) {
      setError('Rule name is required');
      return;
    }
    if (!form.conditions?.[0]?.source_characteristic_id || !form.actions?.[0]?.target_characteristic_id) {
      setError('At least one source and one target characteristic are required');
      return;
    }

    const payload = {
      name: form.name,
      description: form.description,
      sequence: Number(form.sequence) || 0,
      is_active: form.is_active,
      conditions: form.conditions.map((c, i) => ({
        source_characteristic_id: Number(c.source_characteristic_id),
        operator: c.operator,
        values: c.values || [],
        sequence: Number(c.sequence) || i
      })).filter(c => c.source_characteristic_id),
      actions: form.actions.map((a, i) => ({
        action_type: a.action_type,
        target_characteristic_id: Number(a.target_characteristic_id),
        target_values: a.target_values || [],
        message: a.message || '',
        sequence: Number(a.sequence) || i
      })).filter(a => a.target_characteristic_id)
    };

    try {
      if (editingRuleId) {
        await api.put(`/config/characteristic-classes/${classId}/v2-dependency-rules/${editingRuleId}`, payload);
        setSuccess('Dependency rule updated successfully');
      } else {
        await api.post(`/config/characteristic-classes/${classId}/v2-dependency-rules`, payload);
        setSuccess('Dependency rule added successfully');
      }
      resetDependencyRuleForm(classId);
      setShowRuleFormForClass(null);
      await fetchDependencyRules(classId);
      await fetchData();
    } catch (err) {
      setError(`Failed to ${editingRuleId ? 'update' : 'add'} dependency rule: ` + (err.response?.data?.detail || err.message));
    }
  };

  const handleDeleteDependencyRule = async (classId, ruleId) => {
    if (!(await confirmAction('Delete this dependency rule?'))) return;
    try {
      await api.delete(`/config/characteristic-classes/${classId}/v2-dependency-rules/${ruleId}`);
      setSuccess('Dependency rule deleted successfully');
      await fetchDependencyRules(classId);
      await fetchData();
    } catch (err) {
      setError('Failed to delete dependency rule: ' + (err.response?.data?.detail || err.message));
    }
  };

  return (
    <div
      className="min-w-0"
    >
      <div className="max-w-7xl mx-auto pb-12">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-4xl font-bold text-ink">Characteristic Classes</h1>
            <p className="text-ink-secondary mt-2">Group characteristics together for product configurations</p>
          </div>
          <button
            onClick={() => {
              setShowForm(!showForm);
              if (showForm) handleCancel();
            }}
            className="flex items-center gap-2 px-6 py-3 bg-brand hover:bg-brand-hover text-on-brand shadow-primary rounded-lg transition-all shadow-lg hover:shadow-md font-semibold"
          >
            <Plus size={20} />
            New Class
          </button>
        </div>

        {/* Alert Messages */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-300 rounded-lg flex items-start gap-3 animate-in">
            <AlertCircle className="text-red-600 flex-shrink-0 mt-0.5" size={20} />
            <div>
              <p className="text-red-700 font-semibold">Error</p>
              <p className="text-red-600 text-sm">{error}</p>
            </div>
          </div>
        )}

        {success && (
          <div className="mb-6 p-4 bg-green-50 border border-green-300 rounded-lg flex items-start gap-3 animate-in">
            <Check className="text-green-600 flex-shrink-0 mt-0.5" size={20} />
            <p className="text-green-700 font-semibold">{success}</p>
          </div>
        )}

        {/* Form */}
        {showForm && (
          <div className="ui-panel ui-panel-padding mb-8 border-l-4 border-green-600">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-ink">
                {editingId ? 'Edit Characteristic Class' : 'Create New Characteristic Class'}
              </h2>
              <button
                onClick={handleCancel}
                className="text-ink-muted hover:text-ink-secondary"
              >
                <X size={24} />
              </button>
            </div>

            <ManagedForm onSubmit={handleSaveClass} className="space-y-4">
              {/* Basic Info Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-ink-secondary mb-2">
                    Class Name *
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    placeholder="e.g., Appearance Class"
                    className="w-full px-4 py-2 border border-control rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-ink-secondary mb-2">
                    Code *
                  </label>
                  <input
                    type="text"
                    name="code"
                    value={formData.code}
                    onChange={handleInputChange}
                    placeholder="e.g., APPEARANCE"
                    className="w-full px-4 py-2 border border-control rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-ink-secondary mb-2">
                    Sequence
                  </label>
                  <input
                    type="number"
                    name="sequence"
                    value={formData.sequence}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-control rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-semibold text-ink-secondary mb-2">
                  Description
                </label>
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  placeholder="Optional description for this class"
                  rows="3"
                  className="w-full px-4 py-2 border border-control rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition"
                />
              </div>

              {/* Active Status */}
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    name="is_active"
                    checked={formData.is_active}
                    onChange={handleInputChange}
                    className="w-4 h-4 rounded border-control text-green-600 focus:ring-green-500"
                  />
                  <span className="text-sm font-medium text-ink-secondary">Active</span>
                </label>
              </div>

              {/* Form Actions */}
              <div className="flex gap-3 pt-6 border-t border-line">
                <button
                  type="submit"
                  className="px-6 py-2 bg-brand hover:bg-brand-hover text-on-brand shadow-primary rounded-lg transition-all font-semibold shadow-md hover:shadow-lg"
                >
                  {editingId ? 'Update Class' : 'Create Class'}
                </button>
                <button
                  type="button"
                  onClick={handleCancel}
                  className="px-6 py-2 bg-slate-300 hover:bg-slate-400 text-ink rounded-lg transition-colors font-semibold"
                >
                  Cancel
                </button>
              </div>
            </ManagedForm>
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="flex justify-center items-center py-20">
            <div className="text-center">
              <div className="animate-spin w-12 h-12 border-4 border-green-500 border-t-transparent rounded-full mx-auto mb-4"></div>
              <p className="text-ink-secondary">Loading classes...</p>
            </div>
          </div>
        )}

        <div className="mb-4 flex flex-wrap gap-2">
          <input aria-label="Search classes" className="ui-input flex-1" placeholder="Search name or code"
            value={query} onChange={(e) => setQuery(e.target.value)} />
          <select aria-label="Class status" className="ui-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All statuses</option><option value="active">Active</option><option value="archived">Archived</option>
          </select>
        </div>
        {/* Classes List */}
        {!loading && (
          <div className="space-y-4">
            {classes.length === 0 ? (
              <div className="bg-surface rounded-card p-12 text-center shadow-raised border border-line">
                <div className="text-ink-muted mb-3 flex justify-center">
                  <ChevronDown size={32} />
                </div>
                <p className="text-ink-secondary font-medium">No classes defined yet</p>
                <p className="text-ink-muted text-sm mt-1">Click "New Class" to create your first characteristic class</p>
              </div>
            ) : (
              classes.filter((c) => (c.name + ' ' + c.code).toLowerCase().includes(query.toLowerCase()) &&
                (statusFilter === 'all' || c.is_active === (statusFilter === 'active'))).map(classItem => (
                <div
                  key={classItem.id}
                  className="bg-surface rounded-card shadow-raised border border-line hover:shadow-lg transition-shadow overflow-hidden"
                >
                  {/* Class Header (Clickable) */}
                  <div className="flex items-start gap-3 p-4">
                    <button
                      type="button"
                      aria-expanded={expandedClass === classItem.id}
                      onClick={() => handleExpandClass(classItem.id)}
                    className="min-w-0 flex-1 rounded-control p-2 text-left transition-colors hover:bg-sunken"
                  >
                    <div className="flex-1 text-left">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-xl font-bold text-ink">{classItem.name}</h3>
                        <span className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-xs font-bold uppercase tracking-wide">
                          {classItem.code}
                        </span>
                        {!classItem.is_active && (
                          <span className="px-3 py-1 bg-slate-100 text-ink-secondary rounded-full text-xs font-semibold">
                            Inactive
                          </span>
                        )}
                      </div>
                      {classItem.description && (
                        <p className="text-ink-secondary text-sm">{classItem.description}</p>
                      )}
                      <p className="text-ink-muted text-xs mt-2">
                        {classItem.class_items?.length || 0} characteristic{classItem.class_items?.length !== 1 ? 's' : ''}
                        {usage[classItem.id] && ` · Used by ${usage[classItem.id]}`}
                      </p>
                    </div>

                    </button>
                    <div className="flex gap-2 flex-shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEdit(classItem);
                        }}
                        className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                        title="Edit class"
                      >
                        <Edit2 size={18} />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(classItem.id);
                        }}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Delete class"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>

                  {/* Expanded Content */}
                  {expandedClass === classItem.id && (
                    <div className="border-t border-line bg-sunken p-6">
                      {/* Current Characteristics */}
                      <div className="mb-6">
                        <h4 className="font-bold text-ink mb-4 text-lg">Current Characteristics</h4>
                        {classItem.class_items && classItem.class_items.length > 0 ? (
                          <div className="space-y-2">
                            {classItem.class_items.map(item => {
                              const char = characteristics.find(c => c.id === item.characteristic_id);
                              return (
                                <div
                                  key={item.id}
                                  className="flex justify-between items-center p-3 bg-surface rounded-card border border-line hover:border-control transition"
                                >
                                  <div className="flex-1">
                                    <div className="font-semibold text-ink">{char?.name}</div>
                                    <div className="flex gap-2 mt-1">
                                      <span className="text-xs bg-slate-200 text-ink-secondary px-2 py-1 rounded font-mono">
                                        {char?.code}
                                      </span>
                                      <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">
                                        {char?.data_type}
                                      </span>
                                      <span className={`text-xs px-2 py-1 rounded font-semibold ${item.is_required ? 'bg-orange-100 text-orange-700' : 'bg-emerald-100 text-emerald-700'}`}>
                                        {item.is_required ? 'Required' : 'Optional'}
                                      </span>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <button
                                      onClick={() =>
                                        handleUpdateClassCharacteristicSettings(classItem.id, item.characteristic_id, { is_required: !item.is_required })
                                      }
                                      className={`px-3 py-1.5 text-xs rounded-lg font-semibold transition-colors ${
                                        item.is_required
                                          ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'
                                          : 'bg-orange-100 text-orange-700 hover:bg-orange-200'
                                      }`}
                                      title={item.is_required ? 'Mark as optional' : 'Mark as required'}
                                    >
                                      {item.is_required ? 'Make Optional' : 'Make Required'}
                                    </button>
                                    <button
                                      onClick={() => handleRemoveCharFromClass(classItem.id, item.characteristic_id)}
                                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors flex-shrink-0"
                                      title="Remove from class"
                                    >
                                      <Trash2 size={16} />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="ui-panel ui-panel-padding border-dashed border-control text-center">
                            <p className="text-ink-muted text-sm">No characteristics in this class yet</p>
                          </div>
                        )}
                      </div>

                      {/* Add Characteristic */}
                      {getAvailableCharacteristics(classItem.id).length > 0 && (
                        <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                          {addingCharToClass === classItem.id ? (
                            <div className="space-y-3">
                              <label className="block text-sm font-semibold text-ink">
                                Select a characteristic to add
                              </label>
                              <select
                                autoFocus
                                value={getAddCharForm(classItem.id).characteristicId}
                                onChange={(e) => setAddCharFormField(classItem.id, 'characteristicId', e.target.value)}
                                className="w-full px-4 py-2 border border-control rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                              >
                                <option value="">-- Select Characteristic --</option>
                                {getAvailableCharacteristics(classItem.id).map(char => (
                                  <option key={char.id} value={char.id}>
                                    {char.name} ({char.code})
                                  </option>
                                ))}
                              </select>
                              <label className="flex items-center gap-2 text-sm text-ink-secondary">
                                <input
                                  type="checkbox"
                                  checked={Boolean(getAddCharForm(classItem.id).is_required)}
                                  onChange={(e) => setAddCharFormField(classItem.id, 'is_required', e.target.checked)}
                                  className="w-4 h-4 rounded border-control text-blue-600 focus:ring-blue-500"
                                />
                                Required in this class
                              </label>
                              <p className="text-xs text-ink-muted">
                                Optional by default: leave this unchecked to make the characteristic optional.
                              </p>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                <button
                                  onClick={() => {
                                    const selectedId = Number(getAddCharForm(classItem.id).characteristicId);
                                    if (!selectedId) return;
                                    handleAddCharToClass(classItem.id, selectedId, {
                                      is_required: Boolean(getAddCharForm(classItem.id).is_required),
                                      sequence: Number(getAddCharForm(classItem.id).sequence) || 0,
                                    });
                                  }}
                                  disabled={!getAddCharForm(classItem.id).characteristicId}
                                  className="w-full px-3 py-2 bg-brand hover:bg-brand-hover disabled:bg-sunken text-on-brand rounded-lg transition-colors text-sm font-semibold"
                                >
                                  Add to Class
                                </button>
                                <input
                                  type="number"
                                  value={getAddCharForm(classItem.id).sequence}
                                  onChange={(e) => setAddCharFormField(classItem.id, 'sequence', Number(e.target.value) || 0)}
                                  className="w-full h-10 px-3 border border-control rounded-control bg-surface text-body text-ink"
                                  placeholder="Sequence (optional)"
                                />
                              </div>
                              <button
                                onClick={closeAddCharacteristicPanel}
                                className="w-full px-3 py-2 bg-slate-300 hover:bg-slate-400 text-ink rounded-lg transition-colors text-sm font-medium"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => openAddCharacteristicPanel(classItem.id)}
                              className="w-full h-10 px-4 bg-brand hover:bg-brand-hover text-on-brand rounded-control transition-colors font-semibold flex items-center justify-center gap-2"
                            >
                              <Plus size={16} />
                              Add Characteristic
                            </button>
                          )}
                        </div>
                      )}

                      {/* Dependency Rules */}
                      <div className="mt-6">
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="font-bold text-ink text-lg">Dependency Rules</h4>
                          <button
                            onClick={() => {
                              const isOpen = showRuleFormForClass === classItem.id;
                              setShowRuleFormForClass(isOpen ? null : classItem.id);
                              if (isOpen) {
                                resetDependencyRuleForm(classItem.id);
                              }
                              if (!dependencyRuleForms[classItem.id]) {
                                setDependencyRuleForms(prev => ({ ...prev, [classItem.id]: { ...defaultDependencyRule } }));
                              }
                            }}
                            className="px-3 py-1.5 bg-brand hover:bg-brand-hover text-on-brand rounded-lg text-sm font-semibold flex items-center gap-1.5"
                          >
                            <Plus size={14} /> Add Rule
                          </button>
                        </div>

                        {(dependencyRulesByClass[classItem.id] || []).length > 0 ? (
                          <div className="space-y-2 mb-4">
                            {(dependencyRulesByClass[classItem.id] || []).map(rule => (
                              <div key={rule.id} className="bg-surface border border-line rounded-card p-3 flex justify-between items-start gap-3">
                                <div className="flex-1">
                                  <div className="flex items-center gap-2 mb-1">
                                    <span className="font-semibold text-ink">{rule.name}</span>
                                    <span className="text-[11px] px-2 py-0.5 rounded bg-indigo-100 text-indigo-700">
                                      {rule.actions?.[0]?.action_type || 'RULE'}
                                    </span>
                                  </div>
                                  {rule.description && <p className="text-xs text-ink-secondary mb-1">{rule.description}</p>}
                                  <p className="text-xs text-ink-secondary">
                                    If <span className="font-semibold">{rule.conditions?.[0]?.source_characteristic_code}</span>
                                    {rule.conditions?.[0]?.values?.length ? ` ${rule.conditions[0].operator.toLowerCase()} [${rule.conditions[0].values.join(', ')}]` : ` is provided`}
                                    , then <span className="font-semibold">{rule.actions?.[0]?.target_characteristic_code}</span>
                                    {rule.actions?.[0]?.action_type === 'RESTRICT_VALUES'
                                      ? ` allowed: ${rule.actions[0].target_values?.join(', ') || '—'}`
                                      : ` Action: ${rule.actions?.[0]?.action_type}`}
                                  </p>
                                  {rule.actions?.[0]?.message && <p className="text-[11px] text-amber-700 mt-1">Message: {rule.actions[0].message}</p>}
                                </div>
                                <div className="flex items-center gap-1">
                                  <button
                                    onClick={() => handleEditDependencyRule(classItem.id, rule)}
                                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                    title="Edit rule"
                                  >
                                    <Edit2 size={15} />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteDependencyRule(classItem.id, rule.id)}
                                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                    title="Delete rule"
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="ui-panel ui-panel-padding mb-4 border-dashed border-control text-center">
                            <p className="text-ink-muted text-sm">No dependency rules defined for this class</p>
                          </div>
                        )}

                        {showRuleFormForClass === classItem.id && (
                          <div className="p-4 bg-indigo-50 border border-indigo-200 rounded-lg space-y-3">
                            <div className="grid grid-cols-1 gap-3">
                              <div>
                                <label className="block text-xs font-semibold text-ink-secondary mb-1">Rule Name *</label>
                                <input
                                  type="text"
                                  value={getRuleForm(classItem.id).name}
                                  onChange={(e) => setRuleFormField(classItem.id, 'name', e.target.value)}
                                  className="w-full h-10 px-3 border border-control rounded-control bg-surface text-body text-ink"
                                  placeholder="e.g., Hide print options if no printing"
                                />
                              </div>
                            </div>

                            <div className="border-t border-indigo-100 pt-3 mt-3">
                              <h5 className="font-semibold text-sm text-indigo-900 mb-2">Condition</h5>
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                <div>
                                  <label className="block text-xs font-semibold text-ink-secondary mb-1">Source Characteristic *</label>
                                  <select
                                    value={getRuleForm(classItem.id).conditions[0]?.source_characteristic_id || ''}
                                    onChange={(e) => {
                                      const newForm = { ...getRuleForm(classItem.id) };
                                      newForm.conditions[0].source_characteristic_id = e.target.value;
                                      newForm.conditions[0].values = [];
                                      setRuleFormField(classItem.id, 'conditions', newForm.conditions);
                                    }}
                                    className="w-full h-10 px-3 border border-control rounded-control bg-surface text-body text-ink"
                                  >
                                    <option value="">-- Select Source --</option>
                                    {getClassCharacteristics(classItem).map(char => (
                                      <option key={char.id} value={char.id}>{char.name} ({char.code})</option>
                                    ))}
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-xs font-semibold text-ink-secondary mb-1">Operator</label>
                                  <select
                                    value={getRuleForm(classItem.id).conditions[0]?.operator || 'EQUALS'}
                                    onChange={(e) => {
                                      const newForm = { ...getRuleForm(classItem.id) };
                                      newForm.conditions[0].operator = e.target.value;
                                      setRuleFormField(classItem.id, 'conditions', newForm.conditions);
                                    }}
                                    className="w-full h-10 px-3 border border-control rounded-control bg-surface text-body text-ink"
                                  >
                                    <option value="EQUALS">Equals</option>
                                    <option value="NOT_EQUALS">Not Equals</option>
                                    <option value="IN">In</option>
                                    <option value="NOT_IN">Not In</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-xs font-semibold text-ink-secondary mb-1">Values</label>
                                  <select
                                    multiple
                                    value={getRuleForm(classItem.id).conditions[0]?.values || []}
                                    onChange={(e) => {
                                      const values = Array.from(e.target.selectedOptions).map(opt => opt.value);
                                      const newForm = { ...getRuleForm(classItem.id) };
                                      newForm.conditions[0].values = values;
                                      setRuleFormField(classItem.id, 'conditions', newForm.conditions);
                                    }}
                                    className="w-full h-10 px-3 border border-control rounded-control bg-surface text-body text-ink min-h-[88px]"
                                  >
                                    {(characteristics.find(c => c.id === Number(getRuleForm(classItem.id).conditions[0]?.source_characteristic_id))?.values || []).map(val => (
                                      <option key={val.id} value={val.value}>{val.value}</option>
                                    ))}
                                  </select>
                                </div>
                              </div>
                            </div>

                            <div className="border-t border-indigo-100 pt-3 mt-3">
                              <h5 className="font-semibold text-sm text-indigo-900 mb-2">Action</h5>
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                <div>
                                  <label className="block text-xs font-semibold text-ink-secondary mb-1">Target Characteristic *</label>
                                  <select
                                    value={getRuleForm(classItem.id).actions[0]?.target_characteristic_id || ''}
                                    onChange={(e) => {
                                      const newForm = { ...getRuleForm(classItem.id) };
                                      newForm.actions[0].target_characteristic_id = e.target.value;
                                      newForm.actions[0].target_values = [];
                                      setRuleFormField(classItem.id, 'actions', newForm.actions);
                                    }}
                                    className="w-full h-10 px-3 border border-control rounded-control bg-surface text-body text-ink"
                                  >
                                    <option value="">-- Select Target --</option>
                                    {getClassCharacteristics(classItem).map(char => (
                                      <option key={char.id} value={char.id}>{char.name} ({char.code})</option>
                                    ))}
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-xs font-semibold text-ink-secondary mb-1">Action Type</label>
                                  <select
                                    value={getRuleForm(classItem.id).actions[0]?.action_type || 'SHOW'}
                                    onChange={(e) => {
                                      const newForm = { ...getRuleForm(classItem.id) };
                                      newForm.actions[0].action_type = e.target.value;
                                      setRuleFormField(classItem.id, 'actions', newForm.actions);
                                    }}
                                    className="w-full h-10 px-3 border border-control rounded-control bg-surface text-body text-ink"
                                  >
                                    <option value="SHOW">Show</option>
                                    <option value="HIDE">Hide</option>
                                    <option value="MAKE_MANDATORY">Make Mandatory</option>
                                    <option value="MAKE_OPTIONAL">Make Optional</option>
                                    <option value="RESTRICT_VALUES">Restrict Values</option>
                                    <option value="SET_DEFAULT">Set Default</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-xs font-semibold text-ink-secondary mb-1">Target Values</label>
                                  <select
                                    multiple
                                    value={getRuleForm(classItem.id).actions[0]?.target_values || []}
                                    onChange={(e) => {
                                      const values = Array.from(e.target.selectedOptions).map(opt => opt.value);
                                      const newForm = { ...getRuleForm(classItem.id) };
                                      newForm.actions[0].target_values = values;
                                      setRuleFormField(classItem.id, 'actions', newForm.actions);
                                    }}
                                    disabled={!['RESTRICT_VALUES', 'SET_DEFAULT'].includes(getRuleForm(classItem.id).actions[0]?.action_type)}
                                    className="w-full h-10 px-3 border border-control rounded-control bg-surface text-body text-ink min-h-[88px]"
                                  >
                                    {(characteristics.find(c => c.id === Number(getRuleForm(classItem.id).actions[0]?.target_characteristic_id))?.values || []).map(val => (
                                      <option key={val.id} value={val.value}>{val.value}</option>
                                    ))}
                                  </select>
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-2">
                              <div>
                                <label className="block text-xs font-semibold text-ink-secondary mb-1">Validation Message</label>
                                <input
                                  type="text"
                                  value={getRuleForm(classItem.id).actions[0]?.message || ''}
                                  onChange={(e) => {
                                    const newForm = { ...getRuleForm(classItem.id) };
                                    newForm.actions[0].message = e.target.value;
                                    setRuleFormField(classItem.id, 'actions', newForm.actions);
                                  }}
                                  className="w-full h-10 px-3 border border-control rounded-control bg-surface text-body text-ink"
                                  placeholder="Shown when dependency fails"
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-semibold text-ink-secondary mb-1">Sequence (Priority)</label>
                                <input
                                  type="number"
                                  value={getRuleForm(classItem.id).sequence || 0}
                                  onChange={(e) => setRuleFormField(classItem.id, 'sequence', Number(e.target.value) || 0)}
                                  className="w-full h-10 px-3 border border-control rounded-control bg-surface text-body text-ink"
                                />
                              </div>
                            </div>

                            <div className="flex gap-2 pt-1">
                              <button
                                onClick={() => handleSaveDependencyRule(classItem)}
                                className="h-10 px-4 bg-brand hover:bg-brand-hover text-on-brand rounded-control text-sm font-semibold"
                              >
                                {getEditingDependencyRuleId(classItem.id) ? 'Update Rule' : 'Save Rule'}
                              </button>
                              <button
                                onClick={() => {
                                  resetDependencyRuleForm(classItem.id);
                                  setShowRuleFormForClass(null);
                                }}
                                className="px-4 py-2 bg-slate-300 hover:bg-slate-400 text-ink rounded-lg text-sm font-semibold"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default CharacteristicClassManager;


