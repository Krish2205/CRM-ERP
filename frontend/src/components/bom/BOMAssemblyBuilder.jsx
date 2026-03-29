import React, { useState, useEffect } from 'react';
import { Plus, X, Loader, AlertCircle, ChevronDown, ChevronRight, Trash2, Edit2 } from 'lucide-react';
import api from '../../services/api';

export default function BOMAssemblyBuilder({ bomId, onClose }) {
  const [bomData, setBomData] = useState(null);
  const [components, setComponents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Dialog states
  const [showAssemblyDialog, setShowAssemblyDialog] = useState(false);
  const [showComponentDialog, setShowComponentDialog] = useState(false);
  const [selectedParentAssembly, setSelectedParentAssembly] = useState(null);
  
  // Form states
  const [assemblyForm, setAssemblyForm] = useState({ name: '', description: '', quantity: 1, uom: 'NOS' });
  const [componentForm, setComponentForm] = useState({ componentId: '', quantity: 1, uom: 'NOS', notes: '' });
  
  // Materials list
  const [materials, setMaterials] = useState([]);
  
  // Tree expansion state
  const [expandedAssemblies, setExpandedAssemblies] = useState(new Set());
  
  // UI state
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchBOMData();
    fetchMaterials();
  }, [bomId]);

  const fetchBOMData = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/bom/${bomId}/tree`);
      setBomData(response.data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load BOM');
      console.error('Error fetching BOM:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchMaterials = async () => {
    try {
      const response = await api.get('/materials?type=RM');
      setMaterials(response.data || []);
    } catch (err) {
      console.error('Error fetching materials:', err);
    }
  };

  const handleAddAssembly = async (e) => {
    e.preventDefault();
    if (!assemblyForm.name || !assemblyForm.quantity) {
      setError('Assembly name and quantity are required');
      return;
    }

    try {
      setSubmitting(true);
      await api.post(`/bom/${bomId}/assembly/add`, {
        assembly_name: assemblyForm.name,
        assembly_description: assemblyForm.description,
        quantity: assemblyForm.quantity,
        uom: assemblyForm.uom,
        parent_component_id: selectedParentAssembly
      });
      
      setAssemblyForm({ name: '', description: '', quantity: 1, uom: 'NOS' });
      setShowAssemblyDialog(false);
      setSelectedParentAssembly(null);
      await fetchBOMData();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to add assembly');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddComponent = async (e) => {
    e.preventDefault();
    if (!componentForm.componentId || !componentForm.quantity) {
      setError('Component and quantity are required');
      return;
    }

    try {
      setSubmitting(true);
      await api.post(`/bom/${bomId}/component/add`, {
        component_id: parseInt(componentForm.componentId),
        quantity: componentForm.quantity,
        uom: componentForm.uom,
        parent_component_id: selectedParentAssembly,
        notes: componentForm.notes || undefined
      });
      
      setComponentForm({ componentId: '', quantity: 1, uom: 'NOS', notes: '' });
      setShowComponentDialog(false);
      setSelectedParentAssembly(null);
      await fetchBOMData();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to add component');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteComponent = async (componentId) => {
    if (!confirm('Are you sure? This will delete the component and any sub-components.')) return;
    
    try {
      setSubmitting(true);
      await api.delete(`/bom/${bomId}/component/${componentId}`);
      await fetchBOMData();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to delete component');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleExpandAssembly = (assemblyId) => {
    const newExpanded = new Set(expandedAssemblies);
    if (newExpanded.has(assemblyId)) {
      newExpanded.delete(assemblyId);
    } else {
      newExpanded.add(assemblyId);
    }
    setExpandedAssemblies(newExpanded);
  };

  const renderTreeNode = (node, depth = 0) => {
    const hasChildren = node.children && node.children.length > 0;
    const isExpanded = expandedAssemblies.has(node.id);

    return (
      <div key={node.id} className="border-b border-slate-100">
        <div className="flex items-center gap-2 p-3 hover:bg-slate-50 group">
          {/* Expand/Collapse */}
          <div style={{ marginLeft: `${depth * 20}px` }} className="flex items-center gap-1 flex-shrink-0">
            {hasChildren ? (
              <button
                onClick={() => toggleExpandAssembly(node.id)}
                className="p-1 hover:bg-slate-200 rounded"
              >
                {isExpanded ? (
                  <ChevronDown size={18} className="text-slate-600" />
                ) : (
                  <ChevronRight size={18} className="text-slate-600" />
                )}
              </button>
            ) : (
              <div className="w-6" />
            )}
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              {node.is_assembly ? (
                <div className="w-6 h-6 rounded bg-indigo-100 flex items-center justify-center flex-shrink-0">
                  <span className="text-xs font-bold text-indigo-600">A</span>
                </div>
              ) : (
                <div className="w-6 h-6 rounded bg-blue-100 flex items-center justify-center flex-shrink-0">
                  <span className="text-xs font-bold text-blue-600">C</span>
                </div>
              )}
              
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-slate-900 truncate">
                  {node.is_assembly ? node.assembly_name : node.component_code}
                </p>
                {(node.is_assembly && node.assembly_description) || (!node.is_assembly && node.component_name) ? (
                  <p className="text-xs text-slate-500 truncate">
                    {node.is_assembly ? node.assembly_description : node.component_name}
                  </p>
                ) : null}
              </div>
            </div>
          </div>

          {/* Quantity */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <span className="text-sm text-slate-600">{node.quantity} {node.uom}</span>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
            {node.is_assembly && (
              <button
                onClick={() => {
                  setSelectedParentAssembly(node.id);
                  setShowAssemblyDialog(true);
                }}
                title="Add sub-assembly"
                className="p-1 hover:bg-indigo-100 rounded text-indigo-600"
              >
                <Plus size={16} />
              </button>
            )}
            {node.is_assembly && (
              <button
                onClick={() => {
                  setSelectedParentAssembly(node.id);
                  setShowComponentDialog(true);
                }}
                title="Add component to assembly"
                className="p-1 hover:bg-blue-100 rounded text-blue-600"
              >
                <Plus size={16} />
              </button>
            )}
            <button
              onClick={() => handleDeleteComponent(node.id)}
              disabled={submitting}
              title="Delete"
              className="p-1 hover:bg-red-100 rounded text-red-600 disabled:opacity-50"
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>

        {/* Children */}
        {hasChildren && isExpanded && (
          <div>
            {node.children.map(child => renderTreeNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <div className="bg-white rounded-2xl p-8 flex flex-col items-center gap-3">
          <Loader size={32} className="text-indigo-600 animate-spin" />
          <p className="text-slate-600">Loading BOM...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 to-blue-600 p-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center">
              <Layers size={24} className="text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">{bomData?.bom_name}</h2>
              <p className="text-indigo-100 text-sm">{bomData?.bom_number}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/20 rounded-lg transition-colors"
          >
            <X size={24} className="text-white" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {error && (
            <div className="flex items-center gap-2 p-4 bg-red-50 border border-red-200 rounded-lg">
              <AlertCircle size={20} className="text-red-600 flex-shrink-0" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3 mb-4">
            <button
              onClick={() => {
                setSelectedParentAssembly(null);
                setShowAssemblyDialog(true);
              }}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg transition-colors"
            >
              <Plus size={18} />
              Add Assembly
            </button>
            <button
              onClick={() => {
                setSelectedParentAssembly(null);
                setShowComponentDialog(true);
              }}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg transition-colors"
            >
              <Plus size={18} />
              Add Component
            </button>
          </div>

          {/* BOM Tree */}
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="bg-slate-50 px-4 py-3 border-b border-slate-200">
              <h3 className="font-semibold text-slate-900">BOM Structure ({bomData?.component_count || 0} items)</h3>
            </div>
            {bomData?.tree && bomData.tree.length > 0 ? (
              <div>
                {bomData.tree.map(node => renderTreeNode(node))}
              </div>
            ) : (
              <div className="p-8 text-center text-slate-500">
                <p>No assemblies or components added yet</p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-slate-200 p-4 bg-slate-50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg transition-colors"
          >
            Done
          </button>
        </div>

        {/* Add Assembly Dialog */}
        {showAssemblyDialog && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-2xl max-w-md w-full m-4 p-6">
              <h3 className="text-lg font-bold text-slate-900 mb-4">Add Assembly</h3>
              {selectedParentAssembly && (
                <p className="text-sm text-slate-600 mb-3">Adding to selected assembly</p>
              )}
              
              <form onSubmit={handleAddAssembly} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Assembly Name *</label>
                  <input
                    type="text"
                    value={assemblyForm.name}
                    onChange={(e) => setAssemblyForm({ ...assemblyForm, name: e.target.value })}
                    placeholder="e.g., Main Housing"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Description</label>
                  <textarea
                    value={assemblyForm.description}
                    onChange={(e) => setAssemblyForm({ ...assemblyForm, description: e.target.value })}
                    placeholder="Assembly description..."
                    rows="2"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">Quantity *</label>
                    <input
                      type="number"
                      step="0.01"
                      value={assemblyForm.quantity}
                      onChange={(e) => setAssemblyForm({ ...assemblyForm, quantity: parseFloat(e.target.value) })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">UOM</label>
                    <input
                      type="text"
                      value={assemblyForm.uom}
                      onChange={(e) => setAssemblyForm({ ...assemblyForm, uom: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAssemblyDialog(false);
                      setAssemblyForm({ name: '', description: '', quantity: 1, uom: 'NOS' });
                    }}
                    className="flex-1 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-semibold rounded-lg flex items-center justify-center gap-2"
                  >
                    {submitting ? <Loader size={18} className="animate-spin" /> : <Plus size={18} />}
                    Add
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Add Component Dialog */}
        {showComponentDialog && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-2xl max-w-md w-full m-4 p-6">
              <h3 className="text-lg font-bold text-slate-900 mb-4">Add Component</h3>
              {selectedParentAssembly && (
                <p className="text-sm text-slate-600 mb-3">Adding to selected assembly</p>
              )}
              
              <form onSubmit={handleAddComponent} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Material/Component *</label>
                  <select
                    value={componentForm.componentId}
                    onChange={(e) => setComponentForm({ ...componentForm, componentId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">-- Select Material --</option>
                    {materials.map(m => (
                      <option key={m.id} value={m.id}>
                        {m.code} - {m.name}
                      </option>
                    ))}
                  </select>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">Quantity *</label>
                    <input
                      type="number"
                      step="0.01"
                      value={componentForm.quantity}
                      onChange={(e) => setComponentForm({ ...componentForm, quantity: parseFloat(e.target.value) })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">UOM</label>
                    <input
                      type="text"
                      value={componentForm.uom}
                      onChange={(e) => setComponentForm({ ...componentForm, uom: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Notes</label>
                  <textarea
                    value={componentForm.notes}
                    onChange={(e) => setComponentForm({ ...componentForm, notes: e.target.value })}
                    placeholder="Component notes..."
                    rows="2"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setShowComponentDialog(false);
                      setComponentForm({ componentId: '', quantity: 1, uom: 'NOS', notes: '' });
                    }}
                    className="flex-1 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-semibold rounded-lg flex items-center justify-center gap-2"
                  >
                    {submitting ? <Loader size={18} className="animate-spin" /> : <Plus size={18} />}
                    Add
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
