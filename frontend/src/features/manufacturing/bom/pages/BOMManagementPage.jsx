import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, X, Layers, Package, Loader, AlertCircle, ChevronLeft, Edit2, Trash2, ChevronRight, Maximize2, Search } from 'lucide-react';
import api from '@/shared/api/httpClient.js';
import BOMTreeView from '@/features/manufacturing/bom/components/BOMTreeView.jsx';
import { AddAssemblyModal, AddComponentModal } from '@/features/manufacturing/bom/components/AddAssemblyModal.jsx';
import Modal from '@/shared/ui/overlay/Modal.jsx';
import AccentStatCard from '@/shared/ui/cards/AccentStatCard.jsx';
import { confirmAction } from '@/shared/lib/errors.js';
import { GridTableContainer, GridTableHeader, GridTableTh, GridTableTbody, GridTableTr, GridTableTd } from '@/shared/design/EnterpriseGrid.jsx';

export default function BOMManagementPage() {
  // BOM Selection & List
  const [boms, setBoms] = useState([]);
  const [selectedBOM, setSelectedBOM] = useState(null);
  const [bomTree, setBomTree] = useState(null);
  const [loadingBoms, setLoadingBoms] = useState(true);
  const [showFullScreen, setShowFullScreen] = useState(false);
  const [searchTerm, setSearchTerm] = useState(() => new URLSearchParams(window.location.search).get('search') || '');
  
  // Finished Goods for BOM creation
  const [finishedGoods, setFinishedGoods] = useState([]);
  const [loadingFG, setLoadingFG] = useState(false);
  
  // UI State
  const [showCreateBOMModal, setShowCreateBOMModal] = useState(false);
  const [showAddAssemblyModal, setShowAddAssemblyModal] = useState(false);
  const [showAddComponentModal, setShowAddComponentModal] = useState(false);
  const [showEditItemModal, setShowEditItemModal] = useState(false);
  const [selectedParentId, setSelectedParentId] = useState(null);
  const [selectedParentName, setSelectedParentName] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [editItemData, setEditItemData] = useState({});
  
  // Form Data
  const [bomFormData, setBomFormData] = useState({
    finished_good_id: '',
    bom_name: ''
  });
  
  const [allCharacteristics, setAllCharacteristics] = useState([]);
  const [, setLoadingChars] = useState(false);
  
  const [, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [searchParams] = useSearchParams();

  // Load BOMs on mount
  useEffect(() => {
    loadBOMs();
    loadAllCharacteristics();
  }, []);

  useEffect(() => {
    if (searchParams.has('search')) setSearchTerm(searchParams.get('search') || '');
  }, [searchParams]);

  // Auto-open BOM from ?open=<id> query param (e.g. from View BOM in quotations)
  useEffect(() => {
    const openId = searchParams.get('open');
    if (!openId || boms.length === 0) return;
    const targetId = parseInt(openId, 10);
    const match = boms.find(b => b.id === targetId);
    if (match) {
      setSelectedBOM(match.id);
      loadBOMTree(match.id);
      setShowFullScreen(true);
    }
  }, [searchParams, boms]);

  const loadAllCharacteristics = async () => {
    try {
      setLoadingChars(true);
      const response = await api.get('/config/characteristics');
      setAllCharacteristics(response.data || []);
    } catch (err) {
      console.error('Error loading characteristics:', err);
    } finally {
      setLoadingChars(false);
    }
  };

  const loadBOMs = async () => {
    try {
      setLoadingBoms(true);
      const response = await api.get('/bom-items/');
      setBoms(response.data || []);
    } catch (err) {
      console.error('Error loading BOMs:', err);
      setError('Failed to load BOMs');
    } finally {
      setLoadingBoms(false);
    }
  };

  const loadFinishedGoods = async () => {
    try {
      setLoadingFG(true);
      const response = await api.get('/materials?material_type=FG');
      setFinishedGoods(response.data || []);
    } catch (err) {
      console.error('Error loading finished goods:', err);
      setError('Failed to load finished goods');
    } finally {
      setLoadingFG(false);
    }
  };

  const loadBOMTree = async (bomId) => {
    try {
      setLoading(true);
      const response = await api.get(`/bom-items/${bomId}`);
      setBomTree(response.data);
    } catch (err) {
      console.error('Error loading BOM:', err);
      setError('Failed to load BOM');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateBOM = async (e) => {
    e.preventDefault();
    
    if (!bomFormData.finished_good_id) {
      setError('Please select a finished good');
      return;
    }

    try {
      setLoading(true);
      setError('');
      
      const response = await api.post('/bom-items/', {
        finished_good_id: parseInt(bomFormData.finished_good_id),
        bom_name: bomFormData.bom_name || undefined
      });

      const newBOM = response.data;
      setBoms([...boms, newBOM]);
      setSelectedBOM(newBOM.id);
      await loadBOMTree(newBOM.id);
      
      setBomFormData({ finished_good_id: '', bom_name: '' });
      setShowCreateBOMModal(false);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create BOM');
    } finally {
      setLoading(false);
    }
  };

  const handleAddAssembly = async (formData) => {
    try {
      setLoading(true);
      setError('');
      
      await api.post(`/bom-items/${selectedBOM}/assemblies`, {
        item_type: 'ASSEMBLY',
        name: formData.name,
        description: formData.description,
        quantity: formData.quantity,
        characteristic_id: formData.characteristic_id ? parseInt(formData.characteristic_id) : null,
        characteristic_is_optional: Boolean(formData.characteristic_is_optional),
        is_optional: Boolean(formData.is_optional),
        parent_id: selectedParentId || null
      });

      // Reload tree
      await loadBOMTree(selectedBOM);
      setShowAddAssemblyModal(false);
      setSelectedParentId(null);
      setSelectedParentName(null);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to add assembly');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const handleAddComponent = async (formData) => {
    try {
      setLoading(true);
      setError('');
      
      await api.post(`/bom-items/${selectedBOM}/components`, {
        item_type: 'COMPONENT',
        material_id: parseInt(formData.material_id),
        quantity: formData.quantity,
        characteristic_id: formData.characteristic_id ? parseInt(formData.characteristic_id) : null,
        characteristic_is_optional: Boolean(formData.characteristic_is_optional),
        is_optional: Boolean(formData.is_optional),
        parent_id: selectedParentId || null
      });

      // Reload tree
      await loadBOMTree(selectedBOM);
      setShowAddComponentModal(false);
      setSelectedParentId(null);
      setSelectedParentName(null);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to add component');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteItem = async (itemId) => {
    if (!(await confirmAction('Delete this item and all children?'))) return;

    try {
      setLoading(true);
      setError('');
      
      await api.delete(`/bom-items/items/${itemId}`);
      await loadBOMTree(selectedBOM);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to delete item');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteBOM = async (bomId) => {
    const bom = boms.find(b => b.id === bomId);
    // Note: BOMSimple usually doesn't have a 'status' field like BOMHeader, it uses is_active
    const isInactive = bom?.is_active === false;

    const msg = isInactive
      ? 'This specification is already archived. Do you want to PERMANENTLY PURGE it from the database? This will also remove all its sub-assemblies and is required if you want to delete the associated Finished Good.'
      : 'Archive this BOM specification?';
    
    if (!(await confirmAction(msg))) return;

    try {
      setLoading(true);
      setError('');
      
      const url = isInactive ? `/bom-items/${bomId}?permanent=true` : `/bom-items/${bomId}`;
      await api.delete(url);
      await loadBOMs();
      if (selectedBOM === bomId) {
        setSelectedBOM(null);
        setBomTree(null);
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to delete BOM');
    } finally {
      setLoading(false);
    }
  };

  const handleEditItem = async (formData) => {
    try {
      setLoading(true);
      setError('');
      
      await api.put(`/bom-items/items/${editingItem.id}`, {
        quantity: parseFloat(formData.quantity),
        is_optional: Boolean(formData.is_optional),
        notes: formData.notes || null,
        name: formData.name || undefined,
        description: formData.description || undefined,
        characteristic_id: formData.characteristic_id || null,
        characteristic_is_optional: Boolean(formData.characteristic_is_optional)
      });

      // Reload tree
      await loadBOMTree(selectedBOM);
      setShowEditItemModal(false);
      setEditingItem(null);
      setEditItemData({});
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to update item');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const openEditItemModal = (item) => {
    setEditingItem(item);
    setEditItemData({
      quantity: item.quantity,
      is_optional: Boolean(item.is_optional),
      notes: item.notes || item.engineering_notes || '',
      name: item.name || '',
      description: item.description || '',
      characteristic_id: item.characteristic_id || '',
      characteristic_is_optional: Boolean(item.characteristic_is_optional)
    });
    setShowEditItemModal(true);
  };

  const openAddAssemblyModal = (parentId = null, parentName = null) => {
    setSelectedParentId(parentId);
    setSelectedParentName(parentName);
    setShowAddAssemblyModal(true);
  };

  const openAddComponentModal = (parentId = null, parentName = null) => {
    setSelectedParentId(parentId);
    setSelectedParentName(parentName);
    setShowAddComponentModal(true);
  };

  const filteredBoms = boms.filter(bom =>
    bom.bom_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    bom.finished_good_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    bom.finished_good_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const selectedFinishedGood = finishedGoods.find(
    (fg) => String(fg.id) === String(bomFormData.finished_good_id)
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col text-slate-900 font-sans antialiased">
      
      {/* Full Screen BOM View - Kept for functionality but updated styles */}
      {showFullScreen && selectedBOM && bomTree && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-md z-50 overflow-hidden p-6">
          <div className="bg-white rounded-xl w-full h-full flex flex-col max-w-[1600px] mx-auto shadow-lg border border-slate-200">
            {/* Fullscreen Header */}
            <div className="flex items-center justify-between px-8 py-6 border-b border-slate-100">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-100">
                   <Layers size={20} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-xl font-bold tracking-tight text-slate-900">
                      {bomTree.bom_name || 'BOM Specification'}
                    </h2>
                    {searchParams.get('open') && (
                      <span className="px-2 py-0.5 text-[9px] font-black uppercase tracking-wider bg-indigo-600 text-white rounded-md">
                        Linked via Quotation
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 font-medium">
                    {bomTree.finished_good_code} — {bomTree.finished_good_name}
                    {bomTree.finished_good_characteristic_class_code && (
                      <span className="ml-2 px-2 py-0.5 bg-slate-900 text-white rounded-md text-[9px] font-black uppercase tracking-wider">
                        CL_{bomTree.finished_good_characteristic_class_code}
                      </span>
                    )}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowFullScreen(false)}
                className="w-10 h-10 flex items-center justify-center bg-slate-50 hover:bg-slate-900 hover:text-white rounded-xl transition-all group"
              >
                <X size={20} className="transition-transform group-hover:rotate-90" />
              </button>
            </div>

            {/* Fullscreen Content */}
            <div className="flex-1 overflow-y-auto p-8 bg-slate-50">
              {loading ? (
                <div className="h-full flex items-center justify-center">
                   <div className="text-center">
                    <div className="w-8 h-8 border-[3px] border-slate-100 border-t-indigo-500 rounded-full animate-spin mx-auto mb-4" />
                    <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.4em]">Resolving Structure...</p>
                  </div>
                </div>
              ) : (
                <>
                  {/* Action Buttons */}
                  <div className="mb-8 flex gap-3">
                    <button
                      onClick={() => openAddAssemblyModal()}
                      className="h-10 px-5 bg-white border border-slate-200 rounded-xl text-[11px] font-black uppercase tracking-wider text-slate-600 hover:border-slate-900 hover:text-slate-900 transition-all flex items-center gap-2 shadow-sm"
                    >
                      <Plus size={14} strokeWidth={3} /> Add Assembly
                    </button>
                    <button
                      onClick={() => openAddComponentModal()}
                      className="h-10 px-5 bg-indigo-600 text-white rounded-xl text-[11px] font-black uppercase tracking-wider hover:bg-indigo-700 transition-all flex items-center gap-2 shadow-lg shadow-indigo-100"
                    >
                      <Plus size={14} strokeWidth={3} /> Add Component
                    </button>
                  </div>

                  {/* BOM Tree with inherited styles */}
                  <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden p-6">
                    <BOMTreeView
                      items={bomTree.items}
                      onAddAssembly={(parentId) => {
                        const parent = findItemInTree(bomTree.items, parentId);
                        openAddAssemblyModal(parentId, parent?.name);
                      }}
                      onAddComponent={(parentId) => {
                        const parent = findItemInTree(bomTree.items, parentId);
                        openAddComponentModal(parentId, parent?.name);
                      }}
                      onEditItem={openEditItemModal}
                      onDeleteItem={handleDeleteItem}
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="max-w-[1680px] mx-auto w-full flex-1 flex flex-col min-h-0">
        {/* Condensed Header */}
        <div className="flex items-center justify-between mb-8 border-b border-slate-100 pb-6 shrink-0">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 bg-slate-900 rounded-xl flex items-center justify-center text-white shadow-lg shadow-slate-200">
               <Layers size={20} />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900">BOM Management</h1>
              <p className="text-[11px] text-slate-500 font-medium">BOM Specification & Assembly Registry</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="relative group">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
              <input
                type="text"
                placeholder="Search BOMs, Finished Goods..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 pr-4 h-10 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:ring-4 focus:ring-indigo-50 focus:border-indigo-200 outline-none w-72 transition-all shadow-sm"
              />
            </div>
            <button
              onClick={() => { setShowCreateBOMModal(true); loadFinishedGoods(); }}
              className="h-10 px-5 bg-indigo-600 text-white rounded-xl text-[11px] font-bold uppercase tracking-wider hover:bg-indigo-700 active:scale-95 transition-all flex items-center gap-2 shadow-lg shadow-indigo-100"
            >
              <Plus size={16} strokeWidth={3} />
              Create BOM
            </button>
          </div>
        </div>

        {/* Tailored Analytics Bar */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 mb-6 shrink-0">
          <AccentStatCard label="Total BOM Registry" value={boms.length} sub="Configs" icon={<Layers className="text-slate-500" size={16}/>} accent="slate" />
          <AccentStatCard label="Configurable FG" value={new Set(boms.map(b => b.finished_good_id)).size} sub="Products" icon={<Package className="text-indigo-500" size={16}/>} accent="indigo" />
          <AccentStatCard label="Registry Density" value={boms.filter(b => b.finished_good_characteristic_class_code).length} sub="Classified" icon={<AlertCircle className="text-amber-500" size={16}/>} accent="amber" />
          <AccentStatCard label="System Status" value={"Operational"} sub="Active" isText icon={<Package className="text-emerald-500" size={16}/>} accent="emerald" />
        </div>

        {/* Sophisticated Data View */}
        <div className="bg-white border border-slate-200 rounded-lg shadow-[0_4px_20px_rgba(0,0,0,0.02)] overflow-hidden flex-1 min-h-0 flex flex-col">
          <div className="bg-slate-50/50 border-b border-slate-100 px-6 py-4 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
               <span className="text-[10px] font-black text-slate-800 uppercase tracking-[0.2em]">Assembly Matrix</span>
               <div className="h-1 w-1 bg-slate-300 rounded-full" />
               <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Registry Depth: {filteredBoms.length} Specifications</span>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
            <GridTableContainer className="border-0">
              <GridTableHeader>
              <GridTableTh className="w-[30%]">BOM Nomenclature</GridTableTh>
              <GridTableTh className="w-[15%]">Output Code</GridTableTh>
              <GridTableTh className="w-[30%]">Finished Good</GridTableTh>
              <GridTableTh className="w-[12%] text-center">Class</GridTableTh>
              <GridTableTh className="w-[13%] text-right pr-12">Actions</GridTableTh>
            </GridTableHeader>
            <GridTableTbody>
              {loadingBoms ? (
                <tr>
                  <td colSpan="5" className="py-24 text-center">
                    <div className="w-8 h-8 border-[3px] border-slate-100 border-t-indigo-500 rounded-full animate-spin mx-auto mb-4" />
                    <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.4em]">Querying Registry...</p>
                  </td>
                </tr>
              ) : filteredBoms.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-24 text-center opacity-40 italic text-slate-400 text-xs">No active specifications match parameters.</td>
                </tr>
              ) : (
                filteredBoms.map((bom) => (
                  <GridTableTr 
                    key={bom.id} 
                    onClick={() => {
                      setSelectedBOM(bom.id);
                      loadBOMTree(bom.id);
                      setShowFullScreen(true);
                    }}
                  >
                    <GridTableTd>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-400 group-hover:bg-indigo-600 group-hover:text-white transition-all flex items-center justify-center shadow-sm">
                          <Layers size={14} />
                        </div>
                        <div>
                          <div className="truncate text-xs font-bold text-slate-700 leading-tight">{bom.bom_name || `BOM-${bom.id.toString().padStart(5, '0')}`}</div>
                          <div className="text-[9px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Specification v1.0</div>
                        </div>
                      </div>
                    </GridTableTd>
                    <GridTableTd className="text-[11px] font-black text-indigo-600/70 font-mono tracking-tight bg-indigo-50/5 group-hover:bg-indigo-50/30 transition-colors">
                      {bom.finished_good_code}
                    </GridTableTd>
                    <GridTableTd>
                      <div className="truncate text-xs font-bold text-slate-700 leading-tight">{bom.finished_good_name}</div>
                    </GridTableTd>
                    <GridTableTd className="text-center">
                      {bom.finished_good_characteristic_class_code ? (
                        <span className="px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest border border-slate-200 bg-slate-50 text-slate-500">
                          {bom.finished_good_characteristic_class_code}
                        </span>
                      ) : (
                        <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Global</span>
                      )}
                    </GridTableTd>
                    <GridTableTd className="text-right pr-12">
                      <div className="flex items-center justify-end gap-2.5">
                        <button 
                          className="w-8 h-8 flex items-center justify-center bg-indigo-50/50 text-indigo-500 hover:bg-indigo-600 hover:text-white rounded-lg transition-all duration-300 shadow-sm group/btn" 
                          title="Expand BOM"
                        >
                          <Maximize2 size={12} strokeWidth={2.5} className="transition-transform group-hover/btn:scale-110" />
                        </button>
                        
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteBOM(bom.id);
                          }}
                          className="w-8 h-8 flex items-center justify-center bg-rose-50/50 text-rose-500 hover:bg-rose-600 hover:text-white rounded-lg transition-all duration-300 shadow-sm group/del" 
                          title="Purge Specification"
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

      {/* Create BOM Modal */}
      {showCreateBOMModal && (
        <Modal 
          isOpen={true} 
          onClose={() => setShowCreateBOMModal(false)} 
          title="Create BOM Specification" 
          subtitle="Select the finished good and confirm before initializing the BOM"
          size="md"
          contentPaddingClass="p-0"
          contentClassName="bg-slate-50/70"
        >
          <div className="p-6">
            <form onSubmit={handleCreateBOM} className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-sm space-y-6">
              <div className="space-y-2">
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Finished Good</label>
                {loadingFG ? (
                  <div className="w-full h-12 flex items-center justify-center bg-slate-50 border border-slate-200 rounded-xl">
                    <div className="w-5 h-5 border-2 border-slate-200 border-t-indigo-500 rounded-full animate-spin" />
                  </div>
                ) : (
                  <div className="relative">
                    <select
                      value={bomFormData.finished_good_id}
                      onChange={(e) => setBomFormData({ ...bomFormData, finished_good_id: e.target.value })}
                      className="w-full h-12 border rounded-xl px-4 py-2 text-sm transition-all outline-none border-slate-200 focus:ring-4 focus:ring-indigo-50 focus:border-indigo-300 bg-white shadow-sm cursor-pointer appearance-none text-slate-700 font-medium"
                      required
                    >
                      <option value="">-- SELECT FINISHED GOOD --</option>
                      {finishedGoods.map(fg => (
                        <option key={fg.id} value={fg.id}>{fg.code} - {fg.name}</option>
                      ))}
                    </select>
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                      <ChevronRight size={16} strokeWidth={3} className="rotate-90" />
                    </div>
                  </div>
                )}
              </div>

              <div className={`rounded-xl border p-5 transition-all duration-300 ${selectedFinishedGood ? 'border-indigo-100 bg-indigo-50/40 shadow-sm' : 'border-slate-200 bg-slate-50/50'}`}>
                <div className="flex items-center gap-2 mb-3">
                  <div className={`w-1.5 h-4 rounded-full transition-all ${selectedFinishedGood ? 'bg-indigo-600' : 'bg-slate-300'}`}></div>
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Selected Finished Good Info</p>
                </div>
                {selectedFinishedGood ? (
                  <div className="space-y-3">
                    <p className="text-sm font-bold text-slate-800">{selectedFinishedGood.name || 'Unnamed Finished Good'}</p>
                    <div className="grid grid-cols-3 gap-4 text-[10px] font-bold text-slate-500 border-t border-indigo-100/50 pt-2.5">
                      <div>
                        <span className="block text-[8px] font-black text-slate-400 uppercase tracking-wider mb-0.5">Item Code</span>
                        <span className="text-indigo-600 font-mono text-[11px] font-bold bg-white px-2 py-1 rounded border border-indigo-100/50 inline-block">{selectedFinishedGood.code}</span>
                      </div>
                      <div>
                        <span className="block text-[8px] font-black text-slate-400 uppercase tracking-wider mb-0.5">Unit of Measure</span>
                        <span className="text-slate-700 bg-white px-2 py-1 rounded border border-slate-200 inline-block">{selectedFinishedGood.base_uom || 'NA'}</span>
                      </div>
                      <div>
                        <span className="block text-[8px] font-black text-slate-400 uppercase tracking-wider mb-0.5">Material Type</span>
                        <span className="text-slate-700 bg-white px-2 py-1 rounded border border-slate-200 inline-block">{selectedFinishedGood.material_type || 'FG'}</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs italic text-slate-400">No finished good selected yet.</p>
                )}
              </div>

              <div className="space-y-2">
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">BOM Name (Optional)</label>
                <input
                  type="text"
                  value={bomFormData.bom_name}
                  onChange={(e) => setBomFormData({ ...bomFormData, bom_name: e.target.value })}
                  placeholder={selectedFinishedGood ? `${selectedFinishedGood.code} STANDARD` : 'e.g. FG-WOVEN-BAG STANDARD'}
                  className="w-full h-12 border rounded-xl px-4 py-2 text-sm transition-all outline-none border-slate-200 focus:ring-4 focus:ring-indigo-50 focus:border-indigo-300 bg-white shadow-sm text-slate-700 font-medium"
                />
                <p className="text-[10px] text-slate-400 ml-1">If left empty, the system will generate a default BOM name.</p>
              </div>

              <div className="flex gap-4 pt-6 border-t border-slate-100 items-center justify-end">
                <button type="button" onClick={() => setShowCreateBOMModal(false)} className="px-6 h-12 border border-slate-200 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 hover:bg-slate-50 transition-all">Dismiss</button>
                <button
                  type="submit"
                  disabled={!bomFormData.finished_good_id || loading}
                  className="px-8 h-12 bg-indigo-600 disabled:bg-slate-300 disabled:cursor-not-allowed text-white rounded-xl text-[10px] font-black uppercase tracking-[0.2em] shadow-lg shadow-indigo-100 hover:bg-indigo-700 active:scale-95 transition-all"
                >
                  {loading ? 'Creating...' : 'Create BOM'}
                </button>
              </div>
            </form>
          </div>
        </Modal>
      )}

      {showAddAssemblyModal && (
        <AddAssemblyModal
          isOpen={showAddAssemblyModal}
          onClose={() => setShowAddAssemblyModal(false)}
          onAdd={handleAddAssembly}
          parentName={selectedParentName}
        />
      )}

      {showAddComponentModal && (
        <AddComponentModal
          isOpen={showAddComponentModal}
          onClose={() => setShowAddComponentModal(false)}
          onAdd={handleAddComponent}
          parentName={selectedParentName}
        />
      )}

      {showEditItemModal && editingItem && (
        <Modal 
          isOpen={showEditItemModal} 
          onClose={() => setShowEditItemModal(false)} 
          title="Update Specification Item"
          subtitle={`Editing: ${editingItem.name || editingItem.material_code}`}
          size="sm"
        >
            <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleEditItem(editItemData);
                }}
                className="space-y-8"
              >
                {editingItem.item_type === 'ASSEMBLY' && (
                  <div className="space-y-6">
                    <div className="space-y-2">
                       <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">Assembly Nomenclature</label>
                      <input
                        type="text"
                        value={editItemData.name}
                        onChange={(e) => setEditItemData({ ...editItemData, name: e.target.value })}
                        className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:ring-4 focus:ring-indigo-50 transition-all shadow-inner"
                        required
                      />
                    </div>

                    <div className="space-y-2">
                       <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">Technical Notes</label>
                      <textarea
                        value={editItemData.description}
                        onChange={(e) => setEditItemData({ ...editItemData, description: e.target.value })}
                        rows="3"
                        className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-600 outline-none focus:ring-4 focus:ring-indigo-50 transition-all shadow-inner"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-6">
                   <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">Adjust Quantity</label>
                      <input
                        type="number"
                        step="0.01"
                        value={editItemData.quantity}
                        onChange={(e) => setEditItemData({ ...editItemData, quantity: parseFloat(e.target.value) || 1 })}
                        className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-xl text-xs font-black text-slate-900 outline-none shadow-inner"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">Characteristic Link</label>
                      <select
                        value={editItemData.characteristic_id}
                        onChange={(e) => setEditItemData({ ...editItemData, characteristic_id: e.target.value ? parseInt(e.target.value) : '' })}
                        className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-xl text-xs font-black text-slate-900 outline-none cursor-pointer"
                      >
                        <option value="">-- No Characteristic Filter --</option>
                        {allCharacteristics.map(char => (
                          <option key={char.id} value={char.id}>{char.char_code || char.code} - {char.char_name || char.name}</option>
                        ))}
                      </select>
                    </div>
                </div>

                {editingItem.item_type === 'COMPONENT' && (
                  <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 px-4 py-3">
                    <p className="text-[10px] font-black text-indigo-700 uppercase tracking-[0.2em] mb-1">Component Characteristics</p>
                    <p className="text-[11px] font-semibold text-slate-700">
                      {editingItem.characteristic || 'No characteristic mapped'}
                    </p>
                    {editingItem.characteristic_value && (
                      <p className="text-[11px] text-slate-600 mt-1">
                        Values: {editingItem.characteristic_value}
                      </p>
                    )}
                  </div>
                )}

                <label className="flex items-center gap-3 p-3 rounded-xl border border-indigo-100 bg-indigo-50/40">
                  <input
                    type="checkbox"
                    checked={Boolean(editItemData.characteristic_is_optional)}
                    onChange={(e) => setEditItemData({ ...editItemData, characteristic_is_optional: e.target.checked })}
                    className="h-4 w-4 accent-indigo-600"
                  />
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-700">
                      Optional Characteristic Rule
                    </p>
                    <p className="text-[10px] font-medium text-indigo-600">
                      Keep checked if this characteristic mapping should be optional.
                    </p>
                  </div>
                </label>

                <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50">
                  <input
                    type="checkbox"
                    checked={Boolean(editItemData.is_optional)}
                    onChange={(e) => setEditItemData({ ...editItemData, is_optional: e.target.checked })}
                    className="h-4 w-4 accent-indigo-600"
                  />
                  <div>
                    <p className="text-[10px] font-black text-slate-600 uppercase tracking-[0.2em]">
                      Optional Line Item
                    </p>
                    <p className="text-[10px] font-medium text-slate-500">
                      Keep unchecked to mark as required.
                    </p>
                  </div>
                </label>

                <div className="flex gap-4 pt-4">
                  <button type="button" onClick={() => setShowEditItemModal(false)} className="flex-1 h-12 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 hover:text-slate-900 hover:bg-slate-50 transition-all">Dismiss</button>
                  <button type="submit" className="flex-1 h-12 bg-indigo-600 text-white rounded-xl text-[10px] font-black uppercase tracking-[0.2em] hover:bg-indigo-700 active:scale-95 transition-all shadow-lg shadow-indigo-100">
                    Sync Changes
                  </button>
                </div>
              </form>
        </Modal>
      )}
    </div>
  );
}

// Helper function to find item in tree
function findItemInTree(items, id) {
  for (const item of items) {
    if (item.id === id) return item;
    if (item.children) {
      const found = findItemInTree(item.children, id);
      if (found) return found;
    }
  }
  return null;
}
