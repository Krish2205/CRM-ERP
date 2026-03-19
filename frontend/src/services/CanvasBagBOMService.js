/**
 * Canvas Bag Multi-BOM Frontend Integration
 * 
 * This file provides React hooks, services, and components to work with
 * the Canvas Bag multi-BOM system on the frontend.
 */

// ============================================================================
// API SERVICE LAYER
// ============================================================================

class CanvasBagBOMService {
  baseURL = '/api/bom-variants';

  /**
   * Get all characteristics and their values for Canvas Bag (or any material)
   * @param {number} materialId - Material ID (1 for Canvas Bag)
   * @returns {Promise<Array>} Array of characteristics with values
   */
  async getCharacteristics(materialId) {
    try {
      const response = await fetch(`${this.baseURL}/${materialId}/characteristics`);
      if (!response.ok) throw new Error('Failed to fetch characteristics');
      return await response.json();
    } catch (error) {
      console.error('Error fetching characteristics:', error);
      throw error;
    }
  }

  /**
   * Get all BOM variants for a material with their characteristic selections
   * @param {number} materialId - Material ID
   * @returns {Promise<Object>} Summary with characteristics and variants
   */
  async getMaterialVariants(materialId) {
    try {
      const response = await fetch(`${this.baseURL}/${materialId}`);
      if (!response.ok) throw new Error('Failed to fetch variants');
      return await response.json();
    } catch (error) {
      console.error('Error fetching variants:', error);
      throw error;
    }
  }

  /**
   * Create a new BOM variant with characteristic selections
   * @param {Object} variantData - Variant creation payload
   * @returns {Promise<Object>} Created BOM variant
   */
  async createBOMVariant(variantData) {
    try {
      const response = await fetch(this.baseURL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(variantData)
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || 'Failed to create BOM variant');
      }
      return await response.json();
    } catch (error) {
      console.error('Error creating BOM variant:', error);
      throw error;
    }
  }

  /**
   * Get a specific BOM variant by ID
   * @param {number} variantId - Variant ID
   * @returns {Promise<Object>} BOM variant details
   */
  async getVariant(variantId) {
    try {
      const response = await fetch(`${this.baseURL}/variant/${variantId}`);
      if (!response.ok) throw new Error('Failed to fetch variant');
      return await response.json();
    } catch (error) {
      console.error('Error fetching variant:', error);
      throw error;
    }
  }

  /**
   * Update a BOM variant
   * @param {number} variantId - Variant ID
   * @param {Object} updateData - Update payload
   * @returns {Promise<Object>} Updated variant
   */
  async updateVariant(variantId, updateData) {
    try {
      const response = await fetch(`${this.baseURL}/variant/${variantId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData)
      });
      if (!response.ok) throw new Error('Failed to update variant');
      return await response.json();
    } catch (error) {
      console.error('Error updating variant:', error);
      throw error;
    }
  }

  /**
   * Delete a BOM variant
   * @param {number} variantId - Variant ID
   * @returns {Promise<void>}
   */
  async deleteVariant(variantId) {
    try {
      const response = await fetch(`${this.baseURL}/variant/${variantId}`, {
        method: 'DELETE'
      });
      if (!response.ok) throw new Error('Failed to delete variant');
    } catch (error) {
      console.error('Error deleting variant:', error);
      throw error;
    }
  }

  /**
   * Get all BOM variants with filters
   * @param {number} materialId - Filter by material ID (optional)
   * @param {boolean} isActive - Filter by active status (optional)
   * @param {number} skip - Pagination offset
   * @param {number} limit - Pagination limit
   * @returns {Promise<Array>} List of variants
   */
  async listVariants(materialId = null, isActive = null, skip = 0, limit = 100) {
    try {
      let url = `${this.baseURL}/search/all?skip=${skip}&limit=${limit}`;
      if (materialId) url += `&material_id=${materialId}`;
      if (isActive !== null) url += `&is_active=${isActive}`;

      const response = await fetch(url);
      if (!response.ok) throw new Error('Failed to fetch variants');
      return await response.json();
    } catch (error) {
      console.error('Error listing variants:', error);
      throw error;
    }
  }
}

export const bomService = new CanvasBagBOMService();

// ============================================================================
// REACT HOOKS
// ============================================================================

import { useState, useCallback, useEffect } from 'react';

/**
 * Hook to manage Canvas Bag characteristics
 */
export function useCanvasBagCharacteristics(materialId = 1) {
  const [characteristics, setCharacteristics] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchCharacteristics = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await bomService.getCharacteristics(materialId);
      setCharacteristics(data);
    } catch (err) {
      setError(err.message);
      console.error('Failed to load characteristics:', err);
    } finally {
      setLoading(false);
    }
  }, [materialId]);

  useEffect(() => {
    fetchCharacteristics();
  }, [fetchCharacteristics]);

  return { characteristics, loading, error, refetch: fetchCharacteristics };
}

/**
 * Hook to manage BOM variants for a material
 */
export function useCanvasBagVariants(materialId = 1) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchVariants = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await bomService.getMaterialVariants(materialId);
      setSummary(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [materialId]);

  useEffect(() => {
    fetchVariants();
  }, [fetchVariants]);

  return { summary, loading, error, refetch: fetchVariants };
}

/**
 * Hook to handle BOM variant creation
 */
export function useBOMVariantCreation() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const createVariant = useCallback(async (variantData) => {
    try {
      setLoading(true);
      setError(null);
      const result = await bomService.createBOMVariant(variantData);
      return result;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { createVariant, loading, error };
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Generate a variant code from selections
 * @param {string} materialCode - Material code (e.g., "CANVAS-BAG")
 * @param {Object} selections - Selections object
 * @returns {string} Generated variant code
 */
export function generateVariantCode(materialCode, selections) {
  const codes = Object.values(selections)
    .map(v => v.substring(0, 3).toUpperCase())
    .join('-');
  return `${materialCode}-${codes}`.substring(0, 100);
}

/**
 * Generate variant name from selections
 * @param {Object} selections - Selections object
 * @param {Array} characteristics - Characteristics array
 * @returns {string} Human-readable variant name
 */
export function generateVariantName(selections, characteristics) {
  const charMap = {};
  characteristics.forEach(c => {
    charMap[c.char_code] = c.char_name;
  });

  const parts = Object.entries(selections).map(([charCode, valueCode]) => {
    const charName = charMap[charCode] || charCode;
    return `${valueCode}`;
  });

  return parts.join(' ');
}

/**
 * Format selections for display
 * @param {Object} selections - Selections object
 * @returns {string} Formatted string
 */
export function formatSelections(selections) {
  return Object.entries(selections)
    .map(([key, value]) => `${key}: ${value}`)
    .join(', ');
}

/**
 * Validate characteristic selections against requirements
 * @param {Object} selections - Selections object
 * @param {Array} characteristics - Characteristics array
 * @returns {Object} Validation result { valid: boolean, errors: string[] }
 */
export function validateSelections(selections, characteristics) {
  const errors = [];

  characteristics.forEach(char => {
    if (char.is_required && !selections[char.char_code]) {
      errors.push(`${char.char_name} is required`);
    }
  });

  return {
    valid: errors.length === 0,
    errors
  };
}

// ============================================================================
// REACT COMPONENTS
// ============================================================================

import React from 'react';

/**
 * Component to display and manage characteristic selections
 */
export function CharacteristicSelector({ characteristics, onSelectionsChange }) {
  const [selections, setSelections] = React.useState({});
  const [errors, setErrors] = React.useState({});

  const handleChange = (charCode, value) => {
    const newSelections = { ...selections, [charCode]: value };
    setSelections(newSelections);
    onSelectionsChange(newSelections);
  };

  return (
    <div className="characteristic-selector">
      <h3>Select Canvas Bag Characteristics</h3>
      
      {characteristics.map(char => (
        <div key={char.id} className="characteristic-group">
          <label className={char.is_required ? 'required' : ''}>
            {char.char_name}
            {char.is_required && <span className="asterisk">*</span>}
          </label>
          
          <select
            value={selections[char.char_code] || ''}
            onChange={e => handleChange(char.char_code, e.target.value)}
            className={errors[char.char_code] ? 'error' : ''}
          >
            <option value="">-- Select {char.char_name} --</option>
            {char.values.map(value => (
              <option key={value.id} value={value.value_code}>
                {value.value_description || value.value_code}
              </option>
            ))}
          </select>
          
          {errors[char.char_code] && (
            <span className="error-text">{errors[char.char_code]}</span>
          )}
        </div>
      ))}
    </div>
  );
}

/**
 * Component to display all BOM variants for a material
 */
export function BOMVariantsList({ variants }) {
  return (
    <div className="variants-list">
      <h3>Canvas Bag Variants</h3>
      <table>
        <thead>
          <tr>
            <th>Variant Code</th>
            <th>Variant Name</th>
            <th>Characteristics</th>
            <th>BOM Number</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {variants.map(variant => (
            <tr key={variant.id}>
              <td>{variant.variant_code}</td>
              <td>{variant.variant_name}</td>
              <td>
                <small>{formatSelections(variant.selections)}</small>
              </td>
              <td>{variant.bom_number}</td>
              <td>
                <span className={variant.is_active ? 'active' : 'inactive'}>
                  {variant.is_active ? 'Active' : 'Inactive'}
                </span>
              </td>
              <td>
                <button>Edit</button>
                <button>View BOM</button>
                <button>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Complete form component for creating BOM variants
 */
export function CreateBOMVariantForm({ materialId = 1, onSuccess }) {
  const { characteristics, loading: charLoading } = useCanvasBagCharacteristics(materialId);
  const { createVariant, loading: creating, error } = useBOMVariantCreation();
  
  const [selections, setSelections] = React.useState({});
  const [variantName, setVariantName] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [bomComponents, setBomComponents] = React.useState([]);
  const [validationErrors, setValidationErrors] = React.useState([]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validate selections
    const validation = validateSelections(selections, characteristics);
    if (!validation.valid) {
      setValidationErrors(validation.errors);
      return;
    }

    try {
      const variantData = {
        material_id: materialId,
        variant_name: variantName || generateVariantName(selections, characteristics),
        variant_code: generateVariantCode('CANVAS-BAG', selections),
        selections,
        description,
        bom_components: bomComponents
      };

      const result = await createVariant(variantData);
      console.log('Created variant:', result);
      
      // Reset form
      setSelections({});
      setVariantName('');
      setDescription('');
      setBomComponents([]);
      setValidationErrors([]);
      
      if (onSuccess) {
        onSuccess(result);
      }
    } catch (err) {
      console.error('Failed to create variant:', err);
    }
  };

  if (charLoading) return <div>Loading characteristics...</div>;

  return (
    <form onSubmit={handleSubmit} className="create-variant-form">
      <h2>Create Canvas Bag BOM Variant</h2>

      {error && <div className="error">{error}</div>}
      
      {validationErrors.length > 0 && (
        <div className="validation-errors">
          <ul>
            {validationErrors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      <CharacteristicSelector
        characteristics={characteristics}
        onSelectionsChange={setSelections}
      />

      <div className="form-group">
        <label>Variant Name (Optional)</label>
        <input
          type="text"
          value={variantName}
          onChange={e => setVariantName(e.target.value)}
          placeholder={generateVariantName(selections, characteristics)}
        />
      </div>

      <div className="form-group">
        <label>Description</label>
        <textarea
          value={description}
          onChange={e => setDescription(e.target.value)}
          placeholder="Add any notes about this variant..."
        />
      </div>

      <button type="submit" disabled={creating}>
        {creating ? 'Creating...' : 'Create BOM Variant'}
      </button>
    </form>
  );
}

// ============================================================================
// DASHBOARD COMPONENT
// ============================================================================

/**
 * Complete dashboard for managing Canvas Bag BOMs
 */
export function CanvasBagBOMDashboard() {
  const materialId = 1; // Canvas Bag
  const { summary, loading: variantsLoading, refetch } = useCanvasBagVariants(materialId);
  const [activeTab, setActiveTab] = React.useState('create');

  const handleVariantCreated = (variant) => {
    alert(`✅ BOM Variant created: ${variant.variant_code}`);
    refetch(); // Refresh the variants list
  };

  return (
    <div className="canvas-bag-dashboard">
      <h1>Canvas Bag Multi-BOM Management</h1>

      <div className="tabs">
        <button
          className={activeTab === 'create' ? 'active' : ''}
          onClick={() => setActiveTab('create')}
        >
          Create Variant
        </button>
        <button
          className={activeTab === 'view' ? 'active' : ''}
          onClick={() => setActiveTab('view')}
        >
          View Variants
        </button>
      </div>

      <div className="tab-content">
        {activeTab === 'create' && (
          <CreateBOMVariantForm
            materialId={materialId}
            onSuccess={handleVariantCreated}
          />
        )}

        {activeTab === 'view' && (
          <>
            {variantsLoading ? (
              <div>Loading variants...</div>
            ) : summary ? (
              <div>
                <div className="material-info">
                  <h3>Material: {summary.material_name}</h3>
                  <p>Code: {summary.material_code}</p>
                  <p>Total Variants: {summary.total_variants}</p>
                </div>
                
                <div className="characteristics-info">
                  <h4>Applicable Characteristics:</h4>
                  <ul>
                    {summary.characteristics.map(char => (
                      <li key={char.id}>
                        {char.char_name}
                        {char.is_required && <span className="required">(Required)</span>}
                        - {char.values.length} values
                      </li>
                    ))}
                  </ul>
                </div>

                <BOMVariantsList variants={summary.variants} />
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

export default CanvasBagBOMDashboard;
