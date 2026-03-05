import { useState, useEffect } from 'react';
import { Package, Plus, Edit2, Trash2, Search, Filter } from 'lucide-react';
import { useMaterials } from '../../hooks/useMaterials';
import Modal from '../../components/shared/Modal';
import StatusBadge from '../../components/shared/StatusBadge';
import { formatCurrency } from '../../utils/formatters';

export default function MaterialMaster() {
  const [filterType, setFilterType] = useState('ALL');
  const { materials, loading, createMaterial, updateMaterial, deleteMaterial } = useMaterials(
    filterType === 'ALL' ? null : filterType
  );
  
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedMaterial, setSelectedMaterial] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  const filteredMaterials = materials.filter(m =>
    m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    m.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleCreate = async (materialData) => {
    try {
      await createMaterial(materialData);
      setShowCreateModal(false);
    } catch (error) {
      alert('Error creating material: ' + error.message);
    }
  };

  const handleUpdate = async (materialData) => {
    try {
      await updateMaterial(selectedMaterial.id, materialData);
      setShowEditModal(false);
      setSelectedMaterial(null);
    } catch (error) {
      alert('Error updating material: ' + error.message);
    }
  };

  const handleDelete = async (materialId) => {
    if (!confirm('Are you sure you want to delete this material?')) return;
    
    try {
      await deleteMaterial(materialId);
    } catch (error) {
      alert('Error deleting material: ' + error.message);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 flex items-center justify-center shadow-lg">
              <Package size={24} className="text-white" />
            </div>
            <div>
              <h1 className="text-4xl font-bold text-slate-900">Material Master</h1>
              <p className="text-slate-500 text-sm">Manage raw materials, semi-finished & finished goods</p>
            </div>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all flex items-center gap-2"
          >
            <Plus size={16} /> New Material
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-4 gap-4">
          <StatCard label="Total Materials" value={materials.length} color="indigo" />
          <StatCard 
            label="Raw Materials" 
            value={materials.filter(m => m.material_type === 'RM').length} 
            color="slate" 
          />
          <StatCard 
            label="Semi-Finished" 
            value={materials.filter(m => m.material_type === 'SF').length} 
            color="blue" 
          />
          <StatCard 
            label="Finished Goods" 
            value={materials.filter(m => m.material_type === 'FG').length} 
            color="emerald" 
          />
        </div>

        {/* Filter & Search */}
        <div className="flex gap-4">
          {/* Filter Tabs */}
          <div className="bg-white rounded-2xl border border-slate-200 p-2 flex gap-2">
            {['ALL', 'RM', 'SF', 'FG'].map((type) => (
              <button
                key={type}
                onClick={() => setFilterType(type)}
                className={`px-4 py-2 rounded-xl font-semibold transition-all ${
                  filterType === type
                    ? 'bg-indigo-600 text-white shadow-lg'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                {type === 'ALL' ? 'All' : 
                 type === 'RM' ? 'Raw Materials' :
                 type === 'SF' ? 'Semi-Finished' : 'Finished Goods'}
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="flex-1 relative">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search materials..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
          </div>
        </div>

        {/* Materials Table */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          {loading ? (
            <div className="p-16 text-center text-slate-500">
              <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              Loading materials...
            </div>
          ) : (
            <table className="w-full">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="px-6 py-4">Code</th>
                  <th className="px-6 py-4">Name</th>
                  <th className="px-6 py-4">Type</th>
                  <th className="px-6 py-4">Category</th>
                  <th className="px-6 py-4">UOM</th>
                  <th className="px-6 py-4">Standard Cost</th>
                  <th className="px-6 py-4">Scrap %</th>
                  <th className="px-6 py-4">Lead Time</th>
                  <th className="px-6 py-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMaterials.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="px-6 py-8 text-center text-slate-500">
                      No materials found
                    </td>
                  </tr>
                ) : (
                  filteredMaterials.map((material) => (
                    <tr key={material.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-4 font-mono font-semibold text-indigo-600">
                        {material.code}
                      </td>
                      <td className="px-6 py-4 font-semibold text-slate-900">
                        {material.name}
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge status={material.material_type} />
                      </td>
                      <td className="px-6 py-4 text-slate-600 text-sm">
                        {material.category || '—'}
                      </td>
                      <td className="px-6 py-4 text-slate-600">
                        {material.base_uom}
                      </td>
                      <td className="px-6 py-4 font-mono font-bold text-emerald-600">
                        {formatCurrency(material.standard_cost)}
                      </td>
                      <td className="px-6 py-4 font-semibold text-amber-600">
                        {material.scrap_percent}%
                      </td>
                      <td className="px-6 py-4 text-slate-600">
                        {material.lead_time_days} days
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex gap-2">
                          <button
                            onClick={() => {
                              setSelectedMaterial(material);
                              setShowEditModal(true);
                            }}
                            className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
                          >
                            <Edit2 size={14} className="text-slate-400" />
                          </button>
                          <button
                            onClick={() => handleDelete(material.id)}
                            className="p-2 hover:bg-red-50 rounded-lg transition-colors"
                          >
                            <Trash2 size={14} className="text-red-400" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <MaterialFormModal
          title="Create New Material"
          onSubmit={handleCreate}
          onClose={() => setShowCreateModal(false)}
        />
      )}

      {/* Edit Modal */}
      {showEditModal && selectedMaterial && (
        <MaterialFormModal
          title="Edit Material"
          initialData={selectedMaterial}
          onSubmit={handleUpdate}
          onClose={() => {
            setShowEditModal(false);
            setSelectedMaterial(null);
          }}
        />
      )}
    </div>
  );
}

function StatCard({ label, value, color }) {
  const colorClasses = {
    indigo: 'from-indigo-600 to-blue-600',
    slate: 'from-slate-600 to-slate-700',
    blue: 'from-blue-600 to-indigo-600',
    emerald: 'from-emerald-600 to-teal-600',
  };

  return (
    <div className={`bg-gradient-to-br ${colorClasses[color]} rounded-2xl p-6 text-white shadow-lg`}>
      <div className="text-sm font-medium opacity-90 mb-2">{label}</div>
      <div className="text-3xl font-bold">{value}</div>
    </div>
  );
}

function MaterialFormModal({ title, initialData, onSubmit, onClose }) {
  const [formData, setFormData] = useState({
    code: initialData?.code || '',
    name: initialData?.name || '',
    material_type: initialData?.material_type || 'RM',
    category: initialData?.category || '',
    base_uom: initialData?.base_uom || 'KG',
    standard_cost: initialData?.standard_cost || 0,
    scrap_percent: initialData?.scrap_percent || 0,
    lead_time_days: initialData?.lead_time_days || 0,
    image_url: initialData?.image_url || '',
    notes: initialData?.notes || '',
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <Modal isOpen={true} onClose={onClose} title={title} size="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Material Code <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={formData.code}
              onChange={(e) => setFormData({ ...formData, code: e.target.value })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
              placeholder="RM-PP001"
              required
              disabled={!!initialData}
            />
            <p className="text-xs text-slate-500 mt-1">Format: RM-XXX, SF-XXX, or FG-XXX</p>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Material Type <span className="text-red-500">*</span>
            </label>
            <select
              value={formData.material_type}
              onChange={(e) => setFormData({ ...formData, material_type: e.target.value })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
              required
            >
              <option value="RM">Raw Material</option>
              <option value="SF">Semi-Finished</option>
              <option value="FG">Finished Good</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-2">
            Material Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            placeholder="PP Homopolymer"
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Category</label>
            <input
              type="text"
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
              placeholder="Polymers"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Base UOM <span className="text-red-500">*</span>
            </label>
            <select
              value={formData.base_uom}
              onChange={(e) => setFormData({ ...formData, base_uom: e.target.value })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
              required
            >
              <option value="KG">KG</option>
              <option value="Meter">Meter</option>
              <option value="NOS">NOS</option>
              <option value="Liter">Liter</option>
              <option value="MT">MT</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Standard Cost (₹)
            </label>
            <input
              type="number"
              step="0.01"
              value={formData.standard_cost}
              onChange={(e) => setFormData({ ...formData, standard_cost: parseFloat(e.target.value) })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Scrap %
            </label>
            <input
              type="number"
              step="0.1"
              value={formData.scrap_percent}
              onChange={(e) => setFormData({ ...formData, scrap_percent: parseFloat(e.target.value) })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Lead Time (days)
            </label>
            <input
              type="number"
              value={formData.lead_time_days}
              onChange={(e) => setFormData({ ...formData, lead_time_days: parseInt(e.target.value) })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-2">Image URL</label>
          <input
            type="text"
            value={formData.image_url}
            onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            placeholder="https://..."
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-2">Notes</label>
          <textarea
            rows={3}
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex gap-3 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-4 py-3 border border-slate-300 rounded-xl text-sm font-semibold hover:bg-slate-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="flex-1 px-4 py-3 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-xl text-sm font-semibold shadow-lg hover:shadow-xl transition-all"
          >
            {initialData ? 'Update Material' : 'Create Material'}
          </button>
        </div>
      </form>
    </Modal>
  );
}