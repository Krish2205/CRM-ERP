const TOAST_EVENT_NAME = "app:toast";
const CONFIRM_EVENT_NAME = "app:confirm";

function firstValidationMessage(details) {
  if (!Array.isArray(details) || details.length === 0) {
    return "";
  }

  const first = details[0];
  if (typeof first === "string" && first.trim()) {
    return first.trim();
  }

  if (first && typeof first === "object") {
    const message = first.msg || first.message || first.detail;
    if (typeof message === "string" && message.trim()) {
      const location = Array.isArray(first.loc) ? first.loc.join(" > ") : "";
      return location ? `${message.trim()} (${location})` : message.trim();
    }
  }

  return "";
}

export function parseError(error, fallback = "Something went wrong. Please try again.") {
  if (!error) {
    return {
      message: fallback,
      status: null,
      code: null,
      requestId: null,
      details: null,
    };
  }

  const responseData = error?.response?.data;
  const responseError = responseData?.error;
  const validationMessage = firstValidationMessage(responseError?.details || responseData?.detail);

  const message =
    (typeof responseError?.message === "string" && responseError.message.trim()) ||
    (typeof responseData?.message === "string" && responseData.message.trim()) ||
    validationMessage ||
    (typeof responseData?.detail === "string" && responseData.detail.trim()) ||
    (typeof responseData === "string" && responseData.trim()) ||
    (typeof error?.message === "string" && error.message.trim()) ||
    fallback;

  return {
    message,
    status: error?.response?.status ?? null,
    code: responseError?.code || null,
    requestId: responseError?.request_id || null,
    details: responseError?.details ?? responseData?.detail ?? null,
  };
}

export function getErrorMessage(error, fallback = "Something went wrong. Please try again.") {
  return parseError(error, fallback).message;
}

export function getErrorDisplay(error, fallback = "Something went wrong. Please try again.") {
  const parsed = parseError(error, fallback);
  if (!parsed.requestId) {
    return parsed.message;
  }

  return `${parsed.message} (Ref: ${parsed.requestId.slice(0, 8)})`;
}

export function showError(error, fallback) {
  const message = getErrorDisplay(error, fallback);
  showMessage(message, { type: "error" });
}

export function showMessage(message, options = {}) {
  const text = String(message || "Notification");

  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
    window.dispatchEvent(
      new CustomEvent(TOAST_EVENT_NAME, {
        detail: {
          message: text,
          type: options.type || "info",
          durationMs: options.durationMs,
        },
      })
    );
    return;
  }

  if (typeof globalThis !== "undefined" && typeof globalThis.alert === "function") {
    globalThis.alert(text);
  }
}

export function confirmAction(message, options = {}) {
  const prompt = String(message || "Are you sure you want to continue?");

  if (typeof window === "undefined") {
    return Promise.resolve(true);
  }

  if (typeof window.dispatchEvent === "function") {
    return new Promise((resolve) => {
      const detail = {
        __handled: false,
        title: options.title || "Please Confirm",
        message: prompt,
        confirmLabel: options.confirmLabel || "Confirm",
        cancelLabel: options.cancelLabel || "Cancel",
        variant: options.variant || "danger",
        resolve,
      };

      window.dispatchEvent(new CustomEvent(CONFIRM_EVENT_NAME, { detail }));

      // Fallback to native confirm when no dialog provider is mounted.
      setTimeout(() => {
        if (!detail.__handled) {
          if (typeof window.confirm === "function") {
            resolve(window.confirm(prompt));
          } else {
            resolve(true);
          }
        }
      }, 0);
    });
  }

  if (typeof window.confirm === "function") {
    return Promise.resolve(window.confirm(prompt));
  }

  return Promise.resolve(true);
}
