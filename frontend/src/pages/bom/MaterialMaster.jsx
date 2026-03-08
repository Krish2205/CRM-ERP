import { useState, useEffect } from 'react';
import { Package, Plus, Edit2, Trash2, Search, ChevronDown, ChevronRight } from 'lucide-react';
import { useMaterials } from '../../hooks/useMaterials';
import Modal from '../../components/shared/Modal';
import StatusBadge from '../../components/shared/StatusBadge';
import { formatCurrency } from '../../utils/formatters';
import { bomService } from '../../services/bomService';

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
      // Create the material first
      const newMaterial = await createMaterial(materialData);
      
      // If material has components (SF or FG), auto-create BOM
      if ((materialData.material_type === 'SF' || materialData.material_type === 'FG') 
          && materialData.components && materialData.components.length > 0) {
        
        try {
          // Auto-create BOM with the components
          const bomData = {
            material_id: newMaterial.id,
            output_qty: 1.0,
            output_uom: newMaterial.base_uom,
            process_scrap_notes: materialData.notes || null,
            components: materialData.components.map(c => ({
              component_id: c.id,
              quantity: c.quantity,
              uom: c.uom,
              scrap_percent: 0,
              is_optional: false,
              notes: null
            }))
          };
          
          await bomService.createBOM(bomData);
          alert('✅ Material and BOM created successfully!');
        } catch (bomError) {
          console.error('BOM creation failed:', bomError);
          alert('⚠️ Material created, but BOM creation failed: ' + bomError.message);
        }
      }
      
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

        {/* Materials Table with Hierarchy */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          {loading ? (
            <div className="p-16 text-center text-slate-500">
              <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              Loading materials...
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredMaterials.length === 0 ? (
                <div className="p-8 text-center text-slate-500">No materials found</div>
              ) : (
                filteredMaterials.map((material) => (
                  <MaterialRow
                    key={material.id}
                    material={material}
                    allMaterials={materials}
                    onEdit={(m) => {
                      setSelectedMaterial(m);
                      setShowEditModal(true);
                    }}
                    onDelete={handleDelete}
                  />
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <MaterialFormModal
          title="Create New Material"
          allMaterials={materials}
          onSubmit={handleCreate}
          onClose={() => setShowCreateModal(false)}
        />
      )}

      {/* Edit Modal */}
      {showEditModal && selectedMaterial && (
        <MaterialFormModal
          title="Edit Material"
          initialData={selectedMaterial}
          allMaterials={materials}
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

// Material Row with Expandable Components
function MaterialRow({ material, allMaterials, onEdit, onDelete }) {
  const [expanded, setExpanded] = useState(false);
  
  // Get components for this material (mock - will be from BOM in real implementation)
  const hasComponents = material.material_type !== 'RM';

  return (
    <div>
      <div className="flex items-center hover:bg-slate-50 transition-colors">
        {/* Expand/Collapse Button */}
        <div className="px-4 py-4 w-12">
          {hasComponents && (
            <button
              onClick={() => setExpanded(!expanded)}
              className="text-slate-400 hover:text-slate-600 transition-colors"
            >
              {expanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
            </button>
          )}
        </div>

        {/* Material Info */}
        <div className="flex-1 grid grid-cols-8 gap-4 px-2 py-4">
          <div className="font-mono font-semibold text-indigo-600">
            {material.code}
          </div>
          <div className="col-span-2 font-semibold text-slate-900">
            {material.name}
          </div>
          <div>
            <StatusBadge status={material.material_type} />
          </div>
          <div className="text-slate-600 text-sm">
            {material.category || '—'}
          </div>
          <div className="text-slate-600">{material.base_uom}</div>
          <div className="font-mono font-bold text-emerald-600">
            {formatCurrency(material.standard_cost)}
          </div>
          <div className="flex gap-2 justify-end pr-4">
            <button
              onClick={() => onEdit(material)}
              className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <Edit2 size={14} className="text-slate-400" />
            </button>
            <button
              onClick={() => onDelete(material.id)}
              className="p-2 hover:bg-red-50 rounded-lg transition-colors"
            >
              <Trash2 size={14} className="text-red-400" />
            </button>
          </div>
        </div>
      </div>

      {/* Expanded Components (will show BOM components) */}
      {expanded && hasComponents && (
        <div className="bg-slate-50 border-t border-slate-200 px-16 py-4">
          <p className="text-sm text-slate-500 italic">
            Components will be shown here after BOM configuration
          </p>
        </div>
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

function MaterialFormModal({ title, initialData, allMaterials, onSubmit, onClose }) {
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
    components: initialData?.components || [],
  });

  const [showComponentSelector, setShowComponentSelector] = useState(false);

  // Get available components based on material type
  const availableComponents = allMaterials.filter(m => {
    if (formData.material_type === 'SF') return m.material_type === 'RM';
    if (formData.material_type === 'FG') return m.material_type === 'SF' || m.material_type === 'RM';
    return false;
  });

  const addComponent = (component) => {
    if (!formData.components.find(c => c.id === component.id)) {
      setFormData({
        ...formData,
        components: [...formData.components, { ...component, quantity: 1, uom: component.base_uom }]
      });
    }
  };

  const removeComponent = (componentId) => {
    setFormData({
      ...formData,
      components: formData.components.filter(c => c.id !== componentId)
    });
  };

  const updateComponentQty = (componentId, quantity) => {
    setFormData({
      ...formData,
      components: formData.components.map(c =>
        c.id === componentId ? { ...c, quantity: parseFloat(quantity) } : c
      )
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <Modal isOpen={true} onClose={onClose} title={title} size="xl">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Basic Info */}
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
              placeholder="RM-PP001, SF-FILM001, FG-BAG001"
              required
              disabled={!!initialData}
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Material Type <span className="text-red-500">*</span>
            </label>
            <select
              value={formData.material_type}
              onChange={(e) => setFormData({ ...formData, material_type: e.target.value, components: [] })}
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
            placeholder="PP Homopolymer, BOPP Film, Laminated Bag"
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
              placeholder="Polymers, Films, Bags"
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
            <label className="block text-sm font-semibold text-slate-700 mb-2">Standard Cost (₹)</label>
            <input
              type="number"
              step="0.01"
              value={formData.standard_cost}
              onChange={(e) => setFormData({ ...formData, standard_cost: parseFloat(e.target.value) })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Scrap %</label>
            <input
              type="number"
              step="0.1"
              value={formData.scrap_percent}
              onChange={(e) => setFormData({ ...formData, scrap_percent: parseFloat(e.target.value) })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Lead Time (days)</label>
            <input
              type="number"
              value={formData.lead_time_days}
              onChange={(e) => setFormData({ ...formData, lead_time_days: parseInt(e.target.value) })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Components Section - Only for SF and FG */}
        {(formData.material_type === 'SF' || formData.material_type === 'FG') && (
          <div className="border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between mb-3">
              <label className="text-sm font-semibold text-slate-700 uppercase tracking-wider">
                Components Required {formData.material_type === 'SF' ? '(Raw Materials)' : '(Semi-Finished/Raw Materials)'}
              </label>
              <button
                type="button"
                onClick={() => setShowComponentSelector(true)}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
              >
                <Plus size={14} /> Add Component
              </button>
            </div>

            {formData.components.length === 0 ? (
              <div className="bg-slate-50 rounded-xl p-6 text-center text-sm text-slate-500">
                No components added yet. Click "Add Component" to select materials.
              </div>
            ) : (
              <div className="space-y-2">
                {formData.components.map((comp) => (
                  <div key={comp.id} className="flex items-center gap-3 bg-slate-50 p-3 rounded-xl">
                    <div className="flex-1">
                      <div className="font-semibold text-slate-900">{comp.name}</div>
                      <div className="text-xs text-slate-500">{comp.code}</div>
                    </div>
                    <input
                      type="number"
                      step="0.001"
                      value={comp.quantity}
                      onChange={(e) => updateComponentQty(comp.id, e.target.value)}
                      className="w-24 px-3 py-2 border border-slate-300 rounded-lg text-sm"
                      placeholder="Qty"
                    />
                    <span className="text-sm text-slate-600">{comp.uom}</span>
                    <button
                      type="button"
                      onClick={() => removeComponent(comp.id)}
                      className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Component Selector Modal */}
            {showComponentSelector && (
              <Modal isOpen={true} onClose={() => setShowComponentSelector(false)} title="Select Components" size="md">
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {availableComponents.length === 0 ? (
                    <p className="text-center text-slate-500 py-8">
                      No materials available. Create {formData.material_type === 'SF' ? 'Raw Materials' : 'Semi-Finished or Raw Materials'} first.
                    </p>
                  ) : (
                    availableComponents.map((mat) => (
                      <button
                        key={mat.id}
                        type="button"
                        onClick={() => {
                          addComponent(mat);
                          setShowComponentSelector(false);
                        }}
                        className="w-full flex items-center justify-between p-3 border border-slate-200 rounded-xl hover:bg-indigo-50 hover:border-indigo-300 transition-colors text-left"
                        disabled={formData.components.find(c => c.id === mat.id)}
                      >
                        <div>
                          <div className="font-semibold text-slate-900">{mat.name}</div>
                          <div className="text-xs text-slate-500">{mat.code} • {mat.material_type}</div>
                        </div>
                        <StatusBadge status={mat.material_type} />
                      </button>
                    ))
                  )}
                </div>
              </Modal>
            )}
          </div>
        )}

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-2">Notes</label>
          <textarea
            rows={2}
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