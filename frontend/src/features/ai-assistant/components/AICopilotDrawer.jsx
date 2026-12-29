import React, { useState, useRef, useEffect } from "react";
import { AnimatePresence, motion as Motion } from "framer-motion";
import { Sparkles, X, Send, Trash2, Bot } from "lucide-react";
import { drawer } from "@/shared/motion/motion.js";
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
          type="button"
          onClick={() => setOpen(true)}
          title="Open AI Copilot"
          aria-label="Open AI Copilot"
          className="fixed bottom-4 right-4 z-(--z-fab) grid size-12 place-items-center rounded-full bg-ink text-accent shadow-float hover:bg-solid-muted active:scale-[0.98] cursor-pointer"
        >
          <Sparkles size={20} />
        </button>
      )}

      {/* Slide-over Drawer */}
      <AnimatePresence>
        {open && (
          <Motion.div
            variants={drawer('right')}
            initial="hidden"
            animate="visible"
            exit="exit"
            role="dialog"
            aria-label="AI Copilot"
            className="fixed inset-y-0 right-0 z-(--z-drawer) w-full sm:w-[400px] bg-surface border-l border-line shadow-overlay flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-4 py-3 bg-ink text-surface flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Bot size={18} className="text-accent" />
                <div>
                  <p className="text-body font-semibold leading-tight">AI Copilot</p>
                  <p className="text-micro text-white/70">CRM & Inventory Assistant</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setMessages([
                      {
                        role: "assistant",
                        content: "Conversation cleared. How can I help?",
                      },
                    ])
                  }
                  title="Clear chat"
                  aria-label="Clear chat"
                  className="p-2 text-white/70 hover:text-white rounded-full cursor-pointer"
                >
                  <Trash2 size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close AI Copilot"
                  className="p-2 text-white/70 hover:text-white rounded-full cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div
              role="log"
              aria-live="polite"
              className="flex-1 overflow-y-auto p-4 space-y-3 bg-canvas"
            >
              {briefing && (
                <div className="bg-surface border border-line rounded-card p-3 space-y-2">
                  <p className="text-micro font-medium uppercase tracking-wider text-ink-muted">
                    Today&apos;s Briefing
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-label">
                    <div className="bg-sunken rounded-control px-2.5 py-1.5">
                      <span className="text-ink-muted">Leads:</span>{" "}
                      <strong className="text-ink tabular-nums">{briefing.total_leads}</strong>
                    </div>
                    <div className="bg-sunken rounded-control px-2.5 py-1.5">
                      <span className="text-ink-muted">Orders:</span>{" "}
                      <strong className="text-ink tabular-nums">{briefing.total_sales_orders}</strong>
                    </div>
                    <div className="bg-sunken rounded-control px-2.5 py-1.5">
                      <span className="text-ink-muted">Quotes:</span>{" "}
                      <strong className="text-ink tabular-nums">{briefing.total_quotations}</strong>
                    </div>
                    <div className="bg-warning-soft rounded-control px-2.5 py-1.5">
                      <span className="text-warning">Low Stock:</span>{" "}
                      <strong className="text-warning tabular-nums">{briefing.low_stock_count}</strong>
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
                    className={`max-w-[85%] rounded-card px-3.5 py-2.5 text-body leading-relaxed whitespace-pre-wrap ${
                      m.role === "user"
                        ? "bg-ink text-surface"
                        : "bg-sunken text-ink"
                    }`}
                  >
                    {m.content}
                  </div>
                </div>
              ))}
              {loading && (
                <div className="flex justify-start">
                  <div className="bg-sunken text-ink-muted rounded-card px-3.5 py-2 text-body">
                    Thinking...
                  </div>
                </div>
              )}
              <div ref={endRef} />
            </div>

            {/* Quick Prompts */}
            <div className="px-3 py-2 border-t border-line bg-surface flex flex-wrap gap-1.5 shrink-0">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendMessage(q)}
                  className="text-label px-2.5 py-1 rounded-full bg-sunken hover:bg-slate-200 text-ink-secondary cursor-pointer"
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
              className="p-3 border-t border-line bg-surface flex items-center gap-2 shrink-0"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about stock, orders, or CRM..."
                aria-label="Message AI Copilot"
                className="flex-1 h-9 bg-surface border border-control rounded-control px-3 text-body text-ink placeholder:text-ink-muted outline-none focus:border-accent-strong"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send message"
                className="inline-flex size-9 items-center justify-center rounded-full bg-ink text-surface hover:brightness-110 disabled:opacity-40 cursor-pointer"
              >
                <Send size={15} />
              </button>
            </form>
          </Motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
