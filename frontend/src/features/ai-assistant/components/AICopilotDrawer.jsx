import React, { useState, useRef, useEffect } from "react";
import { Sparkles, X, Send, Trash2, Bot } from "lucide-react";
import { aiApi } from "../api/aiApi";

const QUICK_PROMPTS = [
  "Give me a business & stock summary",
  "Show low stock alerts & suggest actions",
  "List recent sales orders",
];

export default function AICopilotDrawer() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [briefing, setBriefing] = useState(null);
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "Good day! Here's your live workspace briefing. Tell me what you'd like me to handle for you.",
    },
  ]);
  const endRef = useRef(null);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
      aiApi.briefing().then(setBriefing).catch(() => {});
    }
  }, [messages, open]);

  const sendMessage = async (text) => {
    const msg = (text ?? input).trim();
    if (!msg || loading) return;
    setInput("");

    const nextMessages = [...messages, { role: "user", content: msg }];
    setMessages(nextMessages);
    setLoading(true);

    try {
      const data = await aiApi.chat(msg, nextMessages.slice(-8));
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.reply },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            err?.response?.data?.detail ||
            "Sorry, I couldn't reach the AI service right now.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Floating Trigger Button */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          title="Open AI Copilot"
          className="fixed bottom-6 right-6 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-slate-900 text-white shadow-lg hover:bg-slate-800 transition cursor-pointer"
        >
          <Sparkles size={18} className="text-indigo-400" />
          <span className="text-xs font-semibold tracking-wide">AI Copilot</span>
        </button>
      )}

      {/* Slide-over Drawer */}
      {open && (
        <div className="fixed bottom-6 right-6 z-50 w-[380px] max-w-[calc(100vw-2rem)] h-[540px] max-h-[calc(100vh-4rem)] bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bot size={18} className="text-indigo-400" />
              <div>
                <p className="text-sm font-semibold leading-tight">AI Copilot</p>
                <p className="text-[10px] text-slate-400">CRM & Inventory Assistant</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() =>
                  setMessages([
                    {
                      role: "assistant",
                      content: "Conversation cleared. How can I help?",
                    },
                  ])
                }
                title="Clear chat"
                className="p-1.5 text-slate-400 hover:text-white rounded-lg"
              >
                <Trash2 size={15} />
              </button>
              <button
                onClick={() => setOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
            {briefing && (
              <div className="bg-white border border-indigo-100 rounded-xl p-3 shadow-xs space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                  Today&apos;s Briefing
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-slate-50 rounded-lg px-2.5 py-1.5">
                    <span className="text-slate-500">Leads:</span>{" "}
                    <strong className="text-slate-900">{briefing.total_leads}</strong>
                  </div>
                  <div className="bg-slate-50 rounded-lg px-2.5 py-1.5">
                    <span className="text-slate-500">Orders:</span>{" "}
                    <strong className="text-slate-900">{briefing.total_sales_orders}</strong>
                  </div>
                  <div className="bg-slate-50 rounded-lg px-2.5 py-1.5">
                    <span className="text-slate-500">Quotes:</span>{" "}
                    <strong className="text-slate-900">{briefing.total_quotations}</strong>
                  </div>
                  <div className="bg-rose-50 rounded-lg px-2.5 py-1.5">
                    <span className="text-rose-600">Low Stock:</span>{" "}
                    <strong className="text-rose-700">{briefing.low_stock_count}</strong>
                  </div>
                </div>
              </div>
            )}
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${
                  m.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                    m.role === "user"
                      ? "bg-indigo-600 text-white"
                      : "bg-white border border-slate-200 text-slate-700"
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-white border border-slate-200 text-slate-400 rounded-xl px-3.5 py-2 text-xs">
                  Thinking...
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Quick Prompts */}
          <div className="px-3 py-2 border-t border-slate-100 bg-white flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                onClick={() => sendMessage(q)}
                className="text-[11px] px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3 border-t border-slate-200 bg-white flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about stock, orders, or CRM..."
              className="flex-1 text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-indigo-400"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="p-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 transition"
            >
              <Send size={15} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
