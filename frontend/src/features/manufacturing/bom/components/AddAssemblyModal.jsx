import { ManagedForm } from "@/shared/ui/forms/FormPatterns.jsx";
import React, { useState, useEffect } from 'react';
import { Plus, X, Layers, Package, Loader, AlertCircle } from 'lucide-react';
import Modal from '@/shared/ui/overlay/Modal.jsx';
import { materialService } from '@/features/manufacturing/materials/api/materialApi.js';
import api from '@/shared/api/httpClient.js';

export function AddAssemblyModal({ isOpen, onClose, onAdd, parentName = null }) {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    quantity: 1,
    characteristic_id: '',
    characteristic_is_optional: false,
    is_optional: false
  });
  const [characteristics, setCharacteristics] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      loadCharacteristics();
    }
  }, [isOpen]);

  const loadCharacteristics = async () => {
    try {
      const response = await api.get('/config/characteristics');
      setCharacteristics(response.data || []);
    } catch (err) {
      console.error('Error loading characteristics:', err);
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
      setFormData({ name: '', description: '', quantity: 1, characteristic_id: '', characteristic_is_optional: false, is_optional: false });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to add assembly');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal 
      isOpen={isOpen} 
      onClose={onClose} 
      title="Add Assembly Node" 
      subtitle={parentName ? `Parent Context: ${parentName}` : "Root Matrix Assembly"}
      size="sm"
    >
      <ManagedForm onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="flex items-center gap-3 p-4 bg-rose-50 border border-rose-100 rounded-lg">
            <AlertCircle size={18} className="text-rose-600 flex-shrink-0" />
            <p className="text-[10px] font-black text-rose-700 uppercase tracking-widest">{error}</p>
          </div>
        )}

        <div className="space-y-2">
          <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">Assembly Nomenclature</label>
          <input
            type="text"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="e.g. CORE_MODULE_01"
            className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:ring-4 focus:ring-indigo-50 transition-all shadow-inner"
            required
          />
        </div>

        <div className="space-y-2">
          <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">Technical Specification</label>
          <textarea
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="Add engineering details..."
            rows="3"
            className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-600 outline-none focus:ring-4 focus:ring-indigo-50 transition-all shadow-inner"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">Property Link</label>
            <select
              value={formData.characteristic_id}
              onChange={(e) => setFormData({ ...formData, characteristic_id: e.target.value ? parseInt(e.target.value) : '' })}
              className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-xl text-xs font-black text-slate-900 outline-none cursor-pointer hover:border-slate-300 transition-colors"
            >
              <option value="">-- SELECT CHARACTERISTIC CODE --</option>
              {characteristics.map(char => (
                <option key={char.id} value={char.id}>{char.code}</option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">Context Qty</label>
            <input
              type="number"
              step="0.01"
              value={formData.quantity}
              onChange={(e) => setFormData({ ...formData, quantity: parseFloat(e.target.value) || 1 })}
              className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-xl text-xs font-black text-slate-900 outline-none shadow-inner"
              required
            />
          </div>
        </div>

        <label className="flex items-center gap-3 p-3 rounded-xl border border-indigo-100 bg-indigo-50/40">
          <input
            type="checkbox"
            checked={Boolean(formData.characteristic_is_optional)}
            onChange={(e) => setFormData({ ...formData, characteristic_is_optional: e.target.checked })}
            className="h-4 w-4 accent-indigo-600"
          />
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-700">
              Optional Characteristic Rule
            </p>
            <p className="text-[10px] font-medium text-indigo-600">
              If checked, this characteristic mapping is optional in BOM filtering.
            </p>
          </div>
        </label>

        <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50">
          <input
            type="checkbox"
            checked={formData.is_optional}
            onChange={(e) => setFormData({ ...formData, is_optional: e.target.checked })}
            className="h-4 w-4 accent-indigo-600"
          />
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-600">
              Optional Assembly
            </p>
            <p className="text-[10px] font-medium text-slate-500">
              Keep unchecked to mark this assembly as required.
            </p>
          </div>
        </label>

        <div className="flex gap-4 pt-4">
          <button type="button" onClick={onClose} className="flex-1 h-12 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 hover:text-slate-900 hover:bg-slate-50 transition-all">Dismiss</button>
          <button type="submit" disabled={loading} className="flex-1 h-12 bg-brand text-on-brand rounded-control text-[10px] font-black uppercase tracking-[0.2em] hover:bg-brand-hover active:scale-95 transition-all shadow-lg shadow-indigo-100 flex items-center justify-center gap-2">
            {loading ? <Loader size={16} className="animate-spin" /> : <Plus size={16} strokeWidth={3} />}
            Add Assembly
          </button>
        </div>
      </ManagedForm>
    </Modal>
  );
}

export function AddComponentModal({ isOpen, onClose, onAdd, parentName = null }) {
  const [formData, setFormData] = useState({
    material_id: '',
    quantity: 1,
    characteristic_id: '',
    characteristic_is_optional: false,
    is_optional: false
  });
  const [materials, setMaterials] = useState([]);
  const [characteristics, setCharacteristics] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingMaterials, setLoadingMaterials] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && materials.length === 0) {
      loadMaterials();
    }
    if (isOpen && characteristics.length === 0) {
      loadCharacteristics();
    }
  }, [isOpen, materials.length, characteristics.length]);

  const loadMaterials = async () => {
    try {
      setLoadingMaterials(true);
      const mats = await materialService.getMaterials();
      const filteredMats = (mats || []).filter(m => m.material_type !== 'FG');
      setMaterials(filteredMats);
    } catch (err) {
      console.error('Error loading materials:', err);
      setError('Failed to load materials');
    } finally {
      setLoadingMaterials(false);
    }
  };

  const loadCharacteristics = async () => {
    try {
      const response = await api.get('/config/characteristics');
      setCharacteristics(response.data || []);
    } catch (err) {
      console.error('Error loading characteristics:', err);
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
      setFormData({ material_id: '', quantity: 1, characteristic_id: '', characteristic_is_optional: false, is_optional: false });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to add component');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal 
      isOpen={isOpen} 
      onClose={onClose} 
      title="Add Component" 
      subtitle={parentName ? `Assembly Context: ${parentName}` : "Root Matrix Component"}
      size="sm"
    >
      <ManagedForm onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="flex items-center gap-3 p-4 bg-rose-50 border border-rose-100 rounded-lg">
            <AlertCircle size={18} className="text-rose-600 flex-shrink-0" />
            <p className="text-[10px] font-black text-rose-700 uppercase tracking-widest">{error}</p>
          </div>
        )}

        <div className="space-y-2">
          <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">Registry Component</label>
          {loadingMaterials ? (
            <div className="h-12 flex items-center justify-center bg-slate-50 border border-slate-200 rounded-xl">
               <Loader size={16} className="animate-spin text-indigo-500" />
            </div>
          ) : (
            <select
              value={formData.material_id}
              onChange={(e) => setFormData({ ...formData, material_id: e.target.value })}
              className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-xl text-xs font-black text-slate-900 outline-none cursor-pointer hover:border-slate-300 transition-colors shadow-inner"
              required
            >
              <option value="">-- SELECT MATERIAL --</option>
              {materials.map(mat => (
                <option key={mat.id} value={mat.id}>{mat.code} - {mat.name}</option>
              ))}
            </select>
          )}
        </div>

        <div className="space-y-2">
          <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">Net Consumption Qty</label>
          <input
            type="number"
            step="0.01"
            value={formData.quantity}
            onChange={(e) => setFormData({ ...formData, quantity: parseFloat(e.target.value) || 1 })}
            className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-xl text-xs font-black text-slate-100 outline-none shadow-inner"
            required
            style={{ color: 'var(--color-text)' }}
          />
        </div>

        <div className="space-y-2">
          <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">Characteristic Link (Optional)</label>
          <select
            value={formData.characteristic_id}
            onChange={(e) => setFormData({ ...formData, characteristic_id: e.target.value ? parseInt(e.target.value) : '' })}
            className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-xl text-xs font-black text-slate-900 outline-none cursor-pointer hover:border-slate-300 transition-colors"
          >
            <option value="">-- NO CHARACTERISTIC FILTER --</option>
            {characteristics.map(char => (
              <option key={char.id} value={char.id}>{char.char_code || char.code} - {char.char_name || char.name}</option>
            ))}
          </select>
        </div>

        <label className="flex items-center gap-3 p-3 rounded-xl border border-indigo-100 bg-indigo-50/40">
          <input
            type="checkbox"
            checked={Boolean(formData.characteristic_is_optional)}
            onChange={(e) => setFormData({ ...formData, characteristic_is_optional: e.target.checked })}
            className="h-4 w-4 accent-indigo-600"
          />
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-700">
              Optional Characteristic Rule
            </p>
            <p className="text-[10px] font-medium text-indigo-600">
              If checked, characteristic mismatch does not force exclusion.
            </p>
          </div>
        </label>

        <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50">
          <input
            type="checkbox"
            checked={formData.is_optional}
            onChange={(e) => setFormData({ ...formData, is_optional: e.target.checked })}
            className="h-4 w-4 accent-indigo-600"
          />
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-600">
              Optional Component
            </p>
            <p className="text-[10px] font-medium text-slate-500">
              Keep unchecked to mark this component as required.
            </p>
          </div>
        </label>

        <div className="flex gap-4 pt-4">
          <button type="button" onClick={onClose} className="flex-1 h-12 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 hover:text-slate-900 hover:bg-slate-50 transition-all">Dismiss</button>
          <button type="submit" disabled={loading || loadingMaterials} className="flex-1 h-12 bg-brand text-on-brand rounded-control text-[10px] font-black uppercase tracking-[0.2em] hover:bg-brand-hover active:scale-95 transition-all shadow-lg shadow-indigo-100 flex items-center justify-center gap-2">
            {loading ? <Loader size={16} className="animate-spin" /> : <Plus size={16} strokeWidth={3} />}
            Add Component
          </button>
        </div>
      </ManagedForm>
    </Modal>
  );
}
