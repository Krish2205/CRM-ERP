import { useState } from 'react';
import { Layers, Plus, Package, CheckCircle, Clock, AlertCircle, Trash2 } from 'lucide-react';
import { useMaterials } from '../../hooks/useMaterials';
import { bomService } from '../../services/bomService';
import Modal from '../../components/shared/Modal';
import StatusBadge from '../../components/shared/StatusBadge';
import { formatCurrency } from '../../utils/formatters';

export default function BOMManagement() {
  const { materials: finishedGoods, loading, error } = useMaterials('FG');
  const [showCreateModal, setShowCreateModal] = useState(false);

  console.log('BOMManagement - State:', { finishedGoods, loading, error });

  const handleBOMCreated = (materialId) => {
    setShowCreateModal(false);
    window.location.href = `/bom/${materialId}`;
  };

  // ERROR STATE
  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border-2 border-red-200 p-8 max-w-md text-center">
          <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
            <AlertCircle size={32} className="text-red-600" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">Error Loading BOMs</h2>
          <p className="text-slate-600 mb-4">{error.message || 'Failed to load Bill of Materials'}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  // LOADING STATE
  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-500">Loading Bill of Materials...</p>
        </div>
      </div>
    );
  }

  // EMPTY STATE - NO MATERIALS
  if (!finishedGoods || finishedGoods.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50 p-6">
        <div className="max-w-7xl mx-auto">
          
          {/* Header */}
          <div className="flex items-center gap-3 mb-8">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 flex items-center justify-center shadow-lg">
              <Layers size={24} className="text-white" />
            </div>
            <div>
              <h1 className="text-4xl font-bold text-slate-900">Bill of Materials</h1>
              <p className="text-slate-500 text-sm">Multi-level BOM management</p>
            </div>
          </div>

          {/* Empty State Card */}
          <div className="bg-white rounded-2xl border-2 border-dashed border-slate-300 p-16 text-center">
            <div className="max-w-md mx-auto">
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-indigo-100 to-blue-100 flex items-center justify-center mx-auto mb-6">
                <Layers size={40} className="text-indigo-600" />
              </div>
              
              <h2 className="text-2xl font-bold text-slate-900 mb-3">
                No Finished Goods Found
              </h2>
              
              <p className="text-slate-600 mb-8">
                You need to create finished goods first before you can manage Bill of Materials.
                <br />
                Start by creating your material hierarchy: Raw Materials → Semi-Finished → Finished Goods
              </p>

              <div className="flex flex-col gap-3">
                
                  < a href="/materials"
                  className="px-6 py-3 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all inline-flex items-center justify-center gap-2"
                >
                  <Package size={18} />
                  Go to Materials Master
                </a>
                
                <div className="text-sm text-slate-500">
                  Or follow these steps:
                </div>
              </div>

              {/* Step-by-step guide */}
              <div className="mt-8 bg-slate-50 rounded-xl p-6 text-left">
                <div className="text-sm font-semibold text-slate-700 uppercase tracking-wider mb-4">
                  Quick Start Guide
                </div>
                
                <div className="space-y-4">
                  <div className="flex gap-3">
                    <div className="w-8 h-8 rounded-full bg-amber-500 text-white flex items-center justify-center font-bold text-sm flex-shrink-0">
                      1
                    </div>
                    <div>
                      <div className="font-semibold text-slate-900">Create Raw Materials</div>
                      <div className="text-xs text-slate-600">e.g., Polypropylene, Masterbatch, Additives</div>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <div className="w-8 h-8 rounded-full bg-violet-500 text-white flex items-center justify-center font-bold text-sm flex-shrink-0">
                      2
                    </div>
                    <div>
                      <div className="font-semibold text-slate-900">Create Semi-Finished Materials</div>
                      <div className="text-xs text-slate-600">Add raw materials as components (e.g., BOPP Film)</div>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold text-sm flex-shrink-0">
                      3
                    </div>
                    <div>
                      <div className="font-semibold text-slate-900">Create Finished Goods</div>
                      <div className="text-xs text-slate-600">Add semi-finished materials as components</div>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <div className="w-8 h-8 rounded-full bg-indigo-500 text-white flex items-center justify-center font-bold text-sm flex-shrink-0">
                      4
                    </div>
                    <div>
                      <div className="font-semibold text-slate-900">BOM Auto-Created!</div>
                      <div className="text-xs text-slate-600">View your multi-level BOM here</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Navigate to BOM details
  const handleBOMCardClick = async (material) => {
    try {
      const bom = await bomService.getBOMByMaterialId(material.id);
      if (bom) {
        window.location.href = `/bom/${bom.id}`;
      } else {
        alert(`No BOM found for ${material.name}. Create one first.`);
      }
    } catch (err) {
      console.error('Error loading BOM:', err);
      alert('Error loading BOM. Please try again.');
    }
  };

  // NORMAL STATE - HAS MATERIALS
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 flex items-center justify-center shadow-lg">
              <Layers size={24} className="text-white" />
            </div>
            <div>
              <h1 className="text-4xl font-bold text-slate-900">Bill of Materials</h1>
              <p className="text-slate-500 text-sm">Multi-level BOM management for {finishedGoods.length} products</p>
            </div>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all flex items-center gap-2"
          >
            <Plus size={16} /> Create BOM
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-4 gap-4">
          <StatCard 
            label="Total BOMs" 
            value={finishedGoods.length} 
            icon={Layers}
            color="indigo" 
          />
          <StatCard 
            label="Active BOMs" 
            value={finishedGoods.length}
            icon={CheckCircle}
            color="emerald" 
          />
          <StatCard 
            label="Draft BOMs" 
            value={0}
            icon={Clock}
            color="amber" 
          />
          <StatCard 
            label="Under Review" 
            value={0}
            icon={AlertCircle}
            color="blue" 
          />
        </div>

        {/* BOM Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {finishedGoods.map((fg) => (
            <BOMCard
              key={fg.id}
              material={fg}
              onClick={() => handleBOMCardClick(fg)}
            />
          ))}
        </div>
      </div>

      {/* Create BOM Modal */}
      {showCreateModal && (
        <CreateBOMModal
          onClose={() => setShowCreateModal(false)}
          onSuccess={handleBOMCreated}
        />
      )}
    </div>
  );
}

// Stat Card Component
function StatCard({ label, value, icon: Icon, color }) {
  const colorClasses = {
    indigo: 'from-indigo-600 to-blue-600',
    emerald: 'from-emerald-600 to-teal-600',
    amber: 'from-amber-600 to-orange-600',
    blue: 'from-blue-600 to-indigo-600',
  };

  return (
    <div className={`bg-gradient-to-br ${colorClasses[color]} rounded-2xl p-6 text-white shadow-lg`}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium opacity-90">{label}</span>
        <Icon size={20} />
      </div>
      <div className="text-3xl font-bold">{value}</div>
    </div>
  );
}

// BOM Card Component
function BOMCard({ material, onClick }) {
  return (
    <div
      onClick={onClick}
      className="bg-white rounded-2xl border border-slate-200 p-6 hover:shadow-lg transition-all cursor-pointer group"
    >
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <h3 className="text-lg font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
            {material.name}
          </h3>
          <p className="text-sm text-slate-500">{material.code}</p>
        </div>
        <StatusBadge status={material.material_type} />
      </div>

      <div className="space-y-2">
        <div className="flex justify-between text-sm">
          <span className="text-slate-600">Standard Cost</span>
          <span className="font-mono font-bold text-slate-900">
            {formatCurrency(material.standard_cost || 0)}
          </span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-slate-600">Base UOM</span>
          <span className="font-semibold text-slate-700">{material.base_uom}</span>
        </div>
      </div>

      <div className="mt-4 pt-4 border-t border-slate-200">
        <div className="text-xs text-slate-500 text-center">
          Click to view BOM details
        </div>
      </div>
    </div>
  );
}

// Create BOM Modal Component
function CreateBOMModal({ onClose, onSuccess }) {
  const { materials: allMaterials } = useMaterials();
  const [formData, setFormData] = useState({
    material_id: '',
    output_qty: 1.0,
    output_uom: '',
    process_scrap_notes: '',
    components: [],
  });
  const [selectedMaterialType, setSelectedMaterialType] = useState('');

  const finishedGoods = (allMaterials || []).filter(m => m.material_type === 'FG');
  
  const getAvailableComponents = () => {
    if (selectedMaterialType === 'FG') {
      return (allMaterials || []).filter(m => m.material_type === 'SF');
    } else if (selectedMaterialType === 'SF') {
      return (allMaterials || []).filter(m => m.material_type === 'RM' || m.material_type === 'SF');
    }
    return [];
  };

  const availableComponents = getAvailableComponents();

  const handleMaterialChange = (materialId) => {
    const material = finishedGoods.find(fg => fg.id === parseInt(materialId));
    setFormData({
      ...formData,
      material_id: materialId,
      output_uom: material?.base_uom || 'KG',
      components: []
    });
    setSelectedMaterialType(material?.material_type || '');
  };

  const addComponent = () => {
    setFormData({
      ...formData,
      components: [
        ...formData.components,
        { component_id: '', quantity: 1, uom: 'KG', scrap_percent: 0 }
      ]
    });
  };

  const removeComponent = (index) => {
    setFormData({
      ...formData,
      components: formData.components.filter((_, i) => i !== index)
    });
  };

  const updateComponent = (index, field, value) => {
    const updated = [...formData.components];
    updated[index][field] = value;
    setFormData({ ...formData, components: updated });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      if (!formData.material_id) {
        alert('Please select a finished good');
        return;
      }

      if (formData.components.length === 0) {
        alert('Please add at least one component');
        return;
      }

      const hasInvalidComponents = formData.components.some(c => !c.component_id);
      if (hasInvalidComponents) {
        alert('Please select all components');
        return;
      }

      const cleanedData = {
        material_id: parseInt(formData.material_id),
        output_qty: parseFloat(formData.output_qty),
        output_uom: formData.output_uom || null,
        process_scrap_notes: formData.process_scrap_notes || null,
        components: formData.components.map(c => ({
          component_id: parseInt(c.component_id),
          quantity: parseFloat(c.quantity),
          uom: c.uom,
          scrap_percent: parseFloat(c.scrap_percent) || 0,
          is_optional: false,
          notes: null
        }))
      };

      const result = await bomService.createBOM(cleanedData);
      onSuccess(result.material_id);
      
    } catch (error) {
      console.error('BOM creation error:', error);
      alert('Error creating BOM: ' + (error.response?.data?.detail || error.message));
    }
  };

  return (
    <Modal isOpen={true} onClose={onClose} title="Create Bill of Materials" size="xl">
      <form onSubmit={handleSubmit} className="space-y-6">
        
        <div className="bg-indigo-50 border-2 border-indigo-200 rounded-xl p-4">
          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-2">
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Finished Good <span className="text-red-500">*</span>
              </label>
              <select
                value={formData.material_id}
                onChange={(e) => handleMaterialChange(e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
                required
              >
                <option value="">Select Finished Good</option>
                {finishedGoods.map(fg => (
                  <option key={fg.id} value={fg.id}>{fg.code} - {fg.name}</option>
                ))}
              </select>
              {selectedMaterialType === 'FG' && (
                <p className="text-xs text-indigo-600 mt-1">
                  ℹ️ You can only add Semi-Finished materials as components
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">Output Qty</label>
              <input
                type="number"
                step="0.01"
                value={formData.output_qty}
                onChange={(e) => setFormData({ ...formData, output_qty: e.target.value })}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
                required
              />
            </div>
          </div>
        </div>

        <div className="border-t border-slate-200 pt-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <label className="text-sm font-semibold text-slate-700 uppercase tracking-wider">
                BOM Components <span className="text-red-500">*</span>
              </label>
              <p className="text-xs text-slate-500 mt-1">
                Select semi-finished materials that make up this finished good
              </p>
            </div>
            <button
              type="button"
              onClick={addComponent}
              disabled={!formData.material_id}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Plus size={14} /> Add Component
            </button>
          </div>

          {!formData.material_id ? (
            <div className="bg-slate-50 rounded-xl p-6 text-center text-sm text-slate-500">
              Please select a finished good first
            </div>
          ) : formData.components.length === 0 ? (
            <div className="bg-slate-50 rounded-xl p-6 text-center text-sm text-slate-500">
              No components added. Click "Add Component" to start building the BOM.
            </div>
          ) : (
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {formData.components.map((comp, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <div className="col-span-5">
                    <select
                      value={comp.component_id}
                      onChange={(e) => updateComponent(idx, 'component_id', e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                      required
                    >
                      <option value="">Select Component</option>
                      {availableComponents.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.code} - {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-2">
                    <input
                      type="number"
                      step="0.001"
                      placeholder="Quantity"
                      value={comp.quantity}
                      onChange={(e) => updateComponent(idx, 'quantity', e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                      required
                    />
                  </div>
                  <div className="col-span-2">
                    <select
                      value={comp.uom}
                      onChange={(e) => updateComponent(idx, 'uom', e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    >
                      <option value="KG">KG</option>
                      <option value="Meter">Meter</option>
                      <option value="NOS">NOS</option>
                      <option value="Liter">Liter</option>
                    </select>
                  </div>
                  <div className="col-span-2">
                    <input
                      type="number"
                      step="0.1"
                      placeholder="Scrap %"
                      value={comp.scrap_percent}
                      onChange={(e) => updateComponent(idx, 'scrap_percent', e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                  <div className="col-span-1 flex items-center justify-center">
                    <button
                      type="button"
                      onClick={() => removeComponent(idx)}
                      className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-2">
            Process Scrap Notes
          </label>
          <textarea
            rows={2}
            value={formData.process_scrap_notes}
            onChange={(e) => setFormData({ ...formData, process_scrap_notes: e.target.value })}
            placeholder="e.g., 2-3% edge trim during assembly, 1% startup loss"
            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex gap-3 pt-4 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-4 py-3 border border-slate-300 rounded-xl text-sm font-semibold hover:bg-slate-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={formData.components.length === 0 || !formData.material_id}
            className="flex-1 px-4 py-3 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-xl text-sm font-semibold shadow-lg hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Create BOM
          </button>
        </div>
      </form>
    </Modal>
  );
}