import api from "@/shared/api/httpClient.js";

export const aiApi = {
  chat: async (message, history = []) => {
    const res = await api.post("/ai/chat", { message, history });
    return res.data;
  },
  briefing: async () => {
    const res = await api.get("/ai/briefing");
    return res.data;
  },
};
