import { useCallback, useEffect, useId, useMemo, useState } from "react";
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
  const descriptionId = useId();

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
      return "bg-ink text-surface hover:brightness-110";
    }
    return "bg-danger-soft text-danger hover:brightness-95";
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
        role="alertdialog"
        ariaDescribedBy={current ? descriptionId : undefined}
        zIndexClass="z-(--z-confirm)"
      >
        {current && (
          <div className="space-y-5">
            <div className="flex items-start gap-3 rounded-card bg-warning-soft p-3 text-warning">
              <div className="mt-0.5 shrink-0">
                <AlertTriangle size={16} />
              </div>
              <p id={descriptionId} className="text-body font-medium">
                {current.message}
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                autoFocus
                onClick={() => resolveCurrent(false)}
                className="inline-flex h-9 pointer-coarse:h-11 items-center justify-center gap-2 rounded-full px-4 text-body font-medium active:scale-[0.98] border border-line bg-surface text-ink-secondary hover:bg-sunken cursor-pointer"
              >
                {current.cancelLabel}
              </button>
              <button
                type="button"
                onClick={() => resolveCurrent(true)}
                className={`inline-flex h-9 pointer-coarse:h-11 items-center justify-center gap-2 rounded-full px-4 text-body font-medium active:scale-[0.98] cursor-pointer ${confirmButtonClass}`}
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
