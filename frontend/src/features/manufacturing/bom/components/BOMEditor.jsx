import { ManagedForm } from "@/shared/ui/forms/FormPatterns.jsx";
import React, { useState, useCallback, useEffect } from 'react';
import { Plus, Trash2, Edit2, Save, X, ChevronDown, TrendingUp, Settings, Loader, AlertCircle, Package } from 'lucide-react';
import api from '@/shared/api/httpClient.js';
import { materialService } from '@/features/manufacturing/materials/api/materialApi.js';
import Modal from '@/shared/ui/overlay/Modal.jsx';
import StatusBadge from '@/shared/ui/feedback/StatusBadge.jsx';
import { formatCurrency } from '@/shared/lib/formatters.js';
import { confirmAction, showError, showMessage } from '@/shared/lib/errors.js';

export default function BOMEditor({ bomId, bom, variantId, onComponentsChanged, readOnly = false }) {
  const [allComponents, setAllComponents] = useState(bom?.components || []);
  const [editingId, setEditingId] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editFormData, setEditFormData] = useState(null);
  const [expandedComponent, setExpandedComponent] = useState(null);
  const [loadingMaterials, setLoadingMaterials] = useState(false);
  const [unsavedChanges, setUnsavedChanges] = useState(false);

  // Get components filtered by variant - only show components for this variant
  // Filter components to show only those matching the selected variant
  const components = variantId 
    ? allComponents.filter(c => {
        // Include components with matching variant_id or bom_variant_id
        return c.variant_id === variantId || c.bom_variant_id === variantId;
      })
    : [];

  // Update components when bom changes
  useEffect(() => {
    if (bom?.components) {
      setAllComponents(bom.components);
    }
  }, [bom?.components]);

  // CRITICAL: Load ALL components from API to ensure variant isolation
  // This ensures allComponents always holds data for ALL variants when switching between them
  useEffect(() => {
    const loadAllComponents = async () => {
      if (!bomId) return;
      
      try {
        const bomResponse = await api.get(`/bom/${bomId}`);
        const allComponentsData = bomResponse.data?.components || [];
        
        // Set all components (from ALL variants)
        setAllComponents(allComponentsData);
      } catch (err) {
        console.error('[BOMEditor] Error loading all components:', err.message);
        // Keep existing components on error
      }
    };

    // Load on mount and when variant changes to avoid stale variant data.
    if (bomId) {
      loadAllComponents();
    }
  }, [bomId, variantId]);

  // Load available materials for dropdown
  const loadMaterials = useCallback(async () => {
    if (loadingMaterials) return;
    setLoadingMaterials(true);
    try {
      // Would load from API - using mock for now
      console.log('Loading materials list...');
    } catch (err) {
      console.error('Error loading materials:', err);
    } finally {
      setLoadingMaterials(false);
    }
  }, [loadingMaterials]);

  // Add new component
  const handleAddComponent = async (formData) => {
    try {
      // Get the next sequence number
      const nextSequence = components.length > 0 
        ? Math.max(...components.map(c => c.sequence || 0)) + 10 
        : 10;

      const newComponent = {
        component_id: parseInt(formData.component_id),
        sequence: nextSequence,
        quantity: formData.quantity,
        uom: formData.uom,
        scrap_percent: formData.scrap_percent,
        is_optional: formData.is_optional,
        notes: formData.notes || null,
        variant_id: variantId  // ALWAYS set variant_id
      };

      console.log(`[BOMEditor] Adding component to Variant ${variantId}:`, newComponent);

      const updatedComponents = [...components, newComponent];
      setUnsavedChanges(true);
      setShowAddModal(false);

      // Save to backend with variant_id
      await saveComponentChanges(updatedComponents);
    } catch (err) {
      console.error('Error adding component:', err);
      showError(err, 'Error adding component');
    }
  };

  // Edit component
  const handleEditComponent = (component) => {
    setEditingId(component.id || component.component_id);
    setEditFormData({ ...component });
  };

  // Save edited component
  const handleSaveEdit = async (updatedData) => {
    try {
      console.log(`[BOMEditor] Editing component in Variant ${variantId}:`, updatedData);
      
      // Update ONLY components in the current variant's filtered list
      const updatedComponents = components.map(c =>
        (c.id === editingId || c.component_id === editingId)
          ? { ...c, ...updatedData, variant_id: variantId }  // ALWAYS set variant_id
          : c
      );
      
      setEditingId(null);
      setEditFormData(null);
      setUnsavedChanges(true);

      // Save to backend with variant_id
      await saveComponentChanges(updatedComponents);
    } catch (err) {
      console.error('Error saving component:', err);
      showError(err, 'Error saving component');
    }
  };

  // Remove component
  const handleRemoveComponent = async (componentId) => {
    if (!(await confirmAction('Remove this component from this BOM type?'))) return;

    try {
      // Remove from current variant view
      const updatedComponents = components.filter(c => c.id !== componentId && c.component_id !== componentId);
      // Also remove from all components
      const updatedAllComponents = allComponents.filter(c => c.id !== componentId && c.component_id !== componentId);
      setAllComponents(updatedAllComponents);
      setUnsavedChanges(true);

      // Save to backend
      await saveComponentChanges(updatedComponents);
    } catch (err) {
      console.error('Error removing component:', err);
      showError(err, 'Error removing component');
    }
  };

  // Save all changes to backend using variant-specific API
  const saveComponentChanges = async (updatedComponents) => {
    try {
      console.log(`[BOMEditor] Saving ${updatedComponents.length} components for Variant ${variantId}`);

      // CRITICAL: Load all components from all variants to preserve other variants' data
      // When saving, we need to send ALL components, replacing only the ones for this variant
      let allComponentsFromDB = [];
      try {
        const bomResponse = await api.get(`/bom/${bomId}`);
        allComponentsFromDB = bomResponse.data?.components || [];
        console.log(`[BOMEditor] Loaded ${allComponentsFromDB.length} total components from DB`);
      } catch (err) {
        console.warn('[BOMEditor] Could not load existing components, using current variant only:', err.message);
      }

      // Separate: other variants' components vs this variant's
      const otherVariantsComponents = allComponentsFromDB.filter(c => 
        c.variant_id !== variantId && c.bom_variant_id !== variantId
      );

      console.log(`[BOMEditor] Keeping ${otherVariantsComponents.length} components from other variants`, otherVariantsComponents);

      // Map current variant's components with variant_id
      const componentsForThisVariant = updatedComponents.map(c => ({
        id: c.id || undefined,
        component_id: c.component_id,
        sequence: c.sequence,
        quantity: c.quantity,
        uom: c.uom,
        scrap_percent: c.scrap_percent,
        is_optional: c.is_optional,
        notes: c.notes,
        variant_id: variantId
      }));

      // Merge: Other variants' components + This variant's updated components
      const componentsToSave = [...otherVariantsComponents, ...componentsForThisVariant];

      console.log(`[BOMEditor] Sending ${componentsToSave.length} total components (${componentsForThisVariant.length} for variant ${variantId}, ${otherVariantsComponents.length} from others)`);
      console.log('[BOMEditor] Components to save:', componentsToSave);

      // Save the complete merged list
      const response = await api.post(`/bom/${bomId}/components`, {
        components: componentsToSave,
        change_description: `Component updates for variant ${variantId}`
      });

      console.log(`[BOMEditor] Save successful, backend response:`, response.data);
      setUnsavedChanges(false);

      // CRITICAL: Reload ALL components (not just this variant's) to update allComponents properly
      // This ensures other variants' data is preserved in state
      try {
        const reloadResponse = await api.get(`/bom/${bomId}`);
        const allReloadedComponents = reloadResponse.data?.components || [];
        console.log(`[BOMEditor] Reloaded ${allReloadedComponents.length} total components from DB after save`);
        
        // Update allComponents with ALL components from DB
        setAllComponents(allReloadedComponents);
      } catch (err) {
        console.log('Could not reload all components:', err.message);
      }

      if (onComponentsChanged) {
        onComponentsChanged(updatedComponents);
      }

      showMessage(`Components updated for Variant ${variantId} and revision saved.`);
    } catch (err) {
      console.error('Error saving changes:', err);
      showError(err, 'Error saving components');
      throw err;
    }
  };

  // Calculate component cost
  const calculateComponentCost = (component) => {
    const quantity = component.quantity || 1;
    const scrapAdjusted = quantity * (1 + (component.scrap_percent || 0) / 100);
    const unitCost = component.unit_cost || 0;
    return scrapAdjusted * unitCost;
  };

  return (
    <div className="space-y-6">
      {/* Warning when no variant is selected */}
      {!variantId && (
        <div className="bg-yellow-50 border-2 border-yellow-300 rounded-xl p-4">
          <p className="text-yellow-800 font-medium">⚠️ No BOM Type Selected</p>
          <p className="text-sm text-yellow-700 mt-1">Select a BOM Type from the left sidebar to add or edit components for a specific variant.</p>
        </div>
      )}

      {/* Header with unsaved indicator */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">BOM Components</h2>
          {variantId && (
            <p className="text-sm text-indigo-600 font-medium">Editing variant-specific components</p>
          )}
          {unsavedChanges && (
            <p className="text-sm text-amber-600 font-medium">Unsaved changes (will auto-save)</p>
          )}
        </div>
        {!readOnly && (
          <button
            onClick={() => {
              if (!variantId) {
                showMessage('Please select a BOM Type from the left sidebar first');
                return;
              }
              loadMaterials();
              setShowAddModal(true);
            }}
            disabled={!variantId}
            className={`px-4 py-2 rounded-xl font-semibold shadow-lg transition-all flex items-center gap-2 ${
              variantId
                ? 'bg-nav-active text-on-nav-active hover:shadow-md'
                : 'bg-slate-300 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Plus size={16} /> Add Component
          </button>
        )}
      </div>

      {/* Components Table */}
      <div className="bg-white rounded-card border border-slate-200 overflow-hidden">
        {components.length === 0 ? (
          <div className="p-8 text-center text-slate-500">
            {variantId ? (
              <div className="space-y-4">
                <div>
                  <p className="font-semibold text-slate-700 mb-2">No Components in This BOM Type Yet</p>
                  <p className="text-sm mb-4">This BOM Type (Variant {variantId}) doesn't have any components assigned yet.</p>
                  <button
                    onClick={() => {
                      loadMaterials();
                      setShowAddModal(true);
                    }}
                    className="px-4 py-2 bg-brand text-on-brand rounded-control font-semibold shadow-lg hover:shadow-md transition-all flex items-center gap-2 mx-auto"
                  >
                    <Plus size={16} /> Add First Component
                  </button>
                </div>
              </div>
            ) : (
              <p>Select a BOM Type from the left sidebar to view or add components.</p>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-sunken border-b border-slate-200">
                <tr>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-slate-900">Seq</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-slate-900">Component</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-slate-900">Quantity</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-slate-900">Scrap %</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-slate-900">Requirement</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-slate-900">Type</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-slate-900">Unit Cost</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-slate-900">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {components.map((comp, idx) => (
                  <tr key={comp.id || idx} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4 text-sm font-mono text-slate-600">{comp.sequence}</td>
                    <td className="px-6 py-4 text-sm">
                      <button
                        onClick={() => setExpandedComponent(expandedComponent === idx ? null : idx)}
                        className="flex items-center gap-2 text-indigo-600 hover:text-indigo-700 font-medium"
                      >
                        {comp.component_code} - {comp.component_name}
                        <ChevronDown size={16} className={expandedComponent === idx ? 'rotate-180' : ''} />
                      </button>
                    </td>
                    <td className="px-6 py-4 text-sm font-semibold text-slate-900">
                      {comp.quantity} {comp.uom}
                    </td>
                    <td className="px-6 py-4 text-sm">
                      <span className={comp.scrap_percent > 0 ? 'text-amber-600 font-medium' : 'text-slate-600'}>
                        {comp.scrap_percent}%
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm">
                      <span
                        className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${
                          comp.is_optional
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {comp.is_optional ? 'Optional' : 'Required'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm">
                      <StatusBadge status={comp.component_material_type} />
                    </td>
                    <td className="px-6 py-4 text-sm font-mono font-bold">
                      {formatCurrency(comp.unit_cost || 0)}
                    </td>
                    <td className="px-6 py-4 text-sm">
                      {!readOnly ? (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleEditComponent(comp)}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Edit component"
                          >
                            <Edit2 size={16} />
                          </button>
                          <button
                            onClick={() => handleRemoveComponent(comp.id)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Remove component"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      ) : (
                        <span className="text-slate-500 text-xs">Read-only</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Expanded Component Details */}
      {expandedComponent !== null && components[expandedComponent] && (
        <ComponentDetails
          component={components[expandedComponent]}
          onEdit={() => handleEditComponent(components[expandedComponent])}
          onClose={() => setExpandedComponent(null)}
        />
      )}

      {/* Add Component Modal */}
      {showAddModal && (
        <AddComponentModal
          onClose={() => setShowAddModal(false)}
          onAdd={handleAddComponent}
        />
      )}

      {/* Edit Component Modal */}
      {editingId && editFormData && (
        <EditComponentModal
          component={editFormData}
          onClose={() => {
            setEditingId(null);
            setEditFormData(null);
          }}
          onSave={handleSaveEdit}
        />
      )}

      {/* BOM Summary */}
      {variantId && (
        <div className="bg-success-soft border-2 border-line rounded-card p-6">
          <p className="text-xs font-semibold text-emerald-700 uppercase tracking-wider mb-4">Variant {variantId} Component Summary</p>
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-white rounded-card p-4 border border-emerald-200">
              <p className="text-sm text-slate-700 font-medium">Components in This Type</p>
              <p className="text-2xl font-bold text-emerald-900 mt-1">{components.length}</p>
            </div>
            <div className="bg-white rounded-card p-4 border border-emerald-200">
              <p className="text-sm text-slate-700 font-medium">Avg Scrap %</p>
              <p className="text-2xl font-bold text-amber-900 mt-1">
                {components.length > 0
                  ? (components.reduce((sum, c) => sum + (c.scrap_percent || 0), 0) / components.length).toFixed(1)
                  : '0'}%
              </p>
            </div>
            <div className="bg-white rounded-card p-4 border border-emerald-200">
              <p className="text-sm text-slate-700 font-medium">Total Material Cost</p>
              <p className="text-2xl font-bold text-indigo-900 mt-1">
                {formatCurrency(
                  components.reduce((sum, c) => sum + calculateComponentCost(c), 0)
                )}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Component Details Panel
function ComponentDetails({ component, onEdit, onClose }) {
  return (
    <div className="bg-highlight-soft rounded-lg border border-line p-6">
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="text-lg font-bold text-slate-900">{component.component_name}</h3>
          <p className="text-sm text-slate-600">{component.component_code}</p>
        </div>
        <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
          <X size={20} />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="text-xs text-slate-600 font-semibold uppercase">Quantity</p>
          <p className="text-lg font-bold text-slate-900">{component.quantity} {component.uom}</p>
        </div>
        <div>
          <p className="text-xs text-slate-600 font-semibold uppercase">Material Type</p>
          <p className="text-lg font-bold text-slate-900">{component.component_material_type}</p>
        </div>
        <div>
          <p className="text-xs text-slate-600 font-semibold uppercase">Scrap %</p>
          <p className="text-lg font-bold text-slate-900">{component.scrap_percent}%</p>
        </div>
        <div>
          <p className="text-xs text-slate-600 font-semibold uppercase">Unit Cost</p>
          <p className="text-lg font-bold text-slate-900">{formatCurrency(component.unit_cost || 0)}</p>
        </div>
        <div>
          <p className="text-xs text-slate-600 font-semibold uppercase">Requirement</p>
          <p className={`text-lg font-bold ${component.is_optional ? 'text-amber-700' : 'text-emerald-700'}`}>
            {component.is_optional ? 'Optional' : 'Required'}
          </p>
        </div>
      </div>

      {component.notes && (
        <div className="mt-4 p-4 bg-white rounded-card border border-slate-200">
          <p className="text-xs text-slate-600 font-semibold uppercase mb-2">Notes</p>
          <p className="text-slate-700">{component.notes}</p>
        </div>
      )}

      <div className="mt-4 flex gap-2">
        <button
          onClick={onEdit}
          className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
        >
          <Edit2 size={16} /> Edit Component
        </button>
      </div>
    </div>
  );
}

// Add Component Modal
function AddComponentModal({ onClose, onAdd }) {
  const [formData, setFormData] = useState({
    component_id: '',
    quantity: 1,
    uom: 'PC',
    scrap_percent: 0,
    is_optional: false,
    notes: ''
  });
  const [materials, setMaterials] = useState([]);
  const [loadingMaterials, setLoadingMaterials] = useState(true);
  const [error, setError] = useState('');

  // Load finished goods materials only
  useEffect(() => {
    const loadMaterials = async () => {
      try {
        setLoadingMaterials(true);
        setError('');
        // Load only Finished Goods for components
        const mats = await materialService.getMaterials('FG');
        setMaterials(mats || []);
        console.log('Loaded finished goods materials:', mats);
      } catch (err) {
        console.error('Error loading finished goods:', err);
        setError('Failed to load finished goods');
        setMaterials([]);
      } finally {
        setLoadingMaterials(false);
      }
    };

    loadMaterials();
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.component_id) {
      showMessage('Please select a component material');
      return;
    }
    return onAdd(formData);
  };

  return (
    <Modal isOpen={true} onClose={onClose}>
      <div className="bg-white rounded-overlay p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <h2 className="text-2xl font-bold text-slate-900 mb-2">Add Component to BOM</h2>
        <p className="text-sm text-slate-600 mb-6">Select a finished good to add as a component</p>

        <ManagedForm onSubmit={handleSubmit} className="space-y-6">
          {/* Error Messages */}
          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
              <AlertCircle size={18} className="text-red-600 flex-shrink-0" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          {/* Material Selection - Styled like Material Master */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              <Package size={16} className="inline mr-2 text-indigo-600" />
              Finished Good Component *
            </label>
            {loadingMaterials ? (
              <div className="flex items-center justify-center py-8 border-2 border-dashed border-slate-200 rounded-lg">
                <Loader size={20} className="text-indigo-600 animate-spin mr-2" />
                <span className="text-slate-600">Loading finished goods...</span>
              </div>
            ) : materials.length === 0 ? (
              <div className="px-4 py-6 text-center border-2 border-dashed border-slate-200 rounded-lg bg-slate-50">
                <Package size={24} className="mx-auto text-slate-400 mb-2" />
                <p className="text-slate-500">No finished goods available</p>
                <p className="text-xs text-slate-500 mt-1">Create finished goods materials first</p>
              </div>
            ) : (
              <select
                value={formData.component_id}
                onChange={(e) => setFormData({ ...formData, component_id: e.target.value })}
                className="w-full px-4 py-3 border-2 border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent font-medium"
                required
              >
                <option value="">-- Select a Finished Good --</option>
                {materials.map(mat => (
                  <option key={mat.id} value={mat.id}>
                    {mat.code} - {mat.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Quantity and UOM */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                <TrendingUp size={14} className="inline mr-1 text-amber-600" />
                Quantity *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={formData.quantity}
                onChange={(e) => setFormData({ ...formData, quantity: parseFloat(e.target.value) || 1 })}
                className="w-full px-4 py-3 border-2 border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent font-medium"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                <Package size={14} className="inline mr-1 text-emerald-600" />
                UOM *
              </label>
              <input
                type="text"
                value={formData.uom}
                onChange={(e) => setFormData({ ...formData, uom: e.target.value.toUpperCase() })}
                className="w-full px-4 py-3 border-2 border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent font-medium"
                placeholder="PC, KG, etc"
                required
              />
            </div>
          </div>

          {/* Scrap Percentage */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              <TrendingUp size={14} className="inline mr-1 text-orange-600" />
              Scrap %
            </label>
            <input
              type="number"
              step="0.1"
              min="0"
              max="100"
              value={formData.scrap_percent}
              onChange={(e) => setFormData({ ...formData, scrap_percent: parseFloat(e.target.value) || 0 })}
              className="w-full px-4 py-3 border-2 border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent font-medium"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Notes (Optional)</label>
            <textarea
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="w-full px-4 py-3 border-2 border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent font-medium"
              rows="2"
              placeholder="Add notes about this component..."
            />
          </div>

          {/* Optional Flag */}
          <label className="flex items-center gap-3 p-4 bg-slate-50 rounded-lg border-2 border-slate-200 cursor-pointer hover:bg-slate-100 transition-colors">
            <input
              type="checkbox"
              checked={formData.is_optional}
              onChange={(e) => setFormData({ ...formData, is_optional: e.target.checked })}
              className="w-5 h-5 rounded accent-indigo-600"
            />
            <span className="text-sm font-semibold text-slate-700">Optional Component</span>
          </label>

          {/* Form Actions */}
          <div className="flex gap-3 pt-6 border-t-2 border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-3 border-2 border-slate-300 text-slate-700 rounded-lg font-semibold hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loadingMaterials || materials.length === 0}
              className="flex-1 px-4 py-3 bg-brand text-on-brand rounded-control font-semibold hover:shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Plus size={18} /> Add Component
            </button>
          </div>
        </ManagedForm>
      </div>
    </Modal>
  );
}

// Edit Component Modal
function EditComponentModal({ component, onClose, onSave }) {
  const [formData, setFormData] = useState(component);

  const handleSubmit = (e) => {
    e.preventDefault();
    return onSave(formData);
  };

  return (
    <Modal isOpen={true} onClose={onClose}>
      <div className="bg-white rounded-card p-5 max-w-lg w-full">
        <h2 className="text-2xl font-bold text-slate-900 mb-6">Edit Component</h2>

        <ManagedForm onSubmit={handleSubmit} className="space-y-4">
          <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
            <p className="text-sm text-slate-600 font-medium">{component.component_name}</p>
            <p className="text-xs text-slate-500">{component.component_code}</p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Quantity</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={formData.quantity}
                onChange={(e) => setFormData({ ...formData, quantity: parseFloat(e.target.value) })}
                className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Scrap %</label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="100"
                value={formData.scrap_percent}
                onChange={(e) => setFormData({ ...formData, scrap_percent: parseFloat(e.target.value) })}
                className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Notes</label>
            <textarea
              value={formData.notes || ''}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              rows="3"
            />
          </div>

          <label className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 bg-slate-50">
            <input
              type="checkbox"
              checked={Boolean(formData.is_optional)}
              onChange={(e) => setFormData({ ...formData, is_optional: e.target.checked })}
              className="h-4 w-4 accent-indigo-600"
            />
            <span className="text-sm font-medium text-slate-700">
              Optional component (unchecked means required)
            </span>
          </label>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-slate-200 text-slate-700 rounded-lg font-medium hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
            >
              <Save size={16} /> Save Changes
            </button>
          </div>
        </ManagedForm>
      </div>
    </Modal>
  );
}
