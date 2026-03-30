import React, { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, ChevronDown, ChevronUp, AlertCircle } from 'lucide-react';
import axios from 'axios';

const CharacteristicsManager = () => {
  const [characteristics, setCharacteristics] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [newValue, setNewValue] = useState('');
  const [showValueForm, setShowValueForm] = useState(null);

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

  // Fetch characteristics
  const fetchCharacteristics = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await axios.get('/api/v1/config/characteristics');
      setCharacteristics(response.data);
    } catch (err) {
      setError('Failed to load characteristics');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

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

  // Create or update characteristic
  const handleSaveCharacteristic = async (e) => {
    e.preventDefault();
    setError('');

    // Validation
    if (!formData.name.trim() || !formData.code.trim()) {
      setError('Name and Code are required');
      return;
    }

    try {
      if (editingId) {
        await axios.put(`/api/v1/config/characteristics/${editingId}`, formData);
      } else {
        await axios.post('/api/v1/config/characteristics', formData);
      }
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
      fetchCharacteristics();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to save characteristic');
    }
  };

  // Edit characteristic
  const handleEdit = (char) => {
    setFormData(char);
    setEditingId(char.id);
    setShowForm(true);
  };

  // Delete characteristic
  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this characteristic?')) {
      try {
        await axios.delete(`/api/v1/config/characteristics/${id}`);
        fetchCharacteristics();
      } catch (err) {
        setError('Failed to delete characteristic');
      }
    }
  };

  // Add value to characteristic
  const handleAddValue = async (characteristicId) => {
    if (!newValue.trim()) {
      setError('Value cannot be empty');
      return;
    }

    try {
      await axios.post(`/api/v1/config/characteristics/${characteristicId}/values`, {
        value: newValue,
        description: '',
        sequence: 0,
        is_active: true
      });
      setNewValue('');
      setShowValueForm(null);
      fetchCharacteristics();
    } catch (err) {
      setError('Failed to add value');
    }
  };

  // Delete value
  const handleDeleteValue = async (valueId) => {
    if (window.confirm('Delete this value?')) {
      try {
        await axios.delete(`/api/v1/values/${valueId}`);
        fetchCharacteristics();
      } catch (err) {
        setError('Failed to delete value');
      }
    }
  };

  const handleCancel = () => {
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
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 py-8 px-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-4xl font-bold text-gray-900">Characteristics Management</h1>
            <p className="text-gray-600 mt-2">Define global characteristics and their possible values</p>
          </div>
          <button
            onClick={() => setShowForm(!showForm)}
            className="flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors shadow-md"
          >
            <Plus size={20} />
            New Characteristic
          </button>
        </div>

        {/* Alert Messages */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-300 rounded-lg flex items-center gap-3">
            <AlertCircle className="text-red-600" size={20} />
            <span className="text-red-700">{error}</span>
          </div>
        )}

        {/* Form */}
        {showForm && (
          <div className="mb-8 bg-white rounded-lg shadow-md p-6 border-l-4 border-blue-600">
            <h2 className="text-2xl font-bold mb-6 text-gray-900">
              {editingId ? 'Edit Characteristic' : 'New Characteristic'}
            </h2>
            <form onSubmit={handleSaveCharacteristic} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Name *</label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    placeholder="e.g., Color"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Code *</label>
                  <input
                    type="text"
                    name="code"
                    value={formData.code}
                    onChange={handleInputChange}
                    placeholder="e.g., COLOR"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Data Type</label>
                  <select
                    name="data_type"
                    value={formData.data_type}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="STRING">String</option>
                    <option value="NUMBER">Number</option>
                    <option value="DATE">Date</option>
                    <option value="BOOLEAN">Boolean</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Unit (Optional)</label>
                  <input
                    type="text"
                    name="unit"
                    value={formData.unit}
                    onChange={handleInputChange}
                    placeholder="e.g., mm, kg"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Sequence</label>
                  <input
                    type="number"
                    name="sequence"
                    value={formData.sequence}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Description</label>
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  placeholder="Optional description"
                  rows="3"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    name="is_required"
                    checked={formData.is_required}
                    onChange={handleInputChange}
                    className="w-4 h-4 rounded border-gray-300"
                  />
                  <span className="text-sm font-medium text-gray-700">Required</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    name="is_active"
                    checked={formData.is_active}
                    onChange={handleInputChange}
                    className="w-4 h-4 rounded border-gray-300"
                  />
                  <span className="text-sm font-medium text-gray-700">Active</span>
                </label>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="submit"
                  className="px-6 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors"
                >
                  {editingId ? 'Update' : 'Create'} Characteristic
                </button>
                <button
                  type="button"
                  onClick={handleCancel}
                  className="px-6 py-2 bg-gray-300 hover:bg-gray-400 text-gray-800 rounded-lg transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="flex justify-center items-center py-12">
            <div className="animate-spin w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full"></div>
          </div>
        )}

        {/* List */}
        {!loading && (
          <div className="space-y-4">
            {characteristics.length === 0 ? (
              <div className="bg-white rounded-lg p-12 text-center">
                <p className="text-gray-500 text-lg">No characteristics defined yet. Create one to get started.</p>
              </div>
            ) : (
              characteristics.map(char => (
                <div
                  key={char.id}
                  className="bg-white rounded-lg shadow-md overflow-hidden border border-gray-200"
                >
                  <div className="p-6">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center gap-3">
                          <h3 className="text-xl font-bold text-gray-900">{char.name}</h3>
                          <span className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm font-medium">
                            {char.code}
                          </span>
                          {char.is_required && (
                            <span className="px-3 py-1 bg-orange-100 text-orange-800 rounded-full text-sm font-medium">
                              Required
                            </span>
                          )}
                          {!char.is_active && (
                            <span className="px-3 py-1 bg-gray-100 text-gray-800 rounded-full text-sm font-medium">
                              Inactive
                            </span>
                          )}
                        </div>
                        {char.description && (
                          <p className="text-gray-600 mt-2 text-sm">{char.description}</p>
                        )}
                        <div className="mt-3 flex gap-4 text-sm text-gray-500">
                          <span>Type: <strong>{char.data_type}</strong></span>
                          {char.unit && <span>Unit: <strong>{char.unit}</strong></span>}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleEdit(char)}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Edit"
                        >
                          <Edit2 size={18} />
                        </button>
                        <button
                          onClick={() => handleDelete(char.id)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Delete"
                        >
                          <Trash2 size={18} />
                        </button>
                        <button
                          onClick={() => setExpandedId(expandedId === char.id ? null : char.id)}
                          className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                        >
                          {expandedId === char.id ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                        </button>
                      </div>
                    </div>

                    {/* Values Section */}
                    {expandedId === char.id && (
                      <div className="mt-6 pt-6 border-t border-gray-200">
                        <div className="flex justify-between items-center mb-4">
                          <h4 className="font-semibold text-gray-900">Possible Values</h4>
                          <button
                            onClick={() => setShowValueForm(showValueForm === char.id ? null : char.id)}
                            className="px-3 py-1 text-sm bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition-colors"
                          >
                            + Add Value
                          </button>
                        </div>

                        {showValueForm === char.id && (
                          <div className="mb-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={newValue}
                                onChange={(e) => setNewValue(e.target.value)}
                                placeholder="Enter value (e.g., Red, Small)"
                                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                              />
                              <button
                                onClick={() => handleAddValue(char.id)}
                                className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors"
                              >
                                Add
                              </button>
                              <button
                                onClick={() => {
                                  setShowValueForm(null);
                                  setNewValue('');
                                }}
                                className="px-4 py-2 bg-gray-300 hover:bg-gray-400 text-gray-800 rounded-lg transition-colors"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}

                        {char.values && char.values.length > 0 ? (
                          <div className="space-y-2">
                            {char.values.map(value => (
                              <div
                                key={value.id}
                                className="flex justify-between items-center p-3 bg-gray-50 rounded-lg border border-gray-200"
                              >
                                <div>
                                  <span className="font-medium text-gray-900">{value.value}</span>
                                  {value.description && (
                                    <p className="text-sm text-gray-600">{value.description}</p>
                                  )}
                                </div>
                                <button
                                  onClick={() => handleDeleteValue(value.id)}
                                  className="p-1 text-red-600 hover:bg-red-50 rounded transition-colors"
                                  title="Delete value"
                                >
                                  <Trash2 size={16} />
                                </button>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-gray-500 text-sm py-2">No values defined yet</p>
                        )}
                      </div>
                    )}
                  </div>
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
