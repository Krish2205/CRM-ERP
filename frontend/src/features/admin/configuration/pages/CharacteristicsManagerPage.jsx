import { ManagedForm } from "@/shared/ui/forms/FormPatterns.jsx";
import React, { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, X, Check, AlertCircle, ChevronDown } from 'lucide-react';
import api from '@/shared/api/httpClient.js';
import { confirmAction } from '@/shared/lib/errors.js';

const CharacteristicsManager = () => {
  const [characteristics, setCharacteristics] = useState([]);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [usage, setUsage] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [addingValue, setAddingValue] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    description: '',
    data_type: 'STRING',
    unit: '',
    is_required: false,
    is_active: true,
    sequence: 0
  });

  const [valueData, setValueData] = useState({
    value: '',
    description: '',
    sequence: 0,
    is_active: true
  });

  // Fetch characteristics
  const fetchCharacteristics = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/config/characteristics');
      setCharacteristics(response.data);
    } catch (err) {
      setError('Failed to load: ' + (err.response?.data?.detail || err.message));
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    api.get('/configuration-packages/catalog').then(({ data }) => {
      setUsage(Object.fromEntries(data.filter((e) => e.section === 'characteristics').map((e) => [e.id, e.usage])));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    fetchCharacteristics();
  }, []);

  // Handle form input change
  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  // Handle value input change
  const handleValueChange = (e) => {
    const { name, value, type, checked } = e.target;
    setValueData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  // Create or update characteristic
  const handleSaveCharacteristic = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!formData.name.trim() || !formData.code.trim()) {
      setError('Name and Code are required');
      return;
    }

    try {
      if (editingId) {
        await api.put(
          `/config/characteristics/${editingId}`,
          formData
        );
        setSuccess('Characteristic updated successfully');
      } else {
        await api.post(
          '/config/characteristics',
          formData
        );
        setSuccess('Characteristic created successfully');
      }

      handleCancelForm();
      fetchCharacteristics();
    } catch (err) {
      setError('Save failed: ' + (err.response?.data?.detail || err.message));
      console.error(err);
    }
  };

  // Delete characteristic
  const handleDeleteCharacteristic = async (id) => {
    if (!(await confirmAction('Delete this characteristic? This cannot be undone.'))) return;

    try {
      await api.delete(`/config/characteristics/${id}`);
      setSuccess('Characteristic deleted successfully');
      fetchCharacteristics();
    } catch (err) {
      setError('Delete failed: ' + (err.response?.data?.detail || err.message));
    }
  };

  // Add value to characteristic
  const handleAddValue = async (charId) => {
    setError('');
    setSuccess('');

    if (!valueData.value.trim()) {
      setError('Value cannot be empty');
      return;
    }

    try {
      await api.post(
        `/config/characteristics/${charId}/values`,
        valueData
      );
      setSuccess('Value added successfully');
      setValueData({
        value: '',
        description: '',
        sequence: 0,
        is_active: true
      });
      setAddingValue(null);
      fetchCharacteristics();
    } catch (err) {
      setError('Failed to add value: ' + (err.response?.data?.detail || err.message));
    }
  };

  // Delete value
  const handleDeleteValue = async (valueId) => {
    if (!(await confirmAction('Delete this value?'))) return;

    try {
      await api.delete(`/config/values/${valueId}`);
      setSuccess('Value deleted successfully');
      fetchCharacteristics();
    } catch (err) {
      setError('Delete failed: ' + (err.response?.data?.detail || err.message));
    }
  };

  // Edit characteristic
  const handleEdit = (char) => {
    setFormData(char);
    setEditingId(char.id);
    setShowForm(true);
  };

  // Cancel form
  const handleCancelForm = () => {
    setShowForm(false);
    setEditingId(null);
    setFormData({
      name: '',
      code: '',
      description: '',
      data_type: 'STRING',
      unit: '',
      is_required: false,
      is_active: true,
      sequence: 0
    });
    setError('');
  };

  const data_types = [
    { value: 'STRING', label: 'Text' },
    { value: 'NUMBER', label: 'Number' },
    { value: 'DATE', label: 'Date' },
    { value: 'BOOLEAN', label: 'Yes/No' }
  ];

  return (
    <div
      className="min-w-0"
    >
      <div className="max-w-5xl mx-auto pb-12">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-4xl font-bold text-ink">Global Characteristics</h1>
            <p className="text-ink-secondary mt-2">Define characteristics like Color, Size, Material that will be used in product configurations</p>
          </div>
          <button
            onClick={() => {
              setShowForm(!showForm);
              if (showForm) handleCancelForm();
            }}
            className="ui-button ui-button-primary"
          >
            <Plus size={20} />
            New Characteristic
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
          <div className="ui-panel ui-panel-padding mb-8 border-l-4 border-purple-600">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-ink">
                {editingId ? 'Edit Characteristic' : 'Create New Characteristic'}
              </h2>
              <button
                onClick={handleCancelForm}
                className="text-ink-muted hover:text-ink-secondary"
              >
                <X size={24} />
              </button>
            </div>

            <ManagedForm onSubmit={handleSaveCharacteristic} className="space-y-4">
              {/* Basic Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-ink-secondary mb-2">
                    Name *
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    placeholder="e.g., Color"
                    className="w-full px-4 py-2 border border-control rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition"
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
                    placeholder="e.g., COLOR"
                    className="w-full px-4 py-2 border border-control rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition"
                    required
                  />
                </div>
              </div>

              {/* Data Type & Unit */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-ink-secondary mb-2">
                    Data Type
                  </label>
                  <select
                    name="data_type"
                    value={formData.data_type}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-control rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition"
                  >
                    {data_types.map(type => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-ink-secondary mb-2">
                    Unit (for numeric types)
                  </label>
                  <input
                    type="text"
                    name="unit"
                    value={formData.unit}
                    onChange={handleInputChange}
                    placeholder="e.g., mm, kg, inches"
                    className="w-full px-4 py-2 border border-control rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition"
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
                  placeholder="Optional description"
                  rows="2"
                  className="w-full px-4 py-2 border border-control rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition"
                />
              </div>

              {/* Options */}
              <div className="flex gap-6">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    name="is_required"
                    checked={formData.is_required}
                    onChange={handleInputChange}
                    className="w-4 h-4 rounded border-control text-purple-600 focus:ring-purple-500"
                  />
                  <span className="text-sm font-medium text-ink-secondary">Required</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    name="is_active"
                    checked={formData.is_active}
                    onChange={handleInputChange}
                    className="w-4 h-4 rounded border-control text-purple-600 focus:ring-purple-500"
                  />
                  <span className="text-sm font-medium text-ink-secondary">Active</span>
                </label>
              </div>

              {/* Form Actions */}
              <div className="flex gap-3 pt-6 border-t border-line">
                <button
                  type="submit"
                  className="ui-button ui-button-primary"
                >
                  {editingId ? 'Update' : 'Create'}
                </button>
                <button
                  type="button"
                  onClick={handleCancelForm}
                  className="px-6 py-2 bg-slate-300 hover:bg-slate-400 text-ink rounded-lg transition-colors font-semibold"
                >
                  Cancel
                </button>
              </div>
            </ManagedForm>
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="flex justify-center items-center py-20">
            <div className="text-center">
              <div className="animate-spin w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full mx-auto mb-4"></div>
              <p className="text-ink-secondary">Loading characteristics...</p>
            </div>
          </div>
        )}

        <div className="mb-4 flex flex-wrap gap-2">
          <input aria-label="Search characteristics" className="ui-input flex-1" placeholder="Search name or code"
            value={query} onChange={(e) => setQuery(e.target.value)} />
          <select aria-label="Characteristic status" className="ui-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All statuses</option><option value="active">Active</option><option value="archived">Archived</option>
          </select>
        </div>
        {/* Characteristics List */}
        {!loading && (
          <div className="space-y-4">
            {characteristics.length === 0 ? (
              <div className="bg-surface rounded-card p-12 text-center shadow-raised border border-line">
                <div className="text-ink-muted mb-3 flex justify-center">
                  <ChevronDown size={32} />
                </div>
                <p className="text-ink-secondary font-medium">No characteristics defined yet</p>
                <p className="text-ink-muted text-sm mt-1">Click "New Characteristic" to create your first one</p>
              </div>
            ) : (
              characteristics.filter((c) => (c.name + ' ' + c.code).toLowerCase().includes(query.toLowerCase()) &&
                (statusFilter === 'all' || c.is_active === (statusFilter === 'active'))).map(char => (
                <div
                  key={char.id}
                  className="bg-surface rounded-card shadow-raised border border-line hover:shadow-lg transition-shadow overflow-hidden"
                >
                  {/* Header */}
                  <div className="flex items-start gap-3 p-4">
                    <button
                      type="button"
                      aria-expanded={expandedId === char.id}
                      onClick={() => setExpandedId(expandedId === char.id ? null : char.id)}
                    className="min-w-0 flex-1 rounded-control p-2 text-left transition-colors hover:bg-sunken"
                  >
                    <div className="flex-1 text-left">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-xl font-bold text-ink">{char.name}</h3>
                        <span className="px-3 py-1 bg-purple-100 text-purple-800 rounded-full text-xs font-bold uppercase tracking-wide">
                          {char.code}
                        </span>
                        <span className="px-2 py-1 bg-slate-200 text-ink-secondary rounded text-xs font-medium">
                          {data_types.find(t => t.value === char.data_type)?.label}
                        </span>
                        {!char.is_active && (
                          <span className="px-3 py-1 bg-slate-100 text-ink-secondary rounded-full text-xs font-semibold">
                            Inactive
                          </span>
                        )}
                      </div>
                      {char.description && (
                        <p className="text-ink-secondary text-sm">{char.description}</p>
                      )}
                      <p className="text-ink-muted text-xs mt-2">
                        {char.values?.length || 0} value{char.values?.length !== 1 ? 's' : ''}
                        {char.unit && ` • Unit: ${char.unit}`}
                        {usage[char.id] && ` · Used in ${usage[char.id]}`}
                      </p>
                    </div>

                    </button>
                    <div className="flex gap-2 flex-shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEdit(char);
                        }}
                        className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                        title="Edit"
                      >
                        <Edit2 size={18} />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteCharacteristic(char.id);
                        }}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Delete"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>

                  {/* Expanded Content */}
                  {expandedId === char.id && (
                    <div className="border-t border-line bg-sunken p-6">
                      {/* Values Section */}
                      <div className="mb-6">
                        <h4 className="font-bold text-ink mb-4">Possible Values</h4>
                        {char.values && char.values.length > 0 ? (
                          <div
                            className="space-y-2 mb-4 max-h-60 overflow-y-auto custom-scrollbar pr-1"
                                                >
                            {char.values.map(value => (
                              <div
                                key={value.id}
                                className="flex justify-between items-center p-3 bg-surface rounded-card border border-line"
                              >
                                <div className="flex-1">
                                  <div className="font-semibold text-ink">{value.value}</div>
                                  {value.description && (
                                    <div className="text-xs text-ink-secondary mt-1">{value.description}</div>
                                  )}
                                </div>
                                <button
                                  onClick={() => handleDeleteValue(value.id)}
                                  className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors flex-shrink-0"
                                  title="Delete value"
                                >
                                  <Trash2 size={16} />
                                </button>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="ui-panel ui-panel-padding border-dashed border-control text-center mb-4">
                            <p className="text-ink-muted text-sm">No values defined yet</p>
                          </div>
                        )}

                        {/* Add Value */}
                        {addingValue === char.id ? (
                          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 space-y-3">
                            <input
                              type="text"
                              name="value"
                              value={valueData.value}
                              onChange={handleValueChange}
                              placeholder="Enter value (e.g., Red, Blue, Large)"
                              className="w-full px-4 py-2 border border-control rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                              autoFocus
                            />
                            <input
                              type="text"
                              name="description"
                              value={valueData.description}
                              onChange={handleValueChange}
                              placeholder="Optional description"
                              className="w-full px-4 py-2 border border-control rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                            <div className="flex gap-2">
                              <button
                                onClick={() => handleAddValue(char.id)}
                                className="flex-1 h-10 px-4 bg-brand hover:bg-brand-hover text-on-brand rounded-control transition-colors font-semibold"
                              >
                                Add Value
                              </button>
                              <button
                                onClick={() => {
                                  setAddingValue(null);
                                  setValueData({
                                    value: '',
                                    description: '',
                                    sequence: 0,
                                    is_active: true
                                  });
                                }}
                                className="flex-1 px-4 py-2 bg-slate-300 hover:bg-slate-400 text-ink rounded-lg transition-colors font-semibold"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            onClick={() => setAddingValue(char.id)}
                            className="w-full px-4 py-2 border-2 border-dashed border-blue-400 text-blue-600 hover:border-blue-600 hover:bg-blue-50 rounded-lg transition-colors font-semibold flex items-center justify-center gap-2"
                          >
                            <Plus size={16} />
                            Add Value
                          </button>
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

export default CharacteristicsManager;


