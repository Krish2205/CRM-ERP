import api from './api';

export const bomService = {
  // Get BOM tree with cost rollup
  getBOMTree: async (materialId) => {
    const response = await api.get(`/bom/${materialId}/tree`);
    return response.data;
  },

  // Create new BOM
  createBOM: async (bomData) => {
    const response = await api.post('/bom', bomData);
    return response.data;
  },

  // Update BOM
  updateBOM: async (bomId, updates) => {
    const response = await api.put(`/bom/${bomId}`, updates);
    return response.data;
  },

  // Delete BOM
  deleteBOM: async (bomId) => {
    const response = await api.delete(`/bom/${bomId}`);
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

  // Get revision history
  getRevisionHistory: async (bomId) => {
    const response = await api.get(`/bom/${bomId}/revisions`);
    return response.data;
  },
};