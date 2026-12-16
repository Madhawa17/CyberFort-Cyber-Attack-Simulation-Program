import React from "react";

export function ToastRegion({ toasts }) {
  return (
    <div className="toast-region" aria-live="polite" aria-atomic="true">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`toast ${toast.variant === "success" ? "toast--success" : ""}`}
        >
          {toast.message}
        </div>
      ))}
    </div>
  );
}
