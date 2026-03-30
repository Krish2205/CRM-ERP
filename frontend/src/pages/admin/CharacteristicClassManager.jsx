import React, { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, ArrowRight, AlertCircle } from 'lucide-react';
import axios from 'axios';

const CharacteristicClassManager = () => {
  const [classes, setClasses] = useState([]);
  const [characteristics, setCharacteristics] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selectedCharacteristics, setSelectedCharacteristics] = useState([]);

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
        axios.get('/api/v1/config/characteristic-classes'),
        axios.get('/api/v1/config/characteristics')
      ]);
      setClasses(classesRes.data);
      setCharacteristics(charsRes.data);
    } catch (err) {
      setError('Failed to load data');
      console.error(err);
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

  // Handle characteristic selection
  const handleCharacteristicChange = (charId) => {
    setSelectedCharacteristics(prev =>
      prev.includes(charId)
        ? prev.filter(id => id !== charId)
        : [...prev, charId]
    );
  };

  // Create or update class
  const handleSaveClass = async (e) => {
    e.preventDefault();
    setError('');

    if (!formData.name.trim() || !formData.code.trim()) {
      setError('Name and Code are required');
      return;
    }

    try {
      if (editingId) {
        await axios.put(`/api/v1/config/characteristic-classes/${editingId}`, formData);
      } else {
        const newClassRes = await axios.post('/api/v1/config/characteristic-classes', formData);
        
        // Add characteristics to the new class
        for (const charId of selectedCharacteristics) {
          await axios.post(
            `/api/v1/config/characteristic-classes/${newClassRes.data.id}/characteristics/${charId}`,
            {}
          );
        }
      }
      
      setShowForm(false);
      setEditingId(null);
      setSelectedCharacteristics([]);
      setFormData({
        name: '',
        code: '',
        description: '',
        is_active: true,
        sequence: 0
      });
      fetchData();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to save class');
    }
  };

  // Edit class
  const handleEdit = (classItem) => {
    setFormData(classItem);
    setEditingId(classItem.id);
    // Load characteristics for this class
    const classChars = classItem.class_items?.map(item => item.characteristic_id) || [];
    setSelectedCharacteristics(classChars);
    setShowForm(true);
  };

  // Delete class
  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this class?')) {
      try {
        await axios.delete(`/api/v1/config/characteristic-classes/${id}`);
        fetchData();
      } catch (err) {
        setError('Failed to delete class');
      }
    }
  };

  // Add characteristic to class
  const handleAddCharToClass = async (classId, charId) => {
    try {
      await axios.post(
        `/api/v1/config/characteristic-classes/${classId}/characteristics/${charId}`,
        {}
      );
      fetchData();
    } catch (err) {
      if (err.response?.status !== 400) { // Ignore "already exists" errors
        setError('Failed to add characteristic to class');
      }
    }
  };

  // Remove characteristic from class
  const handleRemoveCharFromClass = async (classId, charId) => {
    try {
      await axios.delete(
        `/api/v1/config/characteristic-classes/${classId}/characteristics/${charId}`
      );
      fetchData();
    } catch (err) {
      setError('Failed to remove characteristic from class');
    }
  };

  const handleCancel = () => {
    setShowForm(false);
    setEditingId(null);
    setSelectedCharacteristics([]);
    setFormData({
      name: '',
      code: '',
      description: '',
      is_active: true,
      sequence: 0
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 py-8 px-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-4xl font-bold text-gray-900">Characteristic Classes</h1>
            <p className="text-gray-600 mt-2">Group characteristics together for finished goods</p>
          </div>
          <button
            onClick={() => setShowForm(!showForm)}
            className="flex items-center gap-2 px-6 py-3 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors shadow-md"
          >
            <Plus size={20} />
            New Class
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
          <div className="mb-8 bg-white rounded-lg shadow-md p-6 border-l-4 border-green-600">
            <h2 className="text-2xl font-bold mb-6 text-gray-900">
              {editingId ? 'Edit Class' : 'New Characteristic Class'}
            </h2>
            <form onSubmit={handleSaveClass} className="space-y-6">
              {/* Basic Info */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Class Name *</label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    placeholder="e.g., Appearance Class"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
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
                    placeholder="e.g., APPEARANCE"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Sequence</label>
                  <input
                    type="number"
                    name="sequence"
                    value={formData.sequence}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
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
                  rows="2"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                />
              </div>

              {/* Select Characteristics */}
              <div className="border rounded-lg p-4 bg-gray-50">
                <h3 className="font-semibold text-gray-900 mb-4">Select Characteristics for this Class</h3>
                {characteristics.length === 0 ? (
                  <p className="text-gray-500 text-sm">No characteristics available. Create characteristics first.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {characteristics.map(char => (
                      <label key={char.id} className="flex items-center gap-3 p-3 bg-white rounded-lg border border-gray-300 cursor-pointer hover:border-green-500 transition-colors">
                        <input
                          type="checkbox"
                          checked={selectedCharacteristics.includes(char.id)}
                          onChange={() => handleCharacteristicChange(char.id)}
                          className="w-4 h-4 rounded border-gray-300"
                        />
                        <div>
                          <div className="font-medium text-gray-900">{char.name}</div>
                          <div className="text-xs text-gray-600">{char.code}</div>
                        </div>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-4">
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
                  {editingId ? 'Update' : 'Create'} Class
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
            <div className="animate-spin w-12 h-12 border-4 border-green-500 border-t-transparent rounded-full"></div>
          </div>
        )}

        {/* List */}
        {!loading && (
          <div className="space-y-6">
            {classes.length === 0 ? (
              <div className="bg-white rounded-lg p-12 text-center">
                <p className="text-gray-500 text-lg">No classes defined yet. Create one to get started.</p>
              </div>
            ) : (
              classes.map(classItem => (
                <div
                  key={classItem.id}
                  className="bg-white rounded-lg shadow-md overflow-hidden border border-gray-200"
                >
                  <div className="p-6">
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <h3 className="text-2xl font-bold text-gray-900">{classItem.name}</h3>
                          <span className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm font-medium">
                            {classItem.code}
                          </span>
                          {!classItem.is_active && (
                            <span className="px-3 py-1 bg-gray-100 text-gray-800 rounded-full text-sm font-medium">
                              Inactive
                            </span>
                          )}
                        </div>
                        {classItem.description && (
                          <p className="text-gray-600 text-sm">{classItem.description}</p>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleEdit(classItem)}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Edit"
                        >
                          <Edit2 size={18} />
                        </button>
                        <button
                          onClick={() => handleDelete(classItem.id)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Delete"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </div>

                    {/* Characteristics in this class */}
                    <div className="mt-6 pt-6 border-t border-gray-200">
                      <h4 className="font-semibold text-gray-900 mb-4">Characteristics in this Class</h4>
                      {classItem.class_items && classItem.class_items.length > 0 ? (
                        <div className="space-y-2">
                          {classItem.class_items.map(item => {
                            const char = characteristics.find(c => c.id === item.characteristic_id);
                            return (
                              <div
                                key={item.id}
                                className="flex justify-between items-center p-3 bg-gray-50 rounded-lg border border-gray-200"
                              >
                                <div className="flex items-center gap-3">
                                  <ArrowRight size={16} className="text-gray-400" />
                                  <div>
                                    <span className="font-medium text-gray-900">{char?.name}</span>
                                    <span className="ml-2 text-xs bg-gray-200 text-gray-600 px-2 py-1 rounded">
                                      {char?.code}
                                    </span>
                                    {item.is_required && (
                                      <span className="ml-2 text-xs bg-orange-100 text-orange-700 px-2 py-1 rounded">
                                        Required
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <button
                                  onClick={() => handleRemoveCharFromClass(classItem.id, item.characteristic_id)}
                                  className="p-1 text-red-600 hover:bg-red-50 rounded transition-colors"
                                  title="Remove from class"
                                >
                                  <Trash2 size={16} />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-gray-500 text-sm py-3">No characteristics in this class yet</p>
                      )}

                      {/* Add characteristic to class */}
                      <div className="mt-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
                        <label className="block text-sm font-semibold text-gray-700 mb-3">
                          Add Another Characteristic
                        </label>
                        <div className="flex gap-2">
                          <select
                            id={`add-char-${classItem.id}`}
                            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                            defaultValue=""
                          >
                            <option value="">Select a characteristic...</option>
                            {characteristics
                              .filter(c => !classItem.class_items?.some(item => item.characteristic_id === c.id))
                              .map(char => (
                                <option key={char.id} value={char.id}>
                                  {char.name} ({char.code})
                                </option>
                              ))}
                          </select>
                          <button
                            onClick={() => {
                              const select = document.getElementById(`add-char-${classItem.id}`);
                              if (select.value) {
                                handleAddCharToClass(classItem.id, parseInt(select.value));
                                select.value = '';
                              }
                            }}
                            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
                          >
                            Add
                          </button>
                        </div>
                      </div>
                    </div>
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

export default CharacteristicClassManager;
