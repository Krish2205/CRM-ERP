import api from './api';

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

  // Update BOM characteristics
  updateBOMCharacteristics: async (bomId, selections) => {
    try {
      const response = await api.put(`/bom/${bomId}/characteristics`, { selections });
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
};