import api from './api';

export const costingService = {
  // Simulate cost with modified parameters
  simulateCost: async (bomId, simulationParams) => {
    const response = await api.post('/costing/simulate', {
      bomId,
      simulationParams,
    });
    return response.data;
  },

  // Get cost history
  getCostHistory: async (materialId) => {
    const response = await api.get(`/costing/history/${materialId}`);
    return response.data;
  },

  // Calculate material requirement
  calculateMaterialRequirement: async (bomId, quantity) => {
    const response = await api.post('/costing/material-requirement', {
      bomId,
      quantity,
    });
    return response.data;
  },
};