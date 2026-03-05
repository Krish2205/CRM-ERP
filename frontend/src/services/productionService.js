import api from './api';

export const productionService = {
  // Get production orders
  getProductionOrders: async (status = null) => {
    const params = status ? { status } : {};
    const response = await api.get('/production/orders', { params });
    return response.data;
  },

  // Create production order
  createProductionOrder: async (orderData) => {
    const response = await api.post('/production/orders', orderData);
    return response.data;
  },

  // Update production order status
  updateOrderStatus: async (orderId, status) => {
    const response = await api.patch(`/production/orders/${orderId}/status`, { status });
    return response.data;
  },

  // Get WIP inventory
  getWIPInventory: async (orderId = null) => {
    const params = orderId ? { production_order_id: orderId } : {};
    const response = await api.get('/production/wip', { params });
    return response.data;
  },

  // Record scrap
  recordScrap: async (scrapData) => {
    const response = await api.post('/production/scrap', scrapData);
    return response.data;
  },
};