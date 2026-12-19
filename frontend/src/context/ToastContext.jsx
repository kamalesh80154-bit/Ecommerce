import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from "lucide-react";

const ToastContext = createContext(null);
let nextToastId = 1;

const ICONS = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
  warning: AlertTriangle,
};

const COLOR_MAP = {
  success: { border: "#bbf7d0", icon: "#15803d" },
  error: { border: "#fecaca", icon: "#b91c1c" },
  info: { border: "#bfdbfe", icon: "#1d4ed8" },
  warning: { border: "#fde68a", icon: "#b45309" },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    ({ type = "info", title, description, durationMs = 4000 }) => {
      const id = nextToastId++;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
      window.setTimeout(() => dismiss(id), durationMs);
    },
    [dismiss]
  );

  const success = useCallback((title, description) => toast({ type: "success", title, description }), [toast]);
  const error = useCallback(
    (title, description) => toast({ type: "error", title, description, durationMs: 5500 }),
    [toast]
  );
  const info = useCallback((title, description) => toast({ type: "info", title, description }), [toast]);
  const warning = useCallback(
    (title, description) => toast({ type: "warning", title, description, durationMs: 5000 }),
    [toast]
  );

  const value = useMemo(
    () => ({ toast, success, error, info, warning }),
    [toast, success, error, info, warning]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="ss-toast-stack" aria-live="polite" aria-atomic="false">
        {toasts.map((item) => {
          const Icon = ICONS[item.type] || Info;
          const colors = COLOR_MAP[item.type] || COLOR_MAP.info;
          return (
            <div
              key={item.id}
              role="status"
              className="ss-toast-item d-flex align-items-start gap-2 p-3"
              style={{ borderColor: colors.border }}
            >
              <Icon size={18} style={{ color: colors.icon, flexShrink: 0, marginTop: 2 }} />
              <div className="flex-grow-1 min-w-0">
                <div className="fw-semibold small text-dark">{item.title}</div>
                {item.description && (
                  <div className="text-secondary" style={{ fontSize: "0.75rem" }}>
                    {item.description}
                  </div>
                )}
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismiss(item.id)}
                className="btn btn-sm p-0 border-0 text-secondary"
              >
                <X size={16} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
