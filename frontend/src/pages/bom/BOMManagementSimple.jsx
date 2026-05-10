import React, { useState, useEffect } from 'react';
import { Plus, X, Layers, Package, Loader, AlertCircle, ChevronLeft, Edit2, Trash2, ChevronRight, Maximize2, Search } from 'lucide-react';
import api from '../../services/api';
import BOMTreeView from '../../components/bom/BOMTreeView';
import { AddAssemblyModal, AddComponentModal } from '../../components/bom/AddAssemblyModal';
import Modal from '../../components/shared/Modal';

export default function BOMManagementSimple() {
  // BOM Selection & List
  const [boms, setBoms] = useState([]);
  const [selectedBOM, setSelectedBOM] = useState(null);
  const [bomTree, setBomTree] = useState(null);
  const [loadingBoms, setLoadingBoms] = useState(true);
  const [showFullScreen, setShowFullScreen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  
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
  const [loadingChars, setLoadingChars] = useState(false);
  
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Load BOMs on mount
  useEffect(() => {
    loadBOMs();
    loadAllCharacteristics();
  }, []);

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
      
      const response = await api.post(`/bom-items/${selectedBOM}/assemblies`, {
        item_type: 'ASSEMBLY',
        name: formData.name,
        description: formData.description,
        quantity: formData.quantity,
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
      
      const response = await api.post(`/bom-items/${selectedBOM}/components`, {
        item_type: 'COMPONENT',
        material_id: parseInt(formData.material_id),
        quantity: formData.quantity,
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
    if (!confirm('Delete this item and all children?')) return;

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
    
    if (!confirm(msg)) return;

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
        notes: formData.notes || null,
        name: formData.name || undefined,
        description: formData.description || undefined,
        characteristic_id: formData.characteristic_id || null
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
      notes: item.notes || item.engineering_notes || '',
      name: item.name || '',
      description: item.description || '',
      characteristic_id: item.characteristic_id || ''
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

  return (
    <div className="min-h-screen bg-[#fcfcfc] text-slate-900 font-sans antialiased p-6">
      
      {/* Full Screen BOM View - Kept for functionality but updated styles */}
      {showFullScreen && selectedBOM && bomTree && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-md z-50 overflow-hidden p-6">
          <div className="bg-white rounded-3xl w-full h-full flex flex-col max-w-[1600px] mx-auto shadow-2xl border border-slate-200">
            {/* Fullscreen Header */}
            <div className="flex items-center justify-between px-8 py-6 border-b border-slate-100">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-100">
                   <Layers size={20} />
                </div>
                <div>
                  <h2 className="text-xl font-bold tracking-tight text-slate-900">
                    {bomTree.bom_name || 'BOM Specification'}
                  </h2>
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
            <div className="flex-1 overflow-y-auto p-8 bg-[#fcfcfc]">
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
                  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden p-6">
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

      <div className="max-w-[1680px] mx-auto">
        {/* Condensed Header */}
        <div className="flex items-center justify-between mb-8 border-b border-slate-100 pb-6">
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
        <div className="grid grid-cols-4 gap-6 mb-10">
          <StatCard label="Total BOM Registry" value={boms.length} sub="Configs" icon={<Layers className="text-slate-500" size={16}/>} accent="slate" />
          <StatCard label="Configurable FG" value={new Set(boms.map(b => b.finished_good_id)).size} sub="Products" icon={<Package className="text-indigo-500" size={16}/>} accent="indigo" />
          <StatCard label="Registry Density" value={boms.filter(b => b.finished_good_characteristic_class_code).length} sub="Classified" icon={<AlertCircle className="text-amber-500" size={16}/>} accent="amber" />
          <StatCard label="System Status" value={"Operational"} sub="Active" isText icon={<Package className="text-emerald-500" size={16}/>} accent="emerald" />
        </div>

        {/* Sophisticated Data View */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-[0_4px_20px_rgba(0,0,0,0.02)] overflow-hidden">
          <div className="bg-slate-50/50 border-b border-slate-100 px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
               <span className="text-[10px] font-black text-slate-800 uppercase tracking-[0.2em]">Assembly Matrix</span>
               <div className="h-1 w-1 bg-slate-300 rounded-full" />
               <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Registry Depth: {filteredBoms.length} Specifications</span>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[calc(100vh-340px)] overflow-y-auto custom-scrollbar">
            <table className="w-full text-left border-collapse table-fixed">
              <thead className="sticky top-0 bg-white shadow-[0_1px_0_rgba(0,0,0,0.03)] z-10">
                <tr>
                  <th className="w-[30%] px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">BOM Nomenclature</th>
                  <th className="w-[15%] px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Output Code</th>
                  <th className="w-[30%] px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Finished Good</th>
                  <th className="w-[12%] px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] text-center">Class</th>
                  <th className="w-[13%] px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] text-right pr-12">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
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
                    <tr 
                      key={bom.id} 
                      onClick={() => {
                        setSelectedBOM(bom.id);
                        loadBOMTree(bom.id);
                        setShowFullScreen(true);
                      }}
                      className="group transition-all hover:bg-slate-50/80 cursor-pointer"
                    >
                      <td className="px-8 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-400 group-hover:bg-indigo-600 group-hover:text-white transition-all flex items-center justify-center shadow-sm">
                            <Layers size={14} />
                          </div>
                          <div>
                            <div className="truncate text-xs font-bold text-slate-700 leading-tight">{bom.bom_name || `BOM-${bom.id.toString().padStart(5, '0')}`}</div>
                            <div className="text-[9px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Specification v1.0</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-8 py-4 text-[11px] font-black text-indigo-600/70 font-mono tracking-tight bg-indigo-50/5 group-hover:bg-indigo-50/30 transition-colors">
                        {bom.finished_good_code}
                      </td>
                      <td className="px-8 py-4">
                        <div className="truncate text-xs font-bold text-slate-700 leading-tight">{bom.finished_good_name}</div>
                      </td>
                      <td className="px-8 py-4 text-center">
                        {bom.finished_good_characteristic_class_code ? (
                          <span className="px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest border border-slate-200 bg-slate-50 text-slate-500">
                            {bom.finished_good_characteristic_class_code}
                          </span>
                        ) : (
                          <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Global</span>
                        )}
                      </td>
                      <td className="px-8 py-4 text-right pr-12">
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
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Create BOM Modal */}
      {showCreateBOMModal && (
        <Modal 
          isOpen={true} 
          onClose={() => setShowCreateBOMModal(false)} 
          title="Initialize Specification" 
          subtitle="Matrix Entry Point for Manufacturing"
          size="sm"
        >
          <form onSubmit={handleCreateBOM} className="space-y-8">
            <div className="space-y-6">
               <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">Target Output SKU</label>
                {loadingFG ? (
                   <div className="w-full h-12 flex items-center justify-center bg-slate-50 border border-slate-200 rounded-xl">
                      <div className="w-5 h-5 border-2 border-slate-200 border-t-indigo-500 rounded-full animate-spin" />
                   </div>
                ) : (
                  <select
                    value={bomFormData.finished_good_id}
                    onChange={(e) => setBomFormData({ ...bomFormData, finished_good_id: e.target.value })}
                    className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-xl text-xs font-black text-slate-900 outline-none cursor-pointer hover:border-slate-300 transition-colors shadow-inner"
                    required
                  >
                    <option value="">-- SELECT FINISHED GOOD --</option>
                    {finishedGoods.map(fg => (
                      <option key={fg.id} value={fg.id}>{fg.code} - {fg.name}</option>
                    ))}
                  </select>
                )}
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">Nomenclature (Optional)</label>
                <input
                  type="text"
                  value={bomFormData.bom_name}
                  onChange={(e) => setBomFormData({ ...bomFormData, bom_name: e.target.value })}
                  placeholder="e.g. STANDARD_V1.0"
                  className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:ring-4 focus:ring-indigo-50 transition-all shadow-inner"
                />
              </div>
            </div>

            <div className="flex gap-4 pt-4 border-t border-slate-50">
              <button type="button" onClick={() => setShowCreateBOMModal(false)} className="flex-1 h-12 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 hover:text-slate-900 hover:bg-slate-50 transition-all">Dismiss</button>
              <button type="submit" className="flex-1 h-12 bg-indigo-600 text-white rounded-xl text-[10px] font-black uppercase tracking-[0.2em] hover:bg-indigo-700 active:scale-95 transition-all shadow-lg shadow-indigo-100">
                Commit Specification
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Other Modals (Assembly, Component, Edit) should ideally be updated too, but they are components. 
          I will keep them as is for now unless I need to edit those files too. 
          Actually, let's keep the standard Modal styling which is shared. */}
      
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
                    {editingItem.item_type === 'ASSEMBLY' && (
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">Characteristic Class</label>
                        <select
                          value={editItemData.characteristic_id}
                          onChange={(e) => setEditItemData({ ...editItemData, characteristic_id: e.target.value ? parseInt(e.target.value) : '' })}
                          className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-xl text-xs font-black text-slate-900 outline-none cursor-pointer"
                        >
                          <option value="">-- Select Class --</option>
                          {allCharacteristics.map(char => (
                            <option key={char.id} value={char.id}>{char.char_code} - {char.char_name}</option>
                          ))}
                        </select>
                      </div>
                    )}
                </div>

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

function StatCard({ label, value, sub, icon, accent, isText = false }) {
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
            <p className={`font-black text-slate-900 ${isText ? 'text-lg uppercase tracking-tighter' : 'text-2xl tabular-nums'}`}>{value}</p>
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
