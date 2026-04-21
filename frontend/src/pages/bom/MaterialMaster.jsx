import { useState, useEffect } from 'react';
import api from '../../services/api';
import { Package, Plus, Edit2, Trash2, Search, Filter, Layers, Box, Zap, RotateCcw, Archive } from 'lucide-react';
import { useMaterials } from '../../hooks/useMaterials';
import Modal from '../../components/shared/Modal';
import StatusBadge from '../../components/shared/StatusBadge';
import { formatCurrency } from '../../utils/formatters';

export default function MaterialMaster() {
  const [filterType, setFilterType] = useState('ALL');
  const { materials, loading, error, createMaterial, updateMaterial, deleteMaterial, restoreMaterial, refresh } = useMaterials(filterType === 'ALL' ? null : filterType);
  
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedMaterial, setSelectedMaterial] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  const filteredMaterials = (materials || []).filter(m =>
    m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    m.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleCreate = async (materialData) => {
    try {
      const materialPayload = { ...materialData, is_configurable: materialData.material_type === 'FG' };
      await createMaterial(materialPayload);
      await refresh();
      setShowCreateModal(false);
    } catch (error) {
      alert('❌ Registry Error: ' + (error.response?.data?.detail || error.message));
    }
  };

  const handleUpdate = async (materialData) => {
    try {
      await updateMaterial(selectedMaterial.id, materialData);
      setShowEditModal(false);
      setSelectedMaterial(null);
      await refresh();
    } catch (error) {
      alert('❌ Update Failure: ' + (error.response?.data?.detail || error.message));
    }
  };

  const handleDelete = async (materialId, permanent = false) => {
    const msg = permanent 
      ? "Permanently purge this SKU? This will remove all associated registry data and is irreversible."
      : "Archive this material? It will be hidden from configuration flows but preserved in history.";
    if (!confirm(msg)) return;
    try {
      await deleteMaterial(materialId, permanent);
    } catch (error) {
      alert('Registry Error: ' + (error.response?.data?.detail || error.message));
    }
  };

  const handleRestore = async (materialId) => {
    try {
      await restoreMaterial(materialId);
    } catch (error) {
      alert('Recovery Failure: ' + error.message);
    }
  };

  return (
    <div className="min-h-screen bg-[#fcfcfc] text-slate-900 font-sans antialiased p-6">
      <div className="max-w-[1680px] mx-auto">
        
        {/* Condensed Header */}
        <div className="flex items-center justify-between mb-8 border-b border-slate-100 pb-6">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 bg-slate-900 rounded-xl flex items-center justify-center text-white shadow-lg shadow-slate-200">
               <Package size={20} />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900">Material Master</h1>
              <p className="text-[11px] text-slate-500 font-medium">Registry & Inventory Control Matrix</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="relative group">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
              <input
                type="text"
                placeholder="SKU, Name, Category..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 pr-4 h-10 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:ring-4 focus:ring-indigo-50 focus:border-indigo-200 outline-none w-72 transition-all shadow-sm"
              />
            </div>
            <button
              onClick={() => setShowCreateModal(true)}
              className="h-10 px-5 bg-indigo-600 text-white rounded-xl text-[11px] font-bold uppercase tracking-wider hover:bg-indigo-700 active:scale-95 transition-all flex items-center gap-2 shadow-lg shadow-indigo-100"
            >
              <Plus size={16} strokeWidth={3} />
              Register SKU
            </button>
          </div>
        </div>

        {/* Tailored Analytics Bar */}
        <div className="grid grid-cols-4 gap-6 mb-10">
          <StatCard label="Total Registry" value={materials.filter(m => m.is_active).length} sub="Active" icon={<Package className="text-slate-500" size={16}/>} accent="slate" />
          <StatCard label="Raw Materials" value={materials.filter(m => m.is_active && m.material_type === 'RM').length} sub="Input" icon={<Zap className="text-amber-500" size={16}/>} accent="amber" />
          <StatCard label="Semi-Finished" value={materials.filter(m => m.is_active && m.material_type === 'SF').length} sub="Assembly" icon={<Layers className="text-indigo-500" size={16}/>} accent="indigo" />
          <StatCard label="Finished Goods" value={materials.filter(m => m.is_active && m.material_type === 'FG').length} sub="Dispatch" icon={<Box className="text-emerald-500" size={16}/>} accent="emerald" />
        </div>

        {/* Sophisticated Data View */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-[0_4px_20px_rgba(0,0,0,0.02)] overflow-hidden">
          <div className="bg-slate-50/50 border-b border-slate-100 px-6 py-4 flex items-center justify-between">
            <div className="flex bg-white p-1 rounded-xl border border-slate-200 shadow-sm gap-1">
              {[
                { id: 'ALL', label: 'All records', color: 'slate' },
                { id: 'RM', label: 'Raw (RM)', color: 'amber' },
                { id: 'SF', label: 'Semi (SF)', color: 'indigo' },
                { id: 'FG', label: 'Final (FG)', color: 'emerald' }
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setFilterType(t.id)}
                  className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                    filterType === t.id 
                      ? `bg-slate-900 text-white shadow-md` 
                      : `text-slate-400 hover:text-slate-600 hover:bg-slate-50`
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-4">
               <span className="text-[10px] font-black text-slate-300 uppercase tracking-[0.2em]">Matrix Depth: {filteredMaterials.length} Items</span>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[calc(100vh-340px)] overflow-y-auto custom-scrollbar">
            <table className="w-full text-left border-collapse table-fixed">
              <thead className="sticky top-0 bg-white shadow-[0_1px_0_rgba(0,0,0,0.03)] z-10">
                <tr>
                  <th className="w-[12%] px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">SKU Node</th>
                  <th className="w-[30%] px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Nomenclature</th>
                  <th className="w-[10%] px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] text-center">Class</th>
                  <th className="w-[12%] px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] text-right">Standard Value</th>
                  <th className="w-[8%] px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] text-center">Unit</th>
                  <th className="w-[18%] px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Technical Data</th>
                  <th className="w-[10%] px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] text-right pr-12">Registry</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {loading ? (
                  <tr>
                    <td colSpan="7" className="py-24 text-center">
                      <div className="w-8 h-8 border-[3px] border-slate-100 border-t-indigo-500 rounded-full animate-spin mx-auto mb-4" />
                      <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.4em]">Querying Registry...</p>
                    </td>
                  </tr>
                ) : filteredMaterials.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="py-24 text-center opacity-40 italic text-slate-400 text-xs">No active records match parameters.</td>
                  </tr>
                ) : (
                  filteredMaterials.map((material) => (
                    <tr 
                      key={material.id} 
                      className={`group transition-all ${
                        material.is_active 
                          ? "hover:bg-slate-50/80" 
                          : "bg-slate-50/50 opacity-60 grayscale select-none"
                      }`}
                    >
                      <td className="px-8 py-4 text-[11px] font-black text-indigo-600/70 font-mono tracking-tight bg-indigo-50/5 group-hover:bg-indigo-50/30 transition-colors">{material.code}</td>
                      <td className="px-8 py-4">
                        <div className="truncate text-xs font-bold text-slate-700 leading-tight" title={material.name}>{material.name}</div>
                        <div className="text-[9px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">{material.category || 'General'}</div>
                      </td>
                      <td className="px-8 py-4 text-center">
                        <span className={`px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest border transition-all ${
                          material.material_type === 'RM' ? 'bg-amber-50 text-amber-600 border-amber-100' : 
                          material.material_type === 'SF' ? 'bg-indigo-50 text-indigo-600 border-indigo-100' : 
                          'bg-emerald-50 text-emerald-600 border-emerald-100'
                        }`}>
                          {material.material_type}
                        </span>
                      </td>
                      <td className="px-8 py-4 text-right text-xs font-black text-slate-900 tabular-nums">{formatCurrency(material.standard_cost)}</td>
                      <td className="px-8 py-4 text-center text-[10px] font-black text-slate-400 uppercase">{material.base_uom}</td>
                      <td className="px-8 py-4 overflow-hidden">
                        <div className="flex gap-2 truncate">
                          {material.material_type === 'FG' ? (
                             material.characteristic_class_id && <span className="text-[9px] font-black text-slate-400 bg-slate-50 px-2 py-1 rounded-md border border-slate-100 uppercase tracking-tighter">CL_{material.characteristic_class_id}</span>
                          ) : (
                            material.characteristic && <span className="text-[9px] font-black text-slate-500/60 bg-white px-2 py-1 rounded-md border border-slate-200 uppercase tracking-tighter">{material.characteristic}: {material.characteristic_value}</span>
                          )}
                        </div>
                      </td>
                      <td className="px-8 py-4 text-right pr-12">
                        <div className="flex items-center justify-end gap-2.5">
                          <button 
                            onClick={() => { setSelectedMaterial(material); setShowEditModal(true); }} 
                            disabled={!material.is_active}
                            className="w-8 h-8 flex items-center justify-center bg-indigo-50/50 text-indigo-500 hover:bg-indigo-600 hover:text-white rounded-lg transition-all duration-300 shadow-sm shadow-indigo-100 hover:shadow-indigo-200 group/btn disabled:opacity-30" 
                            title="Edit SKU"
                          >
                            <Edit2 size={12} strokeWidth={2.5} className="transition-transform group-hover/btn:scale-110" />
                          </button>
                          
                          {material.is_active ? (
                            <button 
                              onClick={() => handleDelete(material.id, false)} 
                              className="w-8 h-8 flex items-center justify-center bg-slate-50 text-slate-500 hover:bg-slate-900 hover:text-white rounded-lg transition-all duration-300 shadow-sm group/arc" 
                              title="Archive SKU"
                            >
                              <Archive size={12} strokeWidth={2.5} className="transition-transform group-hover/arc:scale-110" />
                            </button>
                          ) : (
                            <button 
                              onClick={() => handleRestore(material.id)} 
                              className="w-8 h-8 flex items-center justify-center bg-emerald-50 text-emerald-600 hover:bg-emerald-600 hover:text-white rounded-lg transition-all duration-300 shadow-sm group/res" 
                              title="Recover SKU"
                            >
                              <RotateCcw size={12} strokeWidth={2.5} className="transition-transform group-hover/res:scale-110" />
                            </button>
                          )}

                          <button 
                            onClick={() => handleDelete(material.id, true)} 
                            className="w-8 h-8 flex items-center justify-center bg-rose-50/50 text-rose-500 hover:bg-rose-600 hover:text-white rounded-lg transition-all duration-300 shadow-sm shadow-rose-100 hover:shadow-rose-200 group/del" 
                            title="Permanent Purge"
                          >
                            <Trash2 size={12} strokeWidth={2.5} className="transition-transform group-hover/del:scale-110" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {showCreateModal && (
        <FormModal
          title="Registry Entry: New Material"
          onSubmit={handleCreate}
          onClose={() => setShowCreateModal(false)}
        />
      )}

      {showEditModal && selectedMaterial && (
        <FormModal
          title={`Update Registry: ${selectedMaterial.code}`}
          initialData={selectedMaterial}
          onSubmit={handleUpdate}
          onClose={() => { setShowEditModal(false); setSelectedMaterial(null); }}
        />
      )}
    </div>
  );
}

function StatCard({ label, value, sub, icon, accent }) {
  const accents = {
    slate: 'border-slate-200 group-hover:border-slate-400',
    amber: 'border-amber-100 group-hover:border-amber-300 bg-amber-50/30',
    indigo: 'border-indigo-100 group-hover:border-indigo-300 bg-indigo-50/30',
    emerald: 'border-emerald-100 group-hover:border-emerald-300 bg-emerald-50/30'
  };

  return (
    <div className={`relative bg-white border rounded-2xl p-5 shadow-sm transition-all duration-500 group overflow-hidden ${accents[accent]}`}>
      <div className="flex items-start justify-between relative z-10">
        <div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{label}</p>
          <div className="flex items-baseline gap-2 mt-2">
            <p className="text-2xl font-black text-slate-900 tabular-nums">{value}</p>
            <span className="text-[9px] font-black text-slate-300 uppercase tracking-widest">{sub}</span>
          </div>
        </div>
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center bg-white border shadow-sm transition-transform group-hover:scale-110 ${accents[accent]}`}>
          {icon}
        </div>
      </div>
      <div className="absolute right-[-10%] bottom-[-20%] w-24 h-24 bg-slate-50 rounded-full opacity-0 group-hover:opacity-100 group-hover:scale-150 transition-all duration-700"></div>
    </div>
  );
}

function FormModal({ title, initialData, onSubmit, onClose }) {
  const [formData, setFormData] = useState({
    code: initialData?.code || '',
    name: initialData?.name || '',
    material_type: initialData?.material_type || 'RM',
    category: initialData?.category || '',
    base_uom: initialData?.base_uom || 'KG',
    standard_cost: initialData?.standard_cost || 0,
    scrap_percent: initialData?.scrap_percent || 0,
    notes: initialData?.notes || '',
  });

  return (
    <Modal isOpen={true} onClose={onClose} title={title} size="md">
      <form onSubmit={(e) => { e.preventDefault(); onSubmit(formData); }} className="p-8 space-y-8 bg-white">
        <div className="grid grid-cols-2 gap-8">
          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">SKU Unique ID</label>
            <input
              type="text"
              value={formData.code}
              onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
              className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-xl text-xs font-black text-slate-900 outline-none focus:ring-4 focus:ring-indigo-50 focus:border-indigo-200 focus:bg-white transition-all shadow-inner"
              required
              placeholder="SKU-XXXXX"
              disabled={!!initialData}
            />
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">Process class</label>
            <select
              value={formData.material_type}
              onChange={(e) => setFormData({ ...formData, material_type: e.target.value })}
              className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-xl text-xs font-black text-slate-900 outline-none cursor-pointer hover:border-slate-300 transition-colors"
            >
              <option value="RM">Raw Material (INPUT)</option>
              <option value="SF">Semi-Finished (PROCESS)</option>
              <option value="FG">Finished Good (OUTPUT)</option>
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">Technical Nomenclature</label>
          <input
            type="text"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:ring-4 focus:ring-indigo-50 focus:border-indigo-200 focus:bg-white transition-all shadow-inner"
            required
            placeholder="Search-ready description..."
          />
        </div>

        <div className="grid grid-cols-2 gap-8">
          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">Standard Valuation</label>
            <div className="relative group">
               <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">₹</span>
               <input
                 type="number"
                 value={formData.standard_cost}
                 onChange={(e) => setFormData({ ...formData, standard_cost: parseFloat(e.target.value) })}
                 className="w-full h-12 pl-8 pr-4 bg-slate-50 border border-slate-200 rounded-xl text-xs font-black text-slate-900 outline-none focus:ring-4 focus:ring-indigo-50 tabular-nums"
               />
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">Measurement Unit</label>
            <select
              value={formData.base_uom}
              onChange={(e) => setFormData({ ...formData, base_uom: e.target.value })}
              className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-xl text-xs font-black outline-none"
            >
              <option>KG</option><option>Meter</option><option>NOS</option><option>Liter</option><option>MT</option>
            </select>
          </div>
        </div>

        <div className="flex gap-4 pt-6">
          <button type="button" onClick={onClose} className="flex-1 h-12 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 hover:text-slate-900 hover:bg-slate-50 transition-all">Dismiss</button>
          <button type="submit" className="flex-1 h-12 bg-indigo-600 text-white rounded-xl text-[10px] font-black uppercase tracking-[0.2em] hover:bg-indigo-700 active:scale-95 transition-all shadow-lg shadow-indigo-100">
            {initialData ? 'Sync changes' : 'Initialize SKU'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
