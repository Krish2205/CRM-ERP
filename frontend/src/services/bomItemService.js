import api from './api';

export const bomItemService = {
  // BOM Operations
  createBOM: async (bomData) => {
    const response = await api.post('/bom-items/', bomData);
    return response.data;
  },

  getBOMs: async () => {
    const response = await api.get('/bom-items/');
    return response.data;
  },

  getBOM: async (bomId) => {
    const response = await api.get(`/bom-items/${bomId}`);
    return response.data;
  },

  getBOMsForFinishedGood: async (fgId) => {
    const response = await api.get(`/bom-items/finished-good/${fgId}`);
    return response.data;
  },

  updateBOM: async (bomId, bomData) => {
    const response = await api.put(`/bom-items/${bomId}`, bomData);
    return response.data;
  },

  deleteBOM: async (bomId) => {
    await api.delete(`/bom-items/${bomId}`);
  },

  // Item Operations
  addAssembly: async (bomId, assemblyData) => {
    const response = await api.post(`/bom-items/${bomId}/assemblies`, assemblyData);
    return response.data;
  },

  addComponent: async (bomId, componentData) => {
    const response = await api.post(`/bom-items/${bomId}/components`, componentData);
    return response.data;
  },

  updateItem: async (itemId, itemData) => {
    const response = await api.put(`/bom-items/items/${itemId}`, itemData);
    return response.data;
  },

  deleteItem: async (itemId) => {
    await api.delete(`/bom-items/items/${itemId}`);
  },
};
