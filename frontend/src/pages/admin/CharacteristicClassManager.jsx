import React, { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, X, Check, AlertCircle, ChevronDown } from 'lucide-react';
import axios from 'axios';

const API_BASE = 'http://localhost:8000/api/v1';

const CharacteristicClassManager = () => {
  const [classes, setClasses] = useState([]);
  const [characteristics, setCharacteristics] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [expandedClass, setExpandedClass] = useState(null);
  const [addingCharToClass, setAddingCharToClass] = useState(null);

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
        axios.get(`${API_BASE}/config/characteristic-classes`),
        axios.get(`${API_BASE}/config/characteristics`)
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
        await axios.put(`${API_BASE}/config/characteristic-classes/${editingId}`, formData);
        setSuccess('Class updated successfully');
      } else {
        await axios.post(`${API_BASE}/config/characteristic-classes`, formData);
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
    if (!window.confirm('Delete this class? This cannot be undone.')) return;

    try {
      await axios.delete(`${API_BASE}/config/characteristic-classes/${id}`);
      setSuccess('Class deleted successfully');
      setExpandedClass(null);
      fetchData();
    } catch (err) {
      setError('Delete failed: ' + (err.response?.data?.detail || err.message));
    }
  };

  // Add characteristic to class
  const handleAddCharToClass = async (classId, charId) => {
    setError('');
    setSuccess('');

    try {
      await axios.post(
        `${API_BASE}/config/characteristic-classes/${classId}/characteristics/${charId}`,
        {}
      );
      setSuccess('Characteristic added successfully');
      setAddingCharToClass(null);
      fetchData();
    } catch (err) {
      setError('Failed to add: ' + (err.response?.data?.detail || err.message));
      console.error('Add char error:', err);
    }
  };

  // Remove characteristic from class
  const handleRemoveCharFromClass = async (classId, charId) => {
    if (!window.confirm('Remove this characteristic from the class?')) return;

    setError('');
    setSuccess('');

    try {
      await axios.delete(
        `${API_BASE}/config/characteristic-classes/${classId}/characteristics/${charId}`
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

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100 py-8 px-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-4xl font-bold text-slate-900">Characteristic Classes</h1>
            <p className="text-slate-600 mt-2">Group characteristics together for product configurations</p>
          </div>
          <button
            onClick={() => {
              setShowForm(!showForm);
              if (showForm) handleCancel();
            }}
            className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white rounded-lg transition-all shadow-lg hover:shadow-xl font-semibold"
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
          <div className="mb-8 bg-white rounded-lg shadow-lg p-6 border-l-4 border-green-600">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-slate-900">
                {editingId ? 'Edit Characteristic Class' : 'Create New Characteristic Class'}
              </h2>
              <button
                onClick={handleCancel}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSaveClass} className="space-y-6">
              {/* Basic Info Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">
                    Class Name *
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    placeholder="e.g., Appearance Class"
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">
                    Code *
                  </label>
                  <input
                    type="text"
                    name="code"
                    value={formData.code}
                    onChange={handleInputChange}
                    placeholder="e.g., APPEARANCE"
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">
                    Sequence
                  </label>
                  <input
                    type="number"
                    name="sequence"
                    value={formData.sequence}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  Description
                </label>
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  placeholder="Optional description for this class"
                  rows="3"
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition"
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
                    className="w-4 h-4 rounded border-slate-300 text-green-600 focus:ring-green-500"
                  />
                  <span className="text-sm font-medium text-slate-700">Active</span>
                </label>
              </div>

              {/* Form Actions */}
              <div className="flex gap-3 pt-6 border-t border-slate-200">
                <button
                  type="submit"
                  className="px-6 py-2 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white rounded-lg transition-all font-semibold shadow-md hover:shadow-lg"
                >
                  {editingId ? 'Update Class' : 'Create Class'}
                </button>
                <button
                  type="button"
                  onClick={handleCancel}
                  className="px-6 py-2 bg-slate-300 hover:bg-slate-400 text-slate-800 rounded-lg transition-colors font-semibold"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="flex justify-center items-center py-20">
            <div className="text-center">
              <div className="animate-spin w-12 h-12 border-4 border-green-500 border-t-transparent rounded-full mx-auto mb-4"></div>
              <p className="text-slate-600">Loading classes...</p>
            </div>
          </div>
        )}

        {/* Classes List */}
        {!loading && (
          <div className="space-y-4">
            {classes.length === 0 ? (
              <div className="bg-white rounded-lg p-12 text-center shadow-sm border border-slate-200">
                <div className="text-slate-400 mb-3 flex justify-center">
                  <ChevronDown size={32} />
                </div>
                <p className="text-slate-600 font-medium">No classes defined yet</p>
                <p className="text-slate-500 text-sm mt-1">Click "New Class" to create your first characteristic class</p>
              </div>
            ) : (
              classes.map(classItem => (
                <div
                  key={classItem.id}
                  className="bg-white rounded-lg shadow-md border border-slate-200 hover:shadow-lg transition-shadow overflow-hidden"
                >
                  {/* Class Header (Clickable) */}
                  <button
                    onClick={() => setExpandedClass(expandedClass === classItem.id ? null : classItem.id)}
                    className="w-full p-6 flex justify-between items-start hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex-1 text-left">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-xl font-bold text-slate-900">{classItem.name}</h3>
                        <span className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-xs font-bold uppercase tracking-wide">
                          {classItem.code}
                        </span>
                        {!classItem.is_active && (
                          <span className="px-3 py-1 bg-slate-100 text-slate-700 rounded-full text-xs font-semibold">
                            Inactive
                          </span>
                        )}
                      </div>
                      {classItem.description && (
                        <p className="text-slate-600 text-sm">{classItem.description}</p>
                      )}
                      <p className="text-slate-500 text-xs mt-2">
                        {classItem.class_items?.length || 0} characteristic{classItem.class_items?.length !== 1 ? 's' : ''}
                      </p>
                    </div>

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
                  </button>

                  {/* Expanded Content */}
                  {expandedClass === classItem.id && (
                    <div className="border-t border-slate-200 bg-slate-50 p-6">
                      {/* Current Characteristics */}
                      <div className="mb-6">
                        <h4 className="font-bold text-slate-900 mb-4 text-lg">Current Characteristics</h4>
                        {classItem.class_items && classItem.class_items.length > 0 ? (
                          <div className="space-y-2">
                            {classItem.class_items.map(item => {
                              const char = characteristics.find(c => c.id === item.characteristic_id);
                              return (
                                <div
                                  key={item.id}
                                  className="flex justify-between items-center p-3 bg-white rounded-lg border border-slate-200 hover:border-slate-300 transition"
                                >
                                  <div className="flex-1">
                                    <div className="font-semibold text-slate-900">{char?.name}</div>
                                    <div className="flex gap-2 mt-1">
                                      <span className="text-xs bg-slate-200 text-slate-700 px-2 py-1 rounded font-mono">
                                        {char?.code}
                                      </span>
                                      <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">
                                        {char?.data_type}
                                      </span>
                                      {item.is_required && (
                                        <span className="text-xs bg-orange-100 text-orange-700 px-2 py-1 rounded font-semibold">
                                          Required
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  <button
                                    onClick={() => handleRemoveCharFromClass(classItem.id, item.characteristic_id)}
                                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors flex-shrink-0"
                                    title="Remove from class"
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="p-4 bg-white rounded-lg border border-dashed border-slate-300 text-center">
                            <p className="text-slate-500 text-sm">No characteristics in this class yet</p>
                          </div>
                        )}
                      </div>

                      {/* Add Characteristic */}
                      {getAvailableCharacteristics(classItem.id).length > 0 && (
                        <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                          {addingCharToClass === classItem.id ? (
                            <div className="space-y-3">
                              <label className="block text-sm font-semibold text-slate-900">
                                Select a characteristic to add
                              </label>
                              <select
                                autoFocus
                                onChange={(e) => {
                                  if (e.target.value) {
                                    handleAddCharToClass(classItem.id, parseInt(e.target.value));
                                  }
                                }}
                                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                              >
                                <option value="">-- Select Characteristic --</option>
                                {getAvailableCharacteristics(classItem.id).map(char => (
                                  <option key={char.id} value={char.id}>
                                    {char.name} ({char.code})
                                  </option>
                                ))}
                              </select>
                              <button
                                onClick={() => setAddingCharToClass(null)}
                                className="w-full px-3 py-2 bg-slate-300 hover:bg-slate-400 text-slate-800 rounded-lg transition-colors text-sm font-medium"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setAddingCharToClass(classItem.id)}
                              className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors font-semibold flex items-center justify-center gap-2"
                            >
                              <Plus size={16} />
                              Add Characteristic
                            </button>
                          )}
                        </div>
                      )}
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
