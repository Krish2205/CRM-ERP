import { ManagedForm } from "@/shared/ui/forms/FormPatterns.jsx";
import React, { useState, useEffect, useCallback } from 'react';
import { Package, Plus, Edit2, Trash2, ChevronRight, AlertCircle } from 'lucide-react';
import { bomService } from '@/features/manufacturing/bom/api/bomApi.js';
import Modal from '@/shared/ui/overlay/Modal.jsx';

/**
 * BOM Component Type Selector
 * Displays all BOM variants for a material and allows creating new types
 * Each variant represents a different configuration (e.g., Red Bag, Blue Bag)
 */
export default function BOMComponentTypeSelector({ 
  materialId, 
  onVariantSelected, 
  selectedVariantId = null,
  refreshKey = 0,
  isSidebar = false
}) {
  const [variants, setVariants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [characteristics, setCharacteristics] = useState([]);

  // Load variants on mount and when materialId or refreshKey changes
  const loadVariants = useCallback(async () => {
    if (!materialId) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // Get all variants for this material
      const summary = await bomService.getMaterialVariants(materialId);
      setVariants(summary.variants || []);
      setCharacteristics(summary.characteristics || []);
    } catch (err) {
      console.error('Error loading variants:', err);
      setError('Failed to load BOM variants');
    } finally {
      setLoading(false);
    }
  }, [materialId]);

  useEffect(() => {
    loadVariants();
  }, [loadVariants, refreshKey]);

  if (loading) {
    return (
      <div className="bg-white rounded-card border border-slate-200 p-5">
        <h3 className="text-lg font-bold text-slate-900 mb-4">📦 BOM Types</h3>
        <div className="flex items-center justify-center py-8">
          <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mr-3" />
          <p className="text-slate-500">Loading BOM variants...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-card border border-slate-200 p-5">
        <h3 className="text-lg font-bold text-slate-900 mb-4">📦 BOM Types</h3>
        <div className="bg-red-50 border border-red-200 rounded-xl p-4">
          <div className="flex items-start gap-3">
            <AlertCircle size={20} className="text-red-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-red-900">Error Loading Variants</p>
              <p className="text-sm text-red-700 mt-1">{error}</p>
              <button
                onClick={loadVariants}
                className="mt-2 text-sm font-medium text-red-600 hover:text-red-700 underline"
              >
                Try Again
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (variants.length === 0) {
    return (
      <div className="bg-white rounded-card border border-slate-200 p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-900">📦 BOM Types</h3>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-3 py-1 bg-brand text-on-brand rounded-control text-sm font-medium hover:bg-brand-hover transition-colors flex items-center gap-1"
          >
            <Plus size={14} /> Create Type
          </button>
        </div>

        <div className="bg-slate-50 border-2 border-dashed border-slate-300 rounded-xl p-12 text-center">
          <Package size={40} className="text-slate-400 mx-auto mb-3" />
          <p className="text-slate-600 font-medium">No BOM Types Created Yet</p>
          <p className="text-sm text-slate-500 mt-2">
            Create BOM variants/types for different configurations (e.g., Red Bag, Blue Bag)
          </p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="mt-4 px-4 py-2 bg-brand text-on-brand rounded-control font-medium hover:bg-brand-hover transition-colors"
          >
            Create First Type
          </button>
        </div>

        {showCreateModal && (
          <CreateBOMTypeModal
            materialId={materialId}
            characteristics={characteristics}
            onClose={() => setShowCreateModal(false)}
            onSuccess={() => {
              setShowCreateModal(false);
              loadVariants();
            }}
          />
        )}
      </div>
    );
  }

  return (
    <div className={isSidebar ? '' : 'bg-white rounded-lg border border-slate-200 p-6'}>
      {!isSidebar && (
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-lg font-bold text-slate-900">📦 BOM Types</h3>
            <p className="text-sm text-slate-500">
              {variants.length} configuration{variants.length !== 1 ? 's' : ''} available
            </p>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 bg-brand text-on-brand rounded-control font-semibold shadow-lg hover:shadow-md transition-all flex items-center gap-2"
          >
            <Plus size={16} /> Create Type
          </button>
        </div>
      )}

      {/* Variants Container */}
      <div className={isSidebar ? 'space-y-2' : 'flex overflow-x-auto gap-4 pb-4 scrollbar-thin scrollbar-thumb-slate-300 scrollbar-track-slate-100'}>
        {variants.map((variant) => (
          <div
            key={variant.id}
            onClick={() => onVariantSelected(variant.id)}
            className={`rounded-xl border-2 p-4 cursor-pointer transition-all ${
              isSidebar 
                ? 'w-full flex items-center gap-3'
                : 'flex-shrink-0 w-80'
            } ${
              selectedVariantId === variant.id
                ? 'border-indigo-600 bg-indigo-50 shadow-lg'
                : 'border-slate-200 hover:border-slate-300 hover:shadow-md bg-white'
            }`}
          >
            {/* Sidebar Layout */}
            {isSidebar ? (
              <>
                <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center flex-shrink-0 text-white font-bold text-sm">
                  {variant.variant_code?.charAt(0) || variant.variant_name?.charAt(0) || 'V'}
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className={`font-bold text-sm truncate ${
                    selectedVariantId === variant.id
                      ? 'text-indigo-900'
                      : 'text-slate-900'
                  }`}>
                    {variant.variant_name || variant.variant_code}
                  </h4>
                  <p className="text-xs text-slate-500 font-mono truncate">{variant.variant_code}</p>
                </div>
                {selectedVariantId === variant.id && (
                  <div className="w-5 h-5 rounded-full bg-nav-active text-on-nav-active flex items-center justify-center flex-shrink-0">
                    <ChevronRight size={14} />
                  </div>
                )}
              </>
            ) : (
              // Grid Layout (original)
              <>
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <h4 className={`font-bold ${
                      selectedVariantId === variant.id
                        ? 'text-indigo-900'
                        : 'text-slate-900'
                    }`}>
                      {variant.variant_name || variant.variant_code}
                    </h4>
                    <p className="text-xs text-slate-500 font-mono">{variant.variant_code}</p>
                  </div>
                  {selectedVariantId === variant.id && (
                    <div className="w-6 h-6 rounded-full bg-nav-active text-on-nav-active flex items-center justify-center flex-shrink-0">
                      <ChevronRight size={16} />
                    </div>
                  )}
                </div>

                {/* Characteristics Display */}
                {variant.selections && Object.keys(variant.selections).length > 0 && (
                  <div className="mb-3 space-y-1">
                    {Object.entries(variant.selections).map(([key, value]) => (
                      <div key={key} className="text-xs">
                        <span className="font-medium text-slate-600">{key}:</span>
                        <span className="ml-1 text-slate-700">{value}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Description */}
                {variant.description && (
                  <p className="text-xs text-slate-600 mb-3 italic">{variant.description}</p>
                )}

                {/* Status Badge */}
                <div className={`inline-block px-2 py-1 rounded text-xs font-medium ${
                  variant.is_active
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-slate-100 text-slate-600'
                }`}>
                  {variant.is_active ? '✓ Active' : '○ Inactive'}
                </div>
              </>
            )}
          </div>
        ))}
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <CreateBOMTypeModal
          materialId={materialId}
          characteristics={characteristics}
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => {
            setShowCreateModal(false);
            loadVariants();
          }}
        />
      )}
    </div>
  );
}

// Create BOM Type Modal Component
function CreateBOMTypeModal({ materialId, characteristics, onClose, onSuccess }) {
  const [formData, setFormData] = React.useState({
    variant_name: '',
    variant_code: '',
    selections: {},
    description: '',
    notes: ''
  });
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState(null);

  const handleCharacteristicChange = (charCode, value) => {
    setFormData({
      ...formData,
      selections: {
        ...formData.selections,
        [charCode]: value
      }
    });

    // Auto-generate variant code if not manually set
    if (!formData.variant_code) {
      const codes = Object.entries({
        ...formData.selections,
        [charCode]: value
      })
        .map(([, v]) => v?.substring(0, 2)?.toUpperCase())
        .filter(Boolean);
      
      if (codes.length > 0) {
        setFormData(prev => ({
          ...prev,
          variant_code: `VARIANT-${codes.join('-')}`
        }));
      }
    }

    // Auto-generate variant name
    const names = Object.entries({
      ...formData.selections,
      [charCode]: value
    })
      .map(([, v]) => v)
      .filter(Boolean);
    
    if (names.length > 0 && !formData.variant_name) {
      setFormData(prev => ({
        ...prev,
        variant_name: names.join(' - ')
      }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validate required selections
    const requiredChars = characteristics.filter(c => c.is_required);
    const missingRequired = requiredChars.filter(
      c => !formData.selections[c.char_code]
    );

    if (missingRequired.length > 0) {
      setError(`Please select: ${missingRequired.map(c => c.char_name).join(', ')}`);
      return;
    }

    if (!formData.variant_name) {
      setError('Variant name is required');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const payload = {
        material_id: materialId,
        variant_name: formData.variant_name,
        variant_code: formData.variant_code || `VAR-${Date.now()}`,
        selections: formData.selections,
        description: formData.description,
        notes: formData.notes,
        bom_components: [] // Will be populated by user in editor
      };

      await bomService.createBOMVariant(payload);
      onSuccess();
    } catch (err) {
      console.error('Error creating variant:', err);
      setError(err.message || 'Failed to create BOM variant');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={true} onClose={onClose}>
      <div className="bg-white rounded-overlay p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <h2 className="text-2xl font-bold text-slate-900 mb-6">Create New BOM Type</h2>

        {error && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-xl">
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        <ManagedForm onSubmit={handleSubmit} className="space-y-6">
          {/* Characteristics Selection */}
          {characteristics.length > 0 && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                Select Characteristics
              </h3>
              <div className="grid grid-cols-1 gap-4">
                {characteristics.map((char) => (
                  <div key={char.id}>
                    <label className="block text-sm font-medium text-slate-900 mb-2">
                      {char.char_name}
                      {char.is_required && <span className="text-red-500 ml-1">*</span>}
                    </label>
                    <select
                      value={formData.selections[char.char_code] || ''}
                      onChange={(e) => handleCharacteristicChange(char.char_code, e.target.value)}
                      className={`w-full px-4 py-2 rounded-lg border focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                        !formData.selections[char.char_code] && char.is_required
                          ? 'border-red-300 bg-red-50'
                          : 'border-slate-300 bg-white'
                      }`}
                      required={char.is_required}
                    >
                      <option value="">-- Select --</option>
                      {char.values.map((value) => (
                        <option key={value.id} value={value.value_code}>
                          {value.value_description || value.value_code}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Type Name */}
          <div>
            <label className="block text-sm font-medium text-slate-900 mb-2">
              Type Name *
            </label>
            <input
              type="text"
              value={formData.variant_name}
              onChange={(e) => setFormData({ ...formData, variant_name: e.target.value })}
              placeholder="e.g., Red Canvas Bag Large"
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              required
            />
          </div>

          {/* Type Code */}
          <div>
            <label className="block text-sm font-medium text-slate-900 mb-2">
              Type Code (Auto-generated)
            </label>
            <input
              type="text"
              value={formData.variant_code}
              onChange={(e) => setFormData({ ...formData, variant_code: e.target.value })}
              placeholder="VARIANT-RED-LARGE"
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono text-sm"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-slate-900 mb-2">
              Description
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Add description for this BOM type..."
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              rows="2"
            />
          </div>

          {/* Form Actions */}
          <div className="flex gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-3 border border-slate-300 text-slate-700 rounded-lg font-medium hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-3 bg-brand text-on-brand rounded-control font-medium hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Plus size={16} />
                  Create Type
                </>
              )}
            </button>
          </div>
        </ManagedForm>
      </div>
    </Modal>
  );
}
