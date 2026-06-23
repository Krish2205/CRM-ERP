import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle } from "lucide-react";
import Modal from "@/shared/ui/overlay/Modal.jsx";

export const CONFIRM_EVENT_NAME = "app:confirm";

function createRequest(detail) {
  return {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    title: String(detail?.title || "Please Confirm"),
    message: String(detail?.message || "Are you sure you want to continue?"),
    confirmLabel: String(detail?.confirmLabel || "Confirm"),
    cancelLabel: String(detail?.cancelLabel || "Cancel"),
    variant: detail?.variant === "neutral" ? "neutral" : "danger",
    resolve:
      typeof detail?.resolve === "function"
        ? detail.resolve
        : () => {},
  };
}

export default function ConfirmDialogProvider({ children }) {
  const [queue, setQueue] = useState([]);

  const current = queue[0] || null;

  const popCurrent = useCallback(() => {
    setQueue((prev) => prev.slice(1));
  }, []);

  const resolveCurrent = useCallback(
    (accepted) => {
      if (!current) return;
      current.resolve(Boolean(accepted));
      popCurrent();
    },
    [current, popCurrent]
  );

  useEffect(() => {
    const onConfirmRequest = (event) => {
      const detail = event.detail || {};
      detail.__handled = true;
      const request = createRequest(detail);
      setQueue((prev) => [...prev, request]);
    };

    window.addEventListener(CONFIRM_EVENT_NAME, onConfirmRequest);
    return () => window.removeEventListener(CONFIRM_EVENT_NAME, onConfirmRequest);
  }, []);

  useEffect(() => {
    return () => {
      setQueue((prev) => {
        prev.forEach((item) => item.resolve(false));
        return [];
      });
    };
  }, []);

  const confirmButtonClass = useMemo(() => {
    if (!current) return "";
    if (current.variant === "neutral") {
      return "bg-slate-900 text-white hover:bg-slate-800";
    }
    return "bg-red-600 text-white hover:bg-red-700";
  }, [current]);

  return (
    <>
      {children}
      <Modal
        isOpen={Boolean(current)}
        onClose={() => resolveCurrent(false)}
        title={current?.title}
        size="sm"
        showCloseButton={false}
      >
        {current && (
          <div className="space-y-5">
            <div className="flex items-start gap-3 rounded-lg border border-amber-100 bg-amber-50 p-3">
              <div className="mt-0.5 text-amber-700">
                <AlertTriangle size={16} />
              </div>
              <p className="text-sm text-amber-900">{current.message}</p>
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => resolveCurrent(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {current.cancelLabel}
              </button>
              <button
                type="button"
                onClick={() => resolveCurrent(true)}
                className={`rounded-lg px-4 py-2 text-sm font-semibold ${confirmButtonClass}`}
              >
                {current.confirmLabel}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
