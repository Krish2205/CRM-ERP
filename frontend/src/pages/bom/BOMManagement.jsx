import { useState, useEffect } from 'react';
import { Layers, Plus, Eye, Edit2, Trash2, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useMaterials } from '../../hooks/useMaterials';
import { bomService } from '../../services/bomService';
import Modal from '../../components/shared/Modal';
import StatusBadge from '../../components/shared/StatusBadge';
import { formatCurrency } from '../../utils/formatters';

export default function BOMManagement() {
  const navigate = useNavigate();
  const { materials: finishedGoods, loading } = useMaterials('FG');
  const [searchTerm, setSearchTerm] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);

  const filteredGoods = finishedGoods.filter(fg =>
    fg.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    fg.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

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
              <p className="text-slate-500 text-sm">Multi-level BOM configuration & management</p>
            </div>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all flex items-center gap-2"
          >
            <Plus size={16} /> Create BOM
          </button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search finished goods..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          />
        </div>

        {/* BOM Cards Grid */}
        {loading ? (
          <div className="text-center py-16">
            <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-slate-500">Loading finished goods...</p>
          </div>
        ) : filteredGoods.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-2xl border border-slate-200">
            <Package size={48} className="mx-auto text-slate-300 mb-4" />
            <p className="text-slate-500">No finished goods found</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredGoods.map((fg) => (
              <BOMCard
                key={fg.id}
                finishedGood={fg}
                onClick={() => navigate(`/bom/${fg.id}`)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Create BOM Modal */}
      {showCreateModal && (
        <CreateBOMModal
          onClose={() => setShowCreateModal(false)}
          onSuccess={(bomId) => {
            setShowCreateModal(false);
            navigate(`/bom/${bomId}`);
          }}
        />
      )}
    </div>
  );
}

function BOMCard({ finishedGood, onClick }) {
  return (
    <div
      onClick={onClick}
      className="bg-white rounded-2xl border border-slate-200 p-6 hover:shadow-xl hover:border-indigo-300 transition-all cursor-pointer group"
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
            {finishedGood.code}
          </p>
          <h3 className="text-lg font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
            {finishedGood.name}
          </h3>
        </div>
        <StatusBadge status="FG" />
      </div>

      {/* Image */}
      {finishedGood.image_url && (
        <div className="mb-4 rounded-xl overflow-hidden border border-slate-200">
          <img
            src={finishedGood.image_url}
            alt={finishedGood.name}
            className="w-full h-32 object-cover"
          />
        </div>
      )}

      {/* Details */}
      <div className="space-y-2 mb-4">
        <div className="flex justify-between text-sm">
          <span className="text-slate-500">Base UOM:</span>
          <span className="font-semibold text-slate-900">{finishedGood.base_uom}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-slate-500">Standard Cost:</span>
          <span className="font-mono font-bold text-emerald-600">
            {formatCurrency(finishedGood.standard_cost)}
          </span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-slate-500">BOM Status:</span>
          <span className={`font-semibold ${finishedGood.has_bom ? 'text-emerald-600' : 'text-amber-600'}`}>
            {finishedGood.has_bom ? 'Configured' : 'Not Configured'}
          </span>
        </div>
      </div>

      {/* Action */}
      <button className="w-full px-4 py-2.5 bg-gradient-to-r from-slate-100 to-slate-50 hover:from-indigo-600 hover:to-blue-600 text-slate-900 hover:text-white rounded-xl font-semibold transition-all flex items-center justify-center gap-2 group-hover:shadow-lg">
        <Eye size={16} /> View BOM Tree
      </button>
    </div>
  );
}

function CreateBOMModal({ onClose, onSuccess }) {
  const { materials: allMaterials } = useMaterials();
  const [formData, setFormData] = useState({
    material_id: '',
    output_qty: 1.0,
    output_uom: '',
    process_scrap_notes: '',
    components: [{ component_id: '', quantity: 1, uom: 'KG', scrap_percent: 0 }],
    layer_composition: [],
  });

  const finishedGoods = allMaterials.filter(m => m.material_type === 'FG');
  const components = allMaterials.filter(m => m.material_type !== 'FG');

  const addComponent = () => {
    setFormData({
      ...formData,
      components: [...formData.components, { component_id: '', quantity: 1, uom: 'KG', scrap_percent: 0 }]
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
      const result = await bomService.createBOM(formData);
      onSuccess(result.id);
    } catch (error) {
      alert('Error creating BOM: ' + error.message);
    }
  };

  return (
    <Modal isOpen={true} onClose={onClose} title="Create BOM" size="xl">
      <form onSubmit={handleSubmit} className="space-y-6">
        
        {/* Basic Info */}
        <div className="grid grid-cols-3 gap-4">
          <div className="col-span-2">
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Finished Good <span className="text-red-500">*</span>
            </label>
            <select
              value={formData.material_id}
              onChange={(e) => setFormData({ ...formData, material_id: e.target.value })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
              required
            >
              <option value="">Select Finished Good</option>
              {finishedGoods.map(fg => (
                <option key={fg.id} value={fg.id}>{fg.code} - {fg.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Output Qty</label>
            <input
              type="number"
              step="0.01"
              value={formData.output_qty}
              onChange={(e) => setFormData({ ...formData, output_qty: parseFloat(e.target.value) })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Components */}
        <div className="border-t border-slate-200 pt-6">
          <div className="flex items-center justify-between mb-4">
            <label className="text-sm font-semibold text-slate-700 uppercase tracking-wider">
              BOM Components <span className="text-red-500">*</span>
            </label>
            <button
              type="button"
              onClick={addComponent}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
            >
              <Plus size={14} /> Add Component
            </button>
          </div>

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
                    {components.map(c => (
                      <option key={c.id} value={c.id}>{c.code} - {c.name}</option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2">
                  <input
                    type="number"
                    step="0.001"
                    placeholder="Qty"
                    value={comp.quantity}
                    onChange={(e) => updateComponent(idx, 'quantity', parseFloat(e.target.value))}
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
                    onChange={(e) => updateComponent(idx, 'scrap_percent', parseFloat(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div className="col-span-1 flex items-center justify-center">
                  {formData.components.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeComponent(idx)}
                      className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Process Scrap Notes */}
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-2">
            Process Scrap Notes
          </label>
          <textarea
            rows={2}
            value={formData.process_scrap_notes}
            onChange={(e) => setFormData({ ...formData, process_scrap_notes: e.target.value })}
            placeholder="e.g., 2-3% edge trim, startup loss"
            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* Actions */}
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
            className="flex-1 px-4 py-3 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-xl text-sm font-semibold shadow-lg hover:shadow-xl transition-all"
          >
            Create BOM
          </button>
        </div>
      </form>
    </Modal>
  );
}