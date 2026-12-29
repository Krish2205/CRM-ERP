import { useState, useEffect } from 'react';
import { Save, X, AlertCircle } from 'lucide-react';
import { bomService } from '@/features/manufacturing/bom/api/bomApi.js';
import { showMessage } from '@/shared/lib/errors.js';

export default function CharacteristicsSelector({ 
  bomId, 
  materialId, 
  currentSelections = {},
  onSelectionsChanged,
  variantId = null,
  readOnly = false 
}) {
  const [characteristics, setCharacteristics] = useState([]);
  const [selections, setSelections] = useState(currentSelections);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [unsavedChanges, setUnsavedChanges] = useState(false);

  // Load characteristics for material
  useEffect(() => {
    const loadCharacteristics = async () => {
      if (!materialId) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);
        const chars = await bomService.getMaterialCharacteristics(materialId);
        setCharacteristics(chars || []);
      } catch (err) {
        console.error('Error loading characteristics:', err);
        setError('Failed to load characteristics. Material may not be configurable.');
      } finally {
        setLoading(false);
      }
    };

    loadCharacteristics();
  }, [materialId]);

  // Handle characteristic value change
  const handleCharacteristicChange = (charCode, value) => {
    const newSelections = {
      ...selections,
      [charCode]: value
    };
    setSelections(newSelections);
    setUnsavedChanges(true);
  };

  // Save selections using variant-specific API
  const handleSave = async () => {
    try {
      // Validate required characteristics
      const missingRequired = characteristics
        .filter(c => c.is_required && !selections[c.char_code])
        .map(c => c.char_name);

      if (missingRequired.length > 0) {
        setError(`Please select required characteristics: ${missingRequired.join(', ')}`);
        return;
      }

      setSaving(true);
      setError(null);

      console.log(`[CharacteristicsSelector] Saving characteristics for Variant ${variantId}:`, selections);

      // Save to backend using variant-specific API method
      if (bomId && variantId) {
        await bomService.updateBOMVariantCharacteristics(bomId, variantId, selections);
      } else if (bomId) {
        // Fallback for non-variant mode (shouldn't happen in new architecture)
        await bomService.updateBOMCharacteristics(bomId, selections);
      }

      setUnsavedChanges(false);
      
      if (onSelectionsChanged) {
        onSelectionsChanged(selections);
      }

      showMessage(`Characteristics updated for Variant ${variantId}.`);
    } catch (err) {
      console.error('Error saving characteristics:', err);
      setError('Failed to save characteristics: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  // Reset changes
  const handleReset = () => {
    setSelections(currentSelections);
    setUnsavedChanges(false);
    setError(null);
  };

  if (loading) {
    return (
      <div className="bg-white rounded-card shadow-raised border border-slate-200 p-5">
        <h3 className="text-lg font-bold text-slate-900 mb-4">⚙️ Characteristics Selection</h3>
        <div className="flex items-center justify-center py-8">
          <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mr-3" />
          <p className="text-slate-500">Loading characteristics...</p>
        </div>
      </div>
    );
  }

  if (characteristics.length === 0) {
    return (
      <div className="bg-white rounded-card shadow-raised border border-slate-200 p-5">
        <h3 className="text-lg font-bold text-slate-900 mb-4">⚙️ Characteristics Selection</h3>
        <div className="text-center py-8">
          <AlertCircle size={32} className="text-amber-500 mx-auto mb-3" />
          <p className="text-slate-500 text-sm">
            This material is not configured with characteristics
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-card shadow-raised border border-slate-200 p-5">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-bold text-slate-900">⚙️ Characteristics Selection</h3>
        {unsavedChanges && (
          <span className="px-3 py-1 bg-amber-100 text-amber-700 text-xs font-semibold rounded-full">
            Unsaved changes
          </span>
        )}
      </div>

      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-xl">
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {/* Characteristics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        {characteristics.map((char) => (
          <div key={char.id} className="space-y-2">
            <label htmlFor={`char-${char.id}`} className="block text-sm font-semibold text-slate-900">
              {char.char_name}
              {char.is_required && (
                <span className="ml-1 text-red-500 font-bold">*</span>
              )}
            </label>
            
            {char.values && char.values.length > 0 ? (
              <select
                id={`char-${char.id}`}
                disabled={readOnly}
                value={selections[char.char_code] || ''}
                onChange={(e) => handleCharacteristicChange(char.char_code, e.target.value)}
                className={`w-full px-4 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all ${
                  readOnly ? 'bg-slate-100 cursor-not-allowed' : 'bg-white hover:border-slate-400'
                } ${!selections[char.char_code] && char.is_required ? 'border-red-300 bg-red-50' : ''}`}
              >
                <option value="">-- Select {char.char_name} --</option>
                {char.values.map((value) => (
                  <option key={value.id} value={value.value_code}>
                    {value.value_description || value.value_code}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                disabled
                className="w-full px-4 py-2 rounded-xl border border-slate-300 bg-slate-100 text-slate-500"
                placeholder="No values available"
              />
            )}

            {char.unit && (
              <p className="text-xs text-slate-500 italic">Unit: {char.unit}</p>
            )}
          </div>
        ))}
      </div>

      {/* Save/Reset Buttons */}
      {!readOnly && (
        <div className="flex gap-3 pt-4 border-t border-slate-200">
          <button
            onClick={handleSave}
            disabled={!unsavedChanges || saving}
            className={`flex-1 px-4 py-2 rounded-xl font-semibold transition-all flex items-center justify-center gap-2 ${
              unsavedChanges && !saving
                ? 'bg-nav-active text-on-nav-active shadow-lg hover:shadow-md'
                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
            }`}
          >
            <Save size={16} />
            {saving ? 'Saving...' : 'Save Characteristics'}
          </button>

          {unsavedChanges && (
            <button
              onClick={handleReset}
              disabled={saving}
              className="px-4 py-2 rounded-xl font-semibold bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors flex items-center gap-2"
            >
              <X size={16} />
              Reset
            </button>
          )}
        </div>
      )}

      {readOnly && (
        <p className="text-xs text-slate-500 italic pt-4 border-t border-slate-200">
          View mode - characteristics cannot be edited
        </p>
      )}
    </div>
  );
}
