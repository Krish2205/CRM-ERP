import api from './api';

export const routingService = {
  // Get routing steps for BOM
  getRoutingSteps: async (bomId) => {
    const response = await api.get(`/routing/${bomId}/steps`);
    return response.data;
  },

  // Create routing step
  createRoutingStep: async (stepData) => {
    const response = await api.post('/routing/steps', stepData);
    return response.data;
  },

  // Update routing step
  updateRoutingStep: async (stepId, updates) => {
    const response = await api.put(`/routing/steps/${stepId}`, updates);
    return response.data;
  },

  // Delete routing step
  deleteRoutingStep: async (stepId) => {
    const response = await api.delete(`/routing/steps/${stepId}`);
    return response.data;
  },

  // Get work centers
  getWorkCenters: async () => {
    const response = await api.get('/routing/work-centers');
    return response.data;
  },

  // Get machines
  getMachines: async (workCenterId = null) => {
    const params = workCenterId ? { work_center_id: workCenterId } : {};
    const response = await api.get('/routing/machines', { params });
    return response.data;
  },
};