import { useCallback, useEffect, useMemo, useState } from "react";
import { CircleAlert, CircleCheck, Info, X } from "lucide-react";
import { AnimatePresence, motion as Motion } from "framer-motion";
import { toast as toastVariant } from "@/shared/motion/motion.js";

export const TOAST_EVENT_NAME = "app:toast";
const DEFAULT_DURATION_MS = 4500;

function createToast(detail) {
  const type = detail?.type || "info";
  return {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    title:
      typeof detail?.title === "string" && detail.title.trim()
        ? detail.title.trim()
        : type === "error"
          ? "Action Failed"
          : type === "success"
            ? "Done"
            : "Notice",
    message: String(detail?.message || "Notification"),
    type,
    durationMs:
      Number.isFinite(detail?.durationMs) && detail.durationMs > 0
        ? detail.durationMs
        : DEFAULT_DURATION_MS,
  };
}

function toastStyles(type) {
  if (type === "error") {
    return {
      icon: <CircleAlert size={18} />,
      iconColor: "text-danger",
    };
  }
  if (type === "success") {
    return {
      icon: <CircleCheck size={18} />,
      iconColor: "text-success",
    };
  }
  return {
    icon: <Info size={18} />,
    iconColor: "text-info",
  };
}

export default function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  useEffect(() => {
    const onToast = (event) => {
      const toast = createToast(event.detail);
      setToasts((prev) => [...prev.slice(-4), toast]);
    };

    window.addEventListener(TOAST_EVENT_NAME, onToast);
    return () => window.removeEventListener(TOAST_EVENT_NAME, onToast);
  }, []);

  useEffect(() => {
    if (toasts.length === 0) return undefined;

    const timers = toasts.map((toast) =>
      setTimeout(() => {
        dismiss(toast.id);
      }, toast.durationMs)
    );

    return () => timers.forEach((timerId) => clearTimeout(timerId));
  }, [toasts, dismiss]);

  const renderedToasts = useMemo(
    () =>
      toasts.map((toast) => {
        const style = toastStyles(toast.type);
        return (
          <Motion.div
            key={toast.id}
            role={toast.type === "error" ? "alert" : "status"}
            variants={toastVariant}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="pointer-events-auto flex items-start gap-3 rounded-card border border-line bg-surface p-3 text-body text-ink shadow-float"
          >
            <span className={`mt-0.5 shrink-0 ${style.iconColor}`}>{style.icon}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-label font-medium text-ink-muted">{toast.title}</p>
              <p className="text-body font-medium leading-snug text-ink">{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              className="mt-0.5 rounded-full p-1 text-ink-muted hover:bg-sunken hover:text-ink cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X size={14} />
            </button>
          </Motion.div>
        );
      }),
    [toasts, dismiss]
  );

  return (
    <>
      {children}
      <div className="pointer-events-none fixed z-(--z-toast) inset-x-4 bottom-4 sm:left-auto sm:w-96 flex flex-col gap-2">
        <AnimatePresence>{renderedToasts}</AnimatePresence>
      </div>
    </>
  );
}
