import api from "@/shared/api/httpClient.js";

export const inventoryApi = {
  list: async () => {
    const res = await api.get("/inventory/");
    return res.data;
  },
  adjust: async (payload) => {
    const res = await api.post("/inventory/adjust", payload);
    return res.data;
  },
  transactions: async (limit = 50) => {
    const res = await api.get(`/inventory/transactions?limit=${limit}`);
    return res.data;
  },
  listPurchaseOrders: async () => {
    const res = await api.get("/inventory/purchase-orders");
    return res.data;
  },
  createPurchaseOrder: async (payload) => {
    const res = await api.post("/inventory/purchase-orders", payload);
    return res.data;
  },
  receivePurchaseOrder: async (poId) => {
    const res = await api.post(`/inventory/purchase-orders/${poId}/receive`);
    return res.data;
  },
};
