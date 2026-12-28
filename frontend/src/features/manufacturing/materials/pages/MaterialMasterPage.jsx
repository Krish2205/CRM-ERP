import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '@/shared/api/httpClient.js';
import { Package, Plus, Edit2, Trash2, Search, Filter, Layers, Box, Zap, RotateCcw, Archive, ChevronRight } from 'lucide-react';
import { useMaterials } from '@/features/manufacturing/materials/hooks/useMaterials.js';
import Modal from '@/shared/ui/overlay/Modal.jsx';
import StatusBadge from '@/shared/ui/feedback/StatusBadge.jsx';
import { formatCurrency } from '@/shared/lib/formatters.js';
import { confirmAction, showError } from '@/shared/lib/errors.js';
import AccentStatCard from '@/shared/ui/cards/AccentStatCard.jsx';
import Skeleton from '@/shared/ui/feedback/Skeleton.jsx';
import EmptyState from '@/shared/ui/feedback/EmptyState.jsx';
import { GridTableContainer, GridTableHeader, GridTableTh, GridTableTbody, GridTableTr, GridTableTd } from '@/shared/design/EnterpriseGrid.jsx';

export default function MaterialMasterPage() {
  const [searchParams] = useSearchParams();
  const [filterType, setFilterType] = useState('ALL');
  const { materials, loading, createMaterial, updateMaterial, deleteMaterial, restoreMaterial, refresh } = useMaterials(filterType === 'ALL' ? null : filterType);
  
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedMaterial, setSelectedMaterial] = useState(null);

  const [availableCharacteristics, setAvailableCharacteristics] = useState([]);
  const [characteristicClasses, setCharacteristicClasses] = useState([]);

  useEffect(() => {
    const loadConfig = async () => {
      try {
        const [charsRes, classesRes] = await Promise.all([
          api.get('/config/characteristics'),
          api.get('/config/characteristic-classes')
        ]);
        setAvailableCharacteristics(charsRes.data || []);
        setCharacteristicClasses(classesRes.data || []);
      } catch (err) {
        console.error('Failed to load configuration:', err);
      }
    };
    loadConfig();
  }, []);
  const [searchTerm, setSearchTerm] = useState(() => new URLSearchParams(window.location.search).get('search') || '');
  useEffect(() => { if (searchParams.has('search')) setSearchTerm(searchParams.get('search') || ''); }, [searchParams]);

  const filteredMaterials = (materials || []).filter(m =>
    m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    m.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleCreate = async (materialData) => {
    try {
      const materialPayload = { ...materialData };
      await createMaterial(materialPayload);
      await refresh();
      setShowCreateModal(false);
    } catch (error) {
      showError(error, 'Registry error while creating material');
    }
  };

  const handleUpdate = async (materialData) => {
    try {
      await updateMaterial(selectedMaterial.id, materialData);
      setShowEditModal(false);
      setSelectedMaterial(null);
      await refresh();
    } catch (error) {
      showError(error, 'Update failed for this material');
    }
  };

  const handleDelete = async (materialId, permanent = false) => {
    const msg = permanent 
      ? "Permanently purge this material? This will remove all associated registry data and is irreversible."
      : "Archive this material? It will be hidden from configuration flows but preserved in history.";
    if (!(await confirmAction(msg))) return;
    try {
      await deleteMaterial(materialId, permanent);
    } catch (error) {
      showError(error, 'Registry error while deleting material');
    }
  };

  const handleRestore = async (materialId) => {
    try {
      await restoreMaterial(materialId);
    } catch (error) {
      showError(error, 'Recovery failed for this material');
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col text-slate-900 font-sans antialiased">
      <div className="max-w-[1680px] mx-auto w-full flex-1 flex flex-col min-h-0">
        
        {/* Condensed Header */}
        <div className="flex items-center justify-between mb-8 border-b border-slate-100 pb-6 shrink-0">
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
                placeholder="Material, Name, Category..."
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
              Register Material
            </button>
          </div>
        </div>

        {/* Tailored Analytics Bar */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 mb-6 shrink-0">
          <AccentStatCard label="Total Registry" value={materials.filter(m => m.is_active).length} sub="Active" icon={<Package className="text-slate-500" size={16}/>} accent="slate" />
          <AccentStatCard label="Raw Materials" value={materials.filter(m => m.is_active && m.material_type === 'RM').length} sub="Input" icon={<Zap className="text-amber-500" size={16}/>} accent="amber" />
          <AccentStatCard label="Semi-Finished" value={materials.filter(m => m.is_active && m.material_type === 'SF').length} sub="Assembly" icon={<Layers className="text-indigo-500" size={16}/>} accent="indigo" />
          <AccentStatCard label="Finished Goods" value={materials.filter(m => m.is_active && m.material_type === 'FG').length} sub="Dispatch" icon={<Box className="text-emerald-500" size={16}/>} accent="emerald" />
        </div>

        {/* Sophisticated Data View */}
        <div className="bg-white border border-slate-200 rounded-lg shadow-[0_4px_20px_rgba(0,0,0,0.02)] overflow-hidden flex-1 min-h-0 flex flex-col">
          <div className="bg-sunken/60 border-b border-line px-4 py-3 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex flex-wrap bg-surface p-1 rounded-full border border-line gap-1" role="group" aria-label="Filter materials by type">
              {[
                { id: 'ALL', label: 'All records' },
                { id: 'RM', label: 'Raw (RM)' },
                { id: 'SF', label: 'Semi (SF)' },
                { id: 'FG', label: 'Final (FG)' }
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={filterType === t.id}
                  onClick={() => setFilterType(t.id)}
                  className={`px-3.5 py-1.5 rounded-full text-label font-medium transition-colors cursor-pointer ${
                    filterType === t.id
                      ? 'bg-ink text-white'
                      : 'text-ink-muted hover:text-ink hover:bg-sunken'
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

          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
            <GridTableContainer className="border-0">
              <GridTableHeader>
                <GridTableTh className="w-[12%]">Material Code</GridTableTh>
              <GridTableTh className="w-[30%]">Nomenclature</GridTableTh>
              <GridTableTh className="w-[10%] text-center">Type</GridTableTh>
              <GridTableTh className="w-[12%] text-right">Standard Value</GridTableTh>
              <GridTableTh className="w-[8%] text-center">Unit</GridTableTh>
              <GridTableTh className="w-[18%]">Technical Data</GridTableTh>
              <GridTableTh className="w-[10%] text-right pr-12">Registry</GridTableTh>
            </GridTableHeader>
            <GridTableTbody>
              {loading ? (
                [...Array(5)].map((_, i) => (
                  <tr key={i} aria-busy="true">
                    <td colSpan="7" className="px-4 py-2.5">
                      <Skeleton className="h-6 w-full" />
                    </td>
                  </tr>
                ))
              ) : filteredMaterials.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-6 py-10">
                    <EmptyState icon={Package} message="No active records match parameters." />
                  </td>
                </tr>
              ) : (
                filteredMaterials.map((material) => (
                  <GridTableTr 
                    key={material.id} 
                    isActive={material.is_active}
                  >
                    <GridTableTd className="text-[11px] font-black text-indigo-600/70 font-mono tracking-tight bg-indigo-50/5 group-hover:bg-indigo-50/30 transition-colors">{material.code}</GridTableTd>
                    <GridTableTd>
                      <div className="truncate text-xs font-bold text-slate-700 leading-tight" title={material.name}>{material.name}</div>
                      <div className="text-[9px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">{material.category || 'General'}</div>
                    </GridTableTd>
                    <GridTableTd className="text-center">
                      <span className={`px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest border transition-all ${
                        material.material_type === 'RM' ? 'bg-amber-50 text-amber-600 border-amber-100' : 
                        material.material_type === 'SF' ? 'bg-indigo-50 text-indigo-600 border-indigo-100' : 
                        'bg-emerald-50 text-emerald-600 border-emerald-100'
                      }`}>
                        {material.material_type}
                      </span>
                    </GridTableTd>
                    <GridTableTd className="text-right font-black text-slate-900 tabular-nums">
                      {material.material_type === 'FG' ? formatCurrency(material.standard_cost) : <span className="text-slate-400 font-normal">N/A</span>}
                    </GridTableTd>
                    <GridTableTd className="text-center text-[10px] font-black text-slate-400 uppercase">{material.base_uom}</GridTableTd>
                    <GridTableTd>
                      <div className="flex flex-wrap gap-1.5 max-w-[320px]">
                        {material.characteristic_values && material.characteristic_values.length > 0 ? (
                          material.characteristic_values.map(cv => (
                            <div key={cv.id} className="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-100 px-2 py-0.5 rounded-md transition-all hover:bg-white hover:border-indigo-100 group/tag">
                              <span className="text-[8px] font-black text-slate-400 uppercase tracking-tighter opacity-70">{cv.characteristic.name}</span>
                              <span className="text-[9px] font-black text-slate-700 uppercase tracking-tight">{cv.value.value}</span>
                            </div>
                          ))
                        ) : (
                          <span className="text-[8px] font-black text-slate-300 uppercase tracking-[0.2em] italic ml-1">Unassigned</span>
                        )}
                        {material.is_configurable && (
                          <div className="inline-flex items-center gap-1 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-md shadow-sm shadow-indigo-50 animate-pulse">
                            <Layers size={8} className="text-indigo-600" />
                            <span className="text-[8px] font-black text-indigo-600 uppercase tracking-widest">Configurable</span>
                          </div>
                        )}
                      </div>
                    </GridTableTd>
                    <GridTableTd className="text-right pr-12">
                      <div className="flex items-center justify-end gap-2.5">
                        <button 
                          onClick={() => { setSelectedMaterial(material); setShowEditModal(true); }} 
                          disabled={!material.is_active}
                          className="w-8 h-8 flex items-center justify-center bg-indigo-50/50 text-indigo-500 hover:bg-indigo-600 hover:text-white rounded-lg transition-all duration-300 shadow-sm shadow-indigo-100 hover:shadow-indigo-200 group/btn disabled:opacity-30" 
                          title="Edit Material"
                        >
                          <Edit2 size={12} strokeWidth={2.5} className="transition-transform group-hover/btn:scale-110" />
                        </button>
                        
                        {material.is_active ? (
                          <button 
                            onClick={() => handleDelete(material.id, false)} 
                            className="w-8 h-8 flex items-center justify-center bg-slate-50 text-slate-500 hover:bg-slate-900 hover:text-white rounded-lg transition-all duration-300 shadow-sm group/arc" 
                            title="Archive Material"
                          >
                            <Archive size={12} strokeWidth={2.5} className="transition-transform group-hover/arc:scale-110" />
                          </button>
                        ) : (
                          <button 
                            onClick={() => handleRestore(material.id)} 
                            className="w-8 h-8 flex items-center justify-center bg-emerald-50 text-emerald-600 hover:bg-emerald-600 hover:text-white rounded-lg transition-all duration-300 shadow-sm group/res" 
                            title="Recover Material"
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
                    </GridTableTd>
                  </GridTableTr>
                ))
              )}
            </GridTableTbody>
          </GridTableContainer>
          </div>
        </div>
      </div>

      {showCreateModal && (
        <FormModal
          title="Registry Entry: New Material (V4)"
          availableCharacteristics={availableCharacteristics}
          characteristicClasses={characteristicClasses}
          onSubmit={handleCreate}
          onClose={() => setShowCreateModal(false)}
        />
      )}

      {showEditModal && selectedMaterial && (
        <FormModal
          title={`Update Registry: ${selectedMaterial.code}`}
          initialData={selectedMaterial}
          availableCharacteristics={availableCharacteristics}
          characteristicClasses={characteristicClasses}
          onSubmit={handleUpdate}
          onClose={() => { setShowEditModal(false); setSelectedMaterial(null); }}
        />
      )}
    </div>
  );
}

function FormModal({ title, initialData, availableCharacteristics, characteristicClasses, onSubmit, onClose }) {
  const [formData, setFormData] = useState({
    code: initialData?.code || '',
    name: initialData?.name || '',
    material_type: initialData?.material_type || 'RM',
    category: initialData?.category || '',
    base_uom: initialData?.base_uom || 'KG',
    standard_cost: initialData?.standard_cost?.toString() || '0',
    scrap_percent: initialData?.scrap_percent || 0,
    notes: initialData?.notes || '',
    is_configurable: initialData?.is_configurable || false,
    characteristic_class_id: initialData?.characteristic_class_id || '',
    characteristic_assignments:
      (initialData?.characteristic_values?.length
        ? initialData.characteristic_values.map(cv => ({
            characteristic_id: cv.characteristic.id,
            value_id: cv.value.id
          }))
        : [{ characteristic_id: '', value_id: '' }])
  });
  const handleAddCharacteristic = () => {
    setFormData({
      ...formData,
      characteristic_assignments: [
        ...formData.characteristic_assignments,
        { characteristic_id: '', value_id: '' }
      ]
    });
  };

  const handleRemoveCharacteristic = (index) => {
    const newAssignments = [...formData.characteristic_assignments];
    newAssignments.splice(index, 1);
    setFormData({ ...formData, characteristic_assignments: newAssignments });
  };

  const handleAssignmentChange = (index, field, value) => {
    const newAssignments = [...formData.characteristic_assignments];
    newAssignments[index][field] = value ? Number(value) : '';
    
    // Reset value if characteristic changes
    if (field === 'characteristic_id') {
      newAssignments[index].value_id = '';
    }
    
    setFormData({ ...formData, characteristic_assignments: newAssignments });
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title={title}
      subtitle={initialData ? `Operational ID: ${initialData.code}` : "Operational material registration"}
      size="lg"
      contentPaddingClass="p-0"
      contentClassName="bg-slate-50/70"
    >
      <div className="p-6 max-w-3xl mx-auto">
        <form 
          onSubmit={(e) => { 
            e.preventDefault(); 
            const cleanAssignments = [];
            const seenPairs = new Set();

            for (const assignment of formData.characteristic_assignments || []) {
              const characteristicId = Number(assignment.characteristic_id);
              const valueId = Number(assignment.value_id);
              if (!characteristicId || !valueId) continue;
              const pairKey = `${characteristicId}:${valueId}`;
              if (seenPairs.has(pairKey)) continue;
              seenPairs.add(pairKey);
              cleanAssignments.push({
                characteristic_id: characteristicId,
                value_id: valueId
              });
            }

            const submissionData = {
              ...formData,
              standard_cost: formData.material_type === 'FG' ? (parseFloat(formData.standard_cost) || 0) : 0.0,
              characteristic_assignments: cleanAssignments
            };
            onSubmit(submissionData); 
          }} 
          className="bg-white border border-slate-200/80 rounded-xl p-8 shadow-sm space-y-6 max-h-[80vh] overflow-y-auto custom-scrollbar"
        >
        <div className="grid grid-cols-2 gap-8">
          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">Material Code</label>
            <input
              type="text"
              value={formData.code}
              onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
              className="input-field font-black"
              required
              placeholder="MAT-XXXXX"
              disabled={!!initialData}
            />
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">Material Type</label>
            <select
              value={formData.material_type}
              onChange={(e) => setFormData({
                ...formData,
                material_type: e.target.value,
                is_configurable: e.target.value === 'FG',
              })}
              className="input-field cursor-pointer font-black"
            >
              <option value="RM">Raw (RM)</option>
              <option value="SF">Semi (SF)</option>
              <option value="FG">Final (FG)</option>
            </select>
          </div>
        </div>

        {/* ── Technical Dimensions (RM/SF only) ── */}
        {formData.material_type !== 'FG' && (
          <div className="card-premium !p-6 space-y-6">
            <div className="flex items-center gap-2.5 px-1">
              <div className="w-1.5 h-6 bg-indigo-600 rounded-full"></div>
              <h3 className="text-[10px] font-black text-slate-900 uppercase tracking-[0.2em]">Technical Dimensions</h3>
            </div>
            
            <div className="space-y-4">
              {formData.characteristic_assignments.map((assignment, index) => {
                const selectedCharacteristic = availableCharacteristics.find(
                  c => c.id === Number(assignment.characteristic_id)
                );

                return (
                  <div key={index} className="grid grid-cols-12 gap-3 items-end">
                    <div className="col-span-5 space-y-2">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">
                        Characteristic
                      </label>
                      <select
                        value={assignment.characteristic_id || ''}
                        onChange={(e) => handleAssignmentChange(index, 'characteristic_id', e.target.value)}
                        className="input-field bg-white shadow-sm"
                      >
                        <option value="">SELECT CHARACTERISTIC...</option>
                        {availableCharacteristics.map(char => (
                          <option key={char.id} value={char.id}>
                            {char.code} - {char.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-span-5 space-y-2">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">
                        Assigned Value
                      </label>
                      <select
                        value={assignment.value_id || ''}
                        onChange={(e) => handleAssignmentChange(index, 'value_id', e.target.value)}
                        disabled={!assignment.characteristic_id}
                        className="input-field bg-white shadow-sm disabled:opacity-50"
                      >
                        <option value="">SELECT VALUE...</option>
                        {selectedCharacteristic?.values?.map(val => (
                          <option key={val.id} value={val.id}>{val.value}</option>
                        ))}
                      </select>
                    </div>

                    <div className="col-span-2 flex items-end justify-end gap-2 pb-1">
                      {formData.characteristic_assignments.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveCharacteristic(index)}
                          className="w-9 h-9 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 flex items-center justify-center transition-colors"
                          title="Remove characteristic"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={handleAddCharacteristic}
                className="btn-secondary w-full flex items-center justify-center gap-2"
              >
                <Plus size={14} /> Add Another Characteristic
              </button>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">Description</label>
          <input
            type="text"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className="input-field"
            placeholder="Search-ready description (optional)..."
          />
        </div>
        {/* ── Configuration (For Finished Goods) ── */}
        {formData.material_type === 'FG' && (
          <div className="space-y-4 bg-indigo-50/30 border border-indigo-100/80 p-6 rounded-xl shadow-sm">
            <div className="flex items-center gap-2.5">
              <div className="w-1.5 h-6 bg-indigo-600 rounded-full"></div>
              <label className="text-[10px] font-black text-slate-800 uppercase tracking-[0.2em]">Configuration Class (Required for FG)</label>
            </div>
            <select
              value={formData.characteristic_class_id}
              onChange={(e) => setFormData({ ...formData, characteristic_class_id: e.target.value ? Number(e.target.value) : '' })}
              className="w-full h-12 px-4 bg-white border border-slate-200 rounded-xl text-xs font-black text-slate-900 outline-none cursor-pointer focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 transition-all shadow-sm"
              required
            >
              <option value="">SELECT CHARACTERISTIC CLASS...</option>
              {characteristicClasses.map(klass => (
                <option key={klass.id} value={klass.id}>{klass.name} ({klass.code})</option>
              ))}
            </select>
          </div>
        )}



        {/* ── Financial & Logistic Metrics ── */}
        <div className="grid grid-cols-2 gap-8 pt-4 border-t border-slate-100">
          <div className="space-y-2.5 group/cost">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">
              Material Cost {formData.material_type !== 'FG' && "(FG Only)"}
            </label>
            <div className="relative">
               <div className={`absolute left-4 top-1/2 -translate-y-1/2 w-6 h-6 bg-slate-900 rounded-lg flex items-center justify-center text-white text-[10px] font-black z-10 transition-transform group-hover/cost:scale-110 shadow-lg shadow-slate-200 ${formData.material_type !== 'FG' ? 'opacity-40' : ''}`}>₹</div>
               <input
                 type="text"
                 value={formData.material_type === 'FG' ? formData.standard_cost : '0'}
                 onChange={(e) => setFormData({ ...formData, standard_cost: e.target.value })}
                 className="input-field pl-14 font-black tabular-nums disabled:bg-slate-50 disabled:text-slate-400 disabled:border-slate-100"
                 disabled={formData.material_type !== 'FG'}
               />
            </div>
          </div>
          <div className="space-y-2.5">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Measurement Unit</label>
            <div className="relative">
              <select
                value={formData.base_uom}
                onChange={(e) => setFormData({ ...formData, base_uom: e.target.value })}
                className="input-field cursor-pointer font-black"
              >
                <option>KG</option><option>Meter</option><option>NOS</option><option>Liter</option><option>MT</option>
              </select>
              <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                <ChevronRight size={16} strokeWidth={3} className="rotate-90" />
              </div>
            </div>
          </div>
        </div>

        <div className="flex gap-4 pt-6 border-t border-slate-100 items-center justify-end">
          <button type="button" onClick={onClose} className="px-6 h-12 border border-slate-200 rounded-lg text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 hover:bg-slate-50 transition-all">Dismiss</button>
          <button 
            type="submit" 
            className="px-8 h-12 bg-indigo-600 text-white rounded-lg text-[10px] font-black uppercase tracking-[0.2em] shadow-lg shadow-indigo-100 hover:bg-indigo-700 active:scale-95 transition-all"
          >
            {initialData ? 'Sync Changes' : 'Initialize Material'}
          </button>
        </div>
      </form>
      </div>
    </Modal>
  );
}
