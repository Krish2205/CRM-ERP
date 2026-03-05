import api from './api';

export const materialService = {
  // Get all materials with optional type filter
  getMaterials: async (type = null) => {
    const params = type ? { material_type: type } : {};
    const response = await api.get('/materials', { params });
    return response.data;
  },

  // Create new material
  createMaterial: async (materialData) => {
    const response = await api.post('/materials', materialData);
    return response.data;
  },

  // Update material
  updateMaterial: async (materialId, updates) => {
    const response = await api.put(`/materials/${materialId}`, updates);
    return response.data;
  },

  // Delete (soft delete) material
  deleteMaterial: async (materialId) => {
    const response = await api.delete(`/materials/${materialId}`);
    return response.data;
  },

  // Get single material
  getMaterial: async (materialId) => {
    const response = await api.get(`/materials/${materialId}`);
    return response.data;
  },
};