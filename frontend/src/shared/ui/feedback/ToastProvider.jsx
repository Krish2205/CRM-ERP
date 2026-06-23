import { useCallback, useEffect, useMemo, useState } from "react";
import { CircleAlert, CircleCheck, Info, X } from "lucide-react";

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
      icon: <CircleAlert size={16} />,
      wrap: "border-rose-200 bg-gradient-to-r from-rose-50 to-red-50 text-rose-900",
      iconWrap: "bg-rose-100 text-rose-700",
    };
  }
  if (type === "success") {
    return {
      icon: <CircleCheck size={16} />,
      wrap: "border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50 text-emerald-900",
      iconWrap: "bg-emerald-100 text-emerald-700",
    };
  }
  return {
    icon: <Info size={16} />,
    wrap: "border-slate-200 bg-white text-slate-900",
    iconWrap: "bg-slate-100 text-slate-600",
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
          <div
            key={toast.id}
            role={toast.type === "error" ? "alert" : "status"}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border px-3 py-2 shadow-md backdrop-blur animate-[fadeIn_160ms_ease-out] ${style.wrap}`}
          >
            <span className={`mt-0.5 rounded-md p-1 ${style.iconWrap}`}>{style.icon}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold uppercase tracking-wide opacity-70">{toast.title}</p>
              <p className="text-sm font-medium leading-snug">{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              className="mt-0.5 rounded p-0.5 hover:bg-black/5"
              aria-label="Dismiss notification"
            >
              <X size={14} />
            </button>
          </div>
        );
      }),
    [toasts, dismiss]
  );

  return (
    <>
      {children}
      <div className="pointer-events-none fixed right-4 top-4 z-[200] flex w-[min(26rem,calc(100vw-2rem))] flex-col gap-2">
        {renderedToasts}
      </div>
    </>
  );
}
