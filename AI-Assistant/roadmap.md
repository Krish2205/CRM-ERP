# 🤖 AI Assistant Integration Roadmap

A step-by-step plan to integrate an intelligent AI Assistant into the **CRM & ERP Manufacturing** application.

---

## 🎯 Final Outcome

By the end of this integration, users will have an **in-app AI Copilot** accessible from anywhere in the CRM & ERP dashboard that can:

- **Answer natural-language questions** about live business data (e.g., *"Show me overdue follow-ups"*, *"What are our top leads this month?"*, *"Summarize quotation #Q-104"*).
- **Assist with BOM & Manufacturing** (e.g., *"Estimate material cost for a 3-layer BOPP film"*, *"Find BOMs using raw material X"*).
- **Perform guided actions** with user confirmation (e.g., drafting follow-up emails, creating a lead/task, generating quotation summaries).
- **Respect Role-Based Access Control (RBAC)** so users only see and act on data they are authorized to access.

---

## 🗺️ Implementation Phases

### Phase 1: Architecture & Provider Setup
- Choose the LLM provider (e.g., **Google Gemini API** or **OpenAI**) and add `AI_API_KEY` / `AI_MODEL` to `backend/.env.example` and Render environment variables.
- Create a dedicated `backend/app/services/ai_service.py` module to handle LLM requests, streaming/non-streaming responses, and error handling.
- Add rate limiting and token/cost guardrails on AI endpoints.

### Phase 2: Backend AI Endpoints & Tool Calling
- Create `backend/app/api/v1/endpoints/ai.py` with:
  - `POST /api/v1/ai/chat` — Accepts conversation history + current user context and returns the assistant's reply.
- Implement **read-only function/tool calling** connected to existing SQLAlchemy services:
  - `get_upcoming_tasks` / `get_leads_summary`
  - `get_quotation_details` / `get_sales_orders`
  - `search_boms` / `get_material_stock`
- Enforce JWT authentication and RBAC permissions inside every tool call.

### Phase 3: Frontend Copilot UI
- Create a `frontend/src/features/ai-assistant/` feature module:
  - **Floating Chat Drawer / Side Panel** accessible from the main layout (`DashboardLayout`).
  - **Quick-Action Prompts** tailored to the current page (e.g., *"Summarize this lead"*, *"Check BOM costing"*).
  - **Markdown & Table Rendering** for structured answers, plus clickable links to CRM/ERP records.
  - Loading states, error handling, and conversation reset.

### Phase 4: Actionable Workflows (Human-in-the-Loop)
- Add **write actions** with explicit user confirmation before execution:
  - Draft and log follow-up activities on leads.
  - Create tasks or reminders.
  - Pre-fill quotation or campaign forms.

### Phase 5: Testing, Security & Deployment
- Add unit tests in `backend/tests/test_ai.py` (mocking LLM calls).
- Verify prompt-injection protections and RBAC enforcement.
- Deploy updated backend to **Render** (with `AI_API_KEY` configured) and frontend to **GitHub Pages**.
