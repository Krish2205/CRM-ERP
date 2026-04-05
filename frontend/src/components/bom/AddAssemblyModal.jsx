import React, { useState, useEffect } from 'react';
import { Plus, X, Layers, Package, Loader, AlertCircle } from 'lucide-react';
import Modal from '../shared/Modal';
import { materialService } from '../../services/materialService';
import api from '../../services/api';

export function AddAssemblyModal({ isOpen, onClose, onAdd, parentName = null }) {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    quantity: 1,
    characteristic_id: ''
  });
  const [characteristics, setCharacteristics] = useState([]);
  const [loadingChars, setLoadingChars] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      loadCharacteristics();
    }
  }, [isOpen]);

  const loadCharacteristics = async () => {
    try {
      setLoadingChars(true);
      const response = await api.get('/config/characteristics');
      setCharacteristics(response.data || []);
    } catch (err) {
      console.error('Error loading characteristics:', err);
    } finally {
      setLoadingChars(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.name.trim()) {
      setError('Assembly name is required');
      return;
    }

    try {
      setLoading(true);
      setError('');
      await onAdd(formData);
      setFormData({ name: '', description: '', quantity: 1, characteristic_id: '' });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to add assembly');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <div className="bg-white rounded-2xl p-8 max-w-lg w-full">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-lg bg-orange-100 flex items-center justify-center">
            <Layers size={24} className="text-orange-600" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Add Assembly</h2>
            <p className="text-sm text-slate-600 mt-1">
              {parentName ? `Under: ${parentName}` : 'Root level assembly'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
              <AlertCircle size={18} className="text-red-600 flex-shrink-0" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          {/* Name */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Assembly Name *
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g., Main Body, Electronics Module"
              className="w-full px-4 py-2.5 border-2 border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent"
              required
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Description (Optional)
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Add details about this assembly..."
              rows="3"
              className="w-full px-4 py-2.5 border-2 border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent"
            />
          </div>

          {/* Characteristic Selection */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Characteristic (Optional)
            </label>
            {loadingChars ? (
              <div className="flex items-center justify-center py-2 border border-slate-200 rounded-lg">
                <Loader size={16} className="text-orange-600 animate-spin mr-2" />
                <span className="text-xs text-slate-600">Loading characteristics...</span>
              </div>
            ) : (
              <select
                value={formData.characteristic_id}
                onChange={(e) => setFormData({ ...formData, characteristic_id: e.target.value ? parseInt(e.target.value) : '' })}
                className="w-full px-4 py-2.5 border-2 border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent font-medium text-sm"
              >
                <option value="">-- No Characteristic --</option>
                {characteristics.map(char => (
                  <option key={char.id} value={char.id}>
                    {char.code}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Quantity */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Quantity *
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={formData.quantity}
              onChange={(e) => setFormData({ ...formData, quantity: parseFloat(e.target.value) || 1 })}
              className="w-full px-4 py-2.5 border-2 border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent"
              required
            />
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4 border-t-2 border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 border-2 border-slate-300 text-slate-700 rounded-lg font-semibold hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2.5 bg-gradient-to-r from-orange-600 to-amber-600 text-white rounded-lg font-semibold hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              <Plus size={18} /> Add Assembly
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
}


export function AddComponentModal({ isOpen, onClose, onAdd, parentName = null }) {
  const [formData, setFormData] = useState({
    material_id: '',
    quantity: 1
  });
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingMaterials, setLoadingMaterials] = useState(false);
  const [error, setError] = useState('');

  // Load materials on mount
  useEffect(() => {
    if (isOpen && materials.length === 0) {
      loadMaterials();
    }
  }, [isOpen]);

  const loadMaterials = async () => {
    try {
      setLoadingMaterials(true);
      setError('');
      // Load all materials (can be used as components)
      const mats = await materialService.getMaterials();
      // Filter to exclude FG materials for now (only RM and SF)
      const filteredMats = (mats || []).filter(m => m.material_type !== 'FG');
      setMaterials(filteredMats);
    } catch (err) {
      console.error('Error loading materials:', err);
      setError('Failed to load materials');
      setMaterials([]);
    } finally {
      setLoadingMaterials(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.material_id) {
      setError('Material selection is required');
      return;
    }

    try {
      setLoading(true);
      setError('');
      await onAdd(formData);
      setFormData({ material_id: '', quantity: 1 });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to add component');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <div className="bg-white rounded-2xl p-8 max-w-lg w-full">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
            <Package size={24} className="text-blue-600" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Add Component</h2>
            <p className="text-sm text-slate-600 mt-1">
              {parentName ? `Under: ${parentName}` : 'Root level component'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
              <AlertCircle size={18} className="text-red-600 flex-shrink-0" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          {/* Material Selection */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Material *
            </label>
            {loadingMaterials ? (
              <div className="flex items-center justify-center py-8 border-2 border-dashed border-slate-200 rounded-lg">
                <Loader size={20} className="text-blue-600 animate-spin mr-2" />
                <span className="text-slate-600">Loading materials...</span>
              </div>
            ) : materials.length === 0 ? (
              <div className="px-4 py-6 text-center border-2 border-dashed border-slate-200 rounded-lg bg-slate-50">
                <Package size={24} className="mx-auto text-slate-400 mb-2" />
                <p className="text-slate-500">No materials available</p>
              </div>
            ) : (
              <select
                value={formData.material_id}
                onChange={(e) => setFormData({ ...formData, material_id: e.target.value })}
                className="w-full px-4 py-2.5 border-2 border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent font-medium"
                required
              >
                <option value="">-- Select a Material --</option>
                {materials.map(mat => (
                  <option key={mat.id} value={mat.id}>
                    {mat.code} - {mat.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Quantity */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Quantity *
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={formData.quantity}
              onChange={(e) => setFormData({ ...formData, quantity: parseFloat(e.target.value) || 1 })}
              className="w-full px-4 py-2.5 border-2 border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              required
            />
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4 border-t-2 border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 border-2 border-slate-300 text-slate-700 rounded-lg font-semibold hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || loadingMaterials || materials.length === 0}
              className="flex-1 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg font-semibold hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              <Plus size={18} /> Add Component
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
