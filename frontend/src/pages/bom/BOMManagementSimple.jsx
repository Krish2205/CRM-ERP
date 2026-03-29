import React, { useState, useEffect } from 'react';
import { Plus, X, Layers, Package, Loader, AlertCircle, ChevronLeft } from 'lucide-react';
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
  
  // Finished Goods for BOM creation
  const [finishedGoods, setFinishedGoods] = useState([]);
  const [loadingFG, setLoadingFG] = useState(false);
  
  // UI State
  const [showCreateBOMModal, setShowCreateBOMModal] = useState(false);
  const [showAddAssemblyModal, setShowAddAssemblyModal] = useState(false);
  const [showAddComponentModal, setShowAddComponentModal] = useState(false);
  const [selectedParentId, setSelectedParentId] = useState(null);
  const [selectedParentName, setSelectedParentName] = useState(null);
  
  // Form Data
  const [bomFormData, setBomFormData] = useState({
    finished_good_id: '',
    bom_name: ''
  });
  
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Load BOMs on mount
  useEffect(() => {
    loadBOMs();
  }, []);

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
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <Layers size={32} className="text-indigo-600" />
            <h1 className="text-4xl font-bold text-slate-900">BOM Management</h1>
          </div>
          <p className="text-slate-600">Create and manage hierarchical Bill of Materials</p>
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

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Sidebar - BOM List */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col h-[calc(100vh-250px)]">
            <div className="p-6 border-b border-slate-200">
              <h2 className="text-xl font-bold text-slate-900 mb-4">BOMs</h2>
              <button
                onClick={() => {
                  setShowCreateBOMModal(true);
                  loadFinishedGoods();
                }}
                className="w-full px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-lg font-semibold hover:shadow-lg transition-all flex items-center justify-center gap-2"
              >
                <Plus size={18} /> New BOM
              </button>
            </div>

            {/* BOM List */}
            <div className="flex-1 overflow-y-auto">
              {loadingBoms ? (
                <div className="flex items-center justify-center py-12">
                  <Loader size={24} className="text-indigo-600 animate-spin" />
                </div>
              ) : boms.length === 0 ? (
                <div className="p-6 text-center text-slate-500">
                  <Layers size={32} className="mx-auto text-slate-300 mb-2" />
                  <p>No BOMs created yet</p>
                </div>
              ) : (
                <div className="p-3 space-y-2">
                  {boms.map(bom => (
                    <button
                      key={bom.id}
                      onClick={() => {
                        setSelectedBOM(bom.id);
                        loadBOMTree(bom.id);
                      }}
                      className={`w-full text-left px-4 py-3 rounded-lg transition-all ${
                        selectedBOM === bom.id
                          ? 'bg-indigo-100 border border-indigo-300 text-indigo-900'
                          : 'hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <p className="font-semibold text-sm">
                        {bom.bom_name || `BOM ${bom.id}`}
                      </p>
                      <p className="text-xs text-slate-600 mt-1">
                        {bom.finished_good_code} - {bom.finished_good_name}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Main Content - BOM Editor */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col h-[calc(100vh-250px)]">
            {selectedBOM && bomTree ? (
              <>
                {/* Header */}
                <div className="p-6 border-b border-slate-200">
                  <h3 className="text-2xl font-bold text-slate-900 mb-2">
                    {bomTree.bom_name || 'BOM'}
                  </h3>
                  <p className="text-sm text-slate-600">
                    {bomTree.finished_good_code} - {bomTree.finished_good_name}
                  </p>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-6">
                  {loading ? (
                    <div className="flex items-center justify-center py-12">
                      <Loader size={24} className="text-indigo-600 animate-spin" />
                    </div>
                  ) : (
                    <>
                      {/* Action Buttons for Root */}
                      <div className="mb-6 flex gap-3">
                        <button
                          onClick={() => openAddAssemblyModal()}
                          className="px-4 py-2.5 bg-orange-100 hover:bg-orange-200 text-orange-700 rounded-lg font-semibold transition-colors flex items-center gap-2"
                        >
                          <Layers size={18} /> Add Assembly
                        </button>
                        <button
                          onClick={() => openAddComponentModal()}
                          className="px-4 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 rounded-lg font-semibold transition-colors flex items-center gap-2"
                        >
                          <Package size={18} /> Add Component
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
                        onDeleteItem={handleDeleteItem}
                      />
                    </>
                  )}
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-center">
                <div>
                  <Layers size={48} className="mx-auto text-slate-300 mb-4" />
                  <p className="text-slate-600 font-medium">Select a BOM or create a new one</p>
                </div>
              </div>
            )}
          </div>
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
