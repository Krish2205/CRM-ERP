import api from '@/shared/api/httpClient.js';

export const bomService = {
  // Get all BOMs
  getBOMs: async (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.material_id) params.append('material_id', filters.material_id);
    if (filters.status) params.append('status', filters.status);
    if (filters.bom_type) params.append('bom_type', filters.bom_type);
    if (filters.is_active !== undefined) params.append('is_active', filters.is_active);
    
    const url = `/bom${params.toString() ? '?' + params.toString() : ''}`;
    const response = await api.get(url);
    return response.data;
  },

  // Get BOM by material ID (returns first/primary BOM for material)
  getBOMByMaterialId: async (materialId) => {
    const boms = await bomService.getBOMs({ material_id: materialId, is_active: true });
    if (boms && boms.length > 0) {
      // Return the primary BOM or first one
      return boms.find(b => b.is_primary) || boms[0];
    }
    return null;
  },

  // Get BOM tree with cost rollup
  getBOMTree: async (bomId) => {
    const response = await api.get(`/bom/${bomId}/tree`);
    return response.data;
  },

  // Create new BOM
  createBOM: async (bomData) => {
    const response = await api.post('/bom', bomData);
    return response.data;
  },

  // Update BOM header
  updateBOM: async (bomId, updates) => {
    const response = await api.put(`/bom/${bomId}`, updates);
    return response.data;
  },

  // Update BOM components with auto-revision
  updateBOMComponents: async (bomId, components, changeDescription = 'Component updates') => {
    const response = await api.post(`/bom/${bomId}/components`, {
      components,
      change_description: changeDescription
    });
    return response.data;
  },

  // Delete BOM
  deleteBOM: async (bomId) => {
    const response = await api.delete(`/bom/${bomId}`);
    return response.data;
  },

  // Get revision history
  getRevisionHistory: async (bomId) => {
    const response = await api.get(`/bom/${bomId}/revisions`);
    return response.data || [];
  },

  // Compare two revisions
  compareBOMRevisions: async (bomId, revision1, revision2) => {
    const response = await api.post(`/bom/${bomId}/compare-revisions`, {
      revision_1: revision1,
      revision_2: revision2
    });
    return response.data;
  },

  // Submit for approval
  submitForApproval: async (bomId) => {
    const response = await api.post(`/bom/${bomId}/submit-approval`);
    return response.data;
  },

  // Approve BOM
  approveBOM: async (bomId, comments) => {
    const response = await api.post(`/bom/${bomId}/approve`, { comments });
    return response.data;
  },

  // Reject BOM
  rejectBOM: async (bomId, comments) => {
    const response = await api.post(`/bom/${bomId}/reject`, { comments });
    return response.data;
  },

  // Lock BOM
  lockBOM: async (bomId) => {
    const response = await api.post(`/bom/${bomId}/lock`);
    return response.data;
  },

  // ============ VARIANT-SPECIFIC METHODS (NEW) ============
  // All variant methods load full data and filter on client side for reliability

  // Get variant-specific BOM tree
  getBOMVariantTree: async (bomId, variantId) => {
    try {
      // Load full BOM tree and return as-is
      const response = await api.get(`/bom/${bomId}/tree`);
      console.log(`[API] Loaded BOM tree for bomId ${bomId}`);
      return response.data;
    } catch (err) {
      console.error(`Error fetching tree for variant ${variantId}:`, err);
      throw err;
    }
  },

  // Get variant-specific components
  getBOMVariantComponents: async (bomId, variantId) => {
    try {
      // Load full BOM and filter components by variant_id
      const response = await api.get(`/bom/${bomId}`);
      const allComponents = response.data?.components || [];
      
      // Filter by variant_id - components belong to this variant
      const filteredComponents = allComponents.filter(c => 
        c.variant_id === variantId || c.bom_variant_id === variantId
      );
      
      console.log(`[API] Loaded BOM ${bomId}: ${allComponents.length} total components, ${filteredComponents.length} for variant ${variantId}`);
      return filteredComponents;
    } catch (err) {
      console.error(`Error fetching components for variant ${variantId}:`, err);
      throw err;
    }
  },

  // Get variant-specific characteristics
  getBOMVariantCharacteristics: async (bomId, variantId) => {
    try {
      // Load full BOM characteristics
      const response = await api.get(`/bom/${bomId}/characteristics`);
      console.log(`[API] Loaded BOM characteristics for bomId ${bomId}`);
      return response.data || { selections: {} };
    } catch (err) {
      console.error(`Error fetching characteristics for variant ${variantId}:`, err);
      return { selections: {} };
    }
  },

  // Update variant-specific components
  updateBOMVariantComponents: async (bomId, variantId, components) => {
    try {
      // Ensure all components have variant_id set
      const componentsWithVariant = components.map(c => ({
        ...c,
        variant_id: variantId
      }));

      console.log(`[API] Updating ${componentsWithVariant.length} components for variant ${variantId}`);
      const response = await api.post(`/bom/${bomId}/components`, {
        components: componentsWithVariant,
        change_description: `Component updates for variant ${variantId}`
      });
      return response.data;
    } catch (err) {
      console.error(`Error updating components for variant ${variantId}:`, err);
      throw err;
    }
  },

  // Update variant-specific characteristics
  updateBOMVariantCharacteristics: async (bomId, variantId, selections) => {
    try {
      console.log(`[API] Updating characteristics for variant ${variantId}`);
      const response = await api.put(`/bom/${bomId}/characteristics`, {
        variant_id: variantId,
        selections
      });
      return response.data;
    } catch (err) {
      console.error(`Error updating characteristics for variant ${variantId}:`, err);
      throw err;
    }
  },

  // ============ CHARACTERISTICS METHODS ============

  // Get all characteristics for a material
  getMaterialCharacteristics: async (materialId) => {
    try {
      const response = await api.get(`/bom-variants/${materialId}/characteristics`);
      return response.data;
    } catch (err) {
      console.error('Error fetching characteristics:', err);
      return [];
    }
  },

  // Update BOM characteristics (with optional variant ID for isolation)
  updateBOMCharacteristics: async (bomId, selections, variantId = null) => {
    try {
      const payload = { selections };
      if (variantId) {
        payload.variant_id = variantId;  // Only update for this specific variant
      }
      const response = await api.put(`/bom/${bomId}/characteristics`, payload);
      return response.data;
    } catch (err) {
      console.error('Error updating characteristics:', err);
      throw err;
    }
  },

  // Get BOM characteristics
  getBOMCharacteristics: async (bomId) => {
    try {
      const response = await api.get(`/bom/${bomId}/characteristics`);
      return response.data || {};
    } catch (err) {
      console.error('Error fetching BOM characteristics:', err);
      return {};
    }
  },

  // Create BOM variant with characteristics
  createBOMVariant: async (variantData) => {
    try {
      const response = await api.post('/bom-variants/', variantData);
      return response.data;
    } catch (err) {
      console.error('Error creating BOM variant:', err);
      throw err;
    }
  },

  // Get all variants for a material
  getMaterialVariants: async (materialId) => {
    try {
      const response = await api.get(`/bom-variants/${materialId}`);
      return response.data;
    } catch (err) {
      console.error('Error fetching variants:', err);
      return null;
    }
  },

  // Resolve components based on characteristics (Standard or Hierarchical)
  resolve_bom_components: async (bomId, selections) => {
    try {
      const response = await api.post('/boms/resolve-components', {
        bom_id: bomId,
        selections
      });
      return response.data;
    } catch (err) {
      console.error('Error resolving BOM components:', err);
      throw err;
    }
  }
};