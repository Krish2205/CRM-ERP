import React, { useState, useEffect } from 'react';
import { Plus, X, Layers, Package, Loader, AlertCircle, ChevronLeft, Edit2, Trash2, ChevronRight, Maximize2 } from 'lucide-react';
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
      const response = await api.get('/characteristics/');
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
    if (!confirm('Are you sure you want to delete this BOM? This action cannot be undone.')) return;

    try {
      setLoading(true);
      setError('');
      
      await api.delete(`/bom-items/${bomId}`);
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

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      {/* Full Screen BOM View */}
      {showFullScreen && selectedBOM && bomTree && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 overflow-hidden p-4">
          <div className="bg-white rounded-2xl w-full h-full flex flex-col max-w-7xl mx-auto">
            {/* Fullscreen Header */}
            <div className="flex items-center justify-between p-6 border-b border-slate-200">
              <div>
                <h2 className="text-3xl font-bold text-slate-900">
                  {bomTree.bom_name || 'BOM'}
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  {bomTree.finished_good_code} - {bomTree.finished_good_name}
                  {bomTree.finished_good_characteristic_class_code && (
                    <span className="ml-2 px-1.5 py-0.5 bg-indigo-100 text-indigo-700 rounded text-xs font-bold uppercase border border-indigo-200">
                      Class: {bomTree.finished_good_characteristic_class_code}
                    </span>
                  )}
                </p>
              </div>
              <button
                onClick={() => setShowFullScreen(false)}
                className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X size={28} className="text-slate-600" />
              </button>
            </div>

            {/* Fullscreen Content */}
            <div className="flex-1 overflow-y-auto p-6">
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader size={32} className="text-indigo-600 animate-spin" />
                </div>
              ) : (
                <>
                  {/* Action Buttons */}
                  <div className="mb-6 flex gap-3">
                    <button
                      onClick={() => openAddAssemblyModal()}
                      className="px-4 py-2.5 bg-orange-100 hover:bg-orange-200 text-orange-700 rounded-lg font-semibold transition-colors flex items-center gap-2"
                    >
                      <Plus size={18} /> Add Assembly
                    </button>
                    <button
                      onClick={() => openAddComponentModal()}
                      className="px-4 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 rounded-lg font-semibold transition-colors flex items-center gap-2"
                    >
                      <Plus size={18} /> Add Component
                    </button>
                  </div>

                  {/* BOM Tree */}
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
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <Layers size={32} className="text-indigo-600" />
            <h1 className="text-4xl font-bold text-slate-900">BOM Management</h1>
          </div>
          <p className="text-slate-600">Select and manage your Bill of Materials</p>
        </div>

        {/* Error Banner */}
        {error && (
          <div className="mb-6 flex items-center gap-3 p-4 bg-red-50 border-l-4 border-red-600 rounded-lg">
            <AlertCircle size={20} className="text-red-600 flex-shrink-0" />
            <div className="flex-1">
              <p className="font-semibold text-red-900">Error</p>
              <p className="text-sm text-red-800">{error}</p>
            </div>
            <button onClick={() => setError('')} className="text-red-600 hover:text-red-800">
              <X size={18} />
            </button>
          </div>
        )}

        {/* Create BOM Button */}
        <div className="mb-8">
          <button
            onClick={() => {
              setShowCreateBOMModal(true);
              loadFinishedGoods();
            }}
            className="px-6 py-3 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-lg font-semibold hover:shadow-lg transition-all flex items-center gap-2"
          >
            <Plus size={20} /> Create New BOM
          </button>
        </div>

        {/* BOM List */}
        <div>
          {loadingBoms ? (
            <div className="flex items-center justify-center py-16">
              <Loader size={32} className="text-indigo-600 animate-spin" />
            </div>
          ) : boms.length === 0 ? (
            <div className="text-center p-12 bg-white rounded-2xl border-2 border-slate-200">
              <Layers size={48} className="mx-auto text-slate-300 mb-4" />
              <p className="text-slate-600 font-medium text-lg">No BOMs created yet</p>
              <p className="text-slate-500 text-sm mt-2">Click "Create New BOM" to get started</p>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">BOM Name</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Material Code</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Material Name</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-center">Class</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {boms.map(bom => (
                    <tr 
                      key={bom.id}
                      className="hover:bg-indigo-50/50 transition-colors cursor-pointer group"
                      onClick={() => {
                        setSelectedBOM(bom.id);
                        loadBOMTree(bom.id);
                        setShowFullScreen(true);
                      }}
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-indigo-100 flex items-center justify-center text-indigo-600">
                             <Layers size={16} />
                          </div>
                          <span className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                            {bom.bom_name || `BOM ${bom.id}`}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 font-mono text-sm text-indigo-600 font-semibold">
                        {bom.finished_good_code}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-600">
                        {bom.finished_good_name}
                      </td>
                      <td className="px-6 py-4 text-center">
                        {bom.finished_good_characteristic_class_code ? (
                          <span className="px-2 py-1 bg-slate-100 text-slate-600 rounded text-[10px] font-bold uppercase border border-slate-200">
                            {bom.finished_good_characteristic_class_code}
                          </span>
                        ) : (
                          <span className="text-slate-400 italic text-xs">—</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteBOM(bom.id);
                          }}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Delete BOM"
                        >
                          <Trash2 size={18} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

          )}
        </div>
      </div>

      {/* Create BOM Modal */}
      {showCreateBOMModal && (
        <Modal isOpen={showCreateBOMModal} onClose={() => setShowCreateBOMModal(false)}>
          <div className="bg-white rounded-2xl p-8 max-w-lg w-full">
            <h2 className="text-2xl font-bold text-slate-900 mb-6">Create New BOM</h2>

            <form onSubmit={handleCreateBOM} className="space-y-4">
              {/* Finished Good */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  Finished Good *
                </label>
                {loadingFG ? (
                  <div className="flex items-center justify-center py-6 border border-slate-200 rounded-lg">
                    <Loader size={20} className="text-indigo-600 animate-spin" />
                  </div>
                ) : finishedGoods.length === 0 ? (
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-center text-slate-600 text-sm">
                    No finished goods available
                  </div>
                ) : (
                  <select
                    value={bomFormData.finished_good_id}
                    onChange={(e) => setBomFormData({ ...bomFormData, finished_good_id: e.target.value })}
                    className="w-full px-4 py-2.5 border-2 border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    required
                  >
                    <option value="">-- Select a Finished Good --</option>
                    {finishedGoods.map(fg => (
                      <option key={fg.id} value={fg.id}>
                        {fg.code} - {fg.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* BOM Name */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  BOM Name (Optional)
                </label>
                <input
                  type="text"
                  value={bomFormData.bom_name}
                  onChange={(e) => setBomFormData({ ...bomFormData, bom_name: e.target.value })}
                  placeholder="e.g., Standard Build v1"
                  className="w-full px-4 py-2.5 border-2 border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-4 border-t-2 border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowCreateBOMModal(false)}
                  className="flex-1 px-4 py-2.5 border-2 border-slate-300 text-slate-700 rounded-lg font-semibold hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-lg font-semibold hover:shadow-lg transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {loading ? <Loader size={18} className="animate-spin" /> : <Plus size={18} />}
                  Create BOM
                </button>
              </div>
            </form>
          </div>
        </Modal>
      )}

      {/* Add Assembly Modal */}
      <AddAssemblyModal
        isOpen={showAddAssemblyModal}
        onClose={() => setShowAddAssemblyModal(false)}
        onAdd={handleAddAssembly}
        parentName={selectedParentName}
      />

      {/* Add Component Modal */}
      <AddComponentModal
        isOpen={showAddComponentModal}
        onClose={() => setShowAddComponentModal(false)}
        onAdd={handleAddComponent}
        parentName={selectedParentName}
      />

      {/* Edit Item Modal */}
      {showEditItemModal && editingItem && (
        <Modal isOpen={showEditItemModal} onClose={() => setShowEditItemModal(false)}>
          <div className="bg-white rounded-2xl p-8 max-w-lg w-full">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-lg bg-emerald-100 flex items-center justify-center">
                <Edit2 size={24} className="text-emerald-600" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-slate-900">Edit Item</h2>
                <p className="text-sm text-slate-600 mt-1">
                  {editingItem.item_type === 'ASSEMBLY' ? editingItem.name : editingItem.material_name}
                </p>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleEditItem(editItemData);
              }}
              className="space-y-4"
            >
              {editingItem.item_type === 'ASSEMBLY' && (
                <>
                  {/* Name */}
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">
                      Assembly Name *
                    </label>
                    <input
                      type="text"
                      value={editItemData.name}
                      onChange={(e) => setEditItemData({ ...editItemData, name: e.target.value })}
                      placeholder="Assembly name"
                      className="w-full px-4 py-2.5 border-2 border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                      required
                    />
                  </div>

                  {/* Description */}
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">
                      Description (Optional)
                    </label>
                    <textarea
                      value={editItemData.description}
                      onChange={(e) => setEditItemData({ ...editItemData, description: e.target.value })}
                      placeholder="Add details about this assembly..."
                      rows="3"
                      className="w-full px-4 py-2.5 border-2 border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                    />
                  </div>

                  {/* Characteristic */}
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">
                      Characteristic (Optional)
                    </label>
                    <select
                      value={editItemData.characteristic_id}
                      onChange={(e) => setEditItemData({ ...editItemData, characteristic_id: e.target.value ? parseInt(e.target.value) : '' })}
                      className="w-full px-4 py-2.5 border-2 border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent font-medium text-sm"
                    >
                      <option value="">-- No Characteristic --</option>
                      {allCharacteristics.map(char => (
                        <option key={char.id} value={char.id}>
                          {char.char_code} - {char.char_name}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              {/* Quantity */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  Quantity *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={editItemData.quantity}
                  onChange={(e) => setEditItemData({ ...editItemData, quantity: parseFloat(e.target.value) || 1 })}
                  className="w-full px-4 py-2.5 border-2 border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  required
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  Notes (Optional)
                </label>
                <textarea
                  value={editItemData.notes}
                  onChange={(e) => setEditItemData({ ...editItemData, notes: e.target.value })}
                  placeholder="Add any notes..."
                  rows="2"
                  className="w-full px-4 py-2.5 border-2 border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                />
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-4 border-t-2 border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowEditItemModal(false)}
                  className="flex-1 px-4 py-2.5 border-2 border-slate-300 text-slate-700 rounded-lg font-semibold hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-lg font-semibold hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  <Edit2 size={18} /> Save Changes
                </button>
              </div>
            </form>
          </div>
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
