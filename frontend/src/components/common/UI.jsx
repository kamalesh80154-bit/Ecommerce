import { Component, useEffect } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, Star, X } from "lucide-react";
import { formatStatusLabel, getStatusBadgeClass } from "../../utils/format";

export function StatusBadge({ status, className = "" }) {
  return (
    <span
      className={`badge rounded-pill fw-semibold ${getStatusBadgeClass(status)} ${className}`}
      style={{ fontSize: "0.68rem", padding: "0.35em 0.65em" }}
    >
      {formatStatusLabel(status)}
    </span>
  );
}

export function RatingStars({ rating = 0, reviewCount, pill = false, size = 14 }) {
  const num = Number(rating || 0);
  if (pill) {
    const bg = num >= 4 ? "#15803d" : num >= 3 ? "#d97706" : num > 0 ? "#dc2626" : "#64748b";
    return (
      <span className="d-inline-flex align-items-center gap-1">
        <span
          className="badge d-inline-flex align-items-center gap-1 text-white tabular-nums"
          style={{ backgroundColor: bg, fontSize: "0.68rem" }}
        >
          {num > 0 ? num.toFixed(1) : "New"}
          {num > 0 && <Star size={10} fill="#ffffff" stroke="#ffffff" />}
        </span>
        {typeof reviewCount === "number" && reviewCount > 0 && (
          <span className="text-secondary tabular-nums" style={{ fontSize: "0.7rem" }}>
            ({reviewCount})
          </span>
        )}
      </span>
    );
  }
  const rounded = Math.round(num);
  return (
    <span className="d-inline-flex align-items-center gap-1">
      <span className="d-inline-flex" aria-label={`${num.toFixed(1)} out of 5 stars`}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Star
            key={i}
            size={size}
            fill={i <= rounded ? "#f59e0b" : "transparent"}
            stroke={i <= rounded ? "#f59e0b" : "#cbd5e1"}
          />
        ))}
      </span>
      {typeof reviewCount === "number" && (
        <span className="text-secondary small tabular-nums">({reviewCount})</span>
      )}
    </span>
  );
}

export function StarRatingInput({ value, onChange }) {
  return (
    <div className="d-flex align-items-center gap-1" role="radiogroup" aria-label="Select rating">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={value === star}
          aria-label={`${star} star${star > 1 ? "s" : ""}`}
          onClick={() => onChange(star)}
          className="btn btn-sm p-1 border-0"
        >
          <Star
            size={22}
            fill={star <= value ? "#f59e0b" : "transparent"}
            stroke={star <= value ? "#f59e0b" : "#cbd5e1"}
          />
        </button>
      ))}
    </div>
  );
}

export function Modal({ open, onClose, title, subtitle, size = "md", children }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;
  const maxWidth =
    size === "sm" ? 440 : size === "lg" ? 760 : size === "xl" ? 1040 : 560;

  return (
    <div
      className="ss-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? "ss-modal-title" : undefined}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ss-modal-panel" style={{ maxWidth }}>
        {(title || subtitle) && (
          <div className="d-flex align-items-start justify-content-between gap-3 border-bottom px-4 py-3">
            <div>
              {title && (
                <h2 id="ss-modal-title" className="h5 fw-bold mb-0 font-display">
                  {title}
                </h2>
              )}
              {subtitle && <p className="small text-secondary mb-0 mt-1">{subtitle}</p>}
            </div>
            <button
              type="button"
              className="btn btn-sm btn-light rounded-circle p-1"
              aria-label="Close dialog"
              onClick={onClose}
            >
              <X size={18} />
            </button>
          </div>
        )}
        <div className="ss-modal-body">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirm",
  variant = "danger",
  loading = false,
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm">
      <p className="small text-secondary mb-4">{description}</p>
      <div className="d-flex justify-content-end gap-2">
        <button type="button" className="btn btn-outline-secondary btn-sm" onClick={onClose} disabled={loading}>
          Cancel
        </button>
        <button
          type="button"
          className={`btn btn-sm ${variant === "danger" ? "btn-danger" : "btn-ss-navy"}`}
          onClick={onConfirm}
          disabled={loading}
        >
          {loading ? "Working..." : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function Pagination({ page, totalPages, total, onPageChange }) {
  if (!totalPages || totalPages <= 1) return null;
  const pages = [];
  for (let i = 1; i <= totalPages; i += 1) {
    if (i === 1 || i === totalPages || Math.abs(i - page) <= 1) pages.push(i);
    else if (pages[pages.length - 1] !== "...") pages.push("...");
  }

  return (
    <nav
      aria-label="Pagination"
      className="d-flex flex-column flex-sm-row align-items-center justify-content-between gap-2"
    >
      <div className="small text-secondary tabular-nums">
        Page <strong className="text-dark">{page}</strong> of{" "}
        <strong className="text-dark">{totalPages}</strong>
        {typeof total === "number" ? ` (${total} total)` : ""}
      </div>
      <ul className="pagination pagination-sm mb-0 gap-1">
        <li className={`page-item ${page <= 1 ? "disabled" : ""}`}>
          <button
            type="button"
            className="page-link rounded"
            aria-label="Previous page"
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeft size={14} />
          </button>
        </li>
        {pages.map((p, idx) =>
          p === "..." ? (
            <li key={`e-${idx}`} className="page-item disabled">
              <span className="page-link border-0">…</span>
            </li>
          ) : (
            <li key={p} className={`page-item ${p === page ? "active" : ""}`}>
              <button
                type="button"
                className="page-link rounded tabular-nums"
                onClick={() => onPageChange(p)}
              >
                {p}
              </button>
            </li>
          )
        )}
        <li className={`page-item ${page >= totalPages ? "disabled" : ""}`}>
          <button
            type="button"
            className="page-link rounded"
            aria-label="Next page"
            onClick={() => onPageChange(page + 1)}
          >
            <ChevronRight size={14} />
          </button>
        </li>
      </ul>
    </nav>
  );
}

export function EmptyState({ icon, title, description, action }) {
  return (
    <div className="ss-card p-5 text-center">
      <div
        className="mx-auto mb-3 rounded-circle d-inline-flex align-items-center justify-content-center"
        style={{ width: 64, height: 64, backgroundColor: "#eff6ff", color: "#1d4ed8" }}
      >
        {icon}
      </div>
      <h3 className="h5 fw-bold font-display mb-1">{title}</h3>
      <p className="small text-secondary mx-auto mb-4" style={{ maxWidth: 420 }}>
        {description}
      </p>
      {action}
    </div>
  );
}

export function PageLoader({ label = "Loading..." }) {
  return (
    <div
      className="d-flex flex-column align-items-center justify-content-center py-5 my-4"
      style={{ minHeight: "65vh" }}
    >
      <div className="spinner-border text-primary" role="status" aria-label={label} />
      <span className="small text-secondary mt-2">{label}</span>
    </div>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="ss-card overflow-hidden h-100">
      <div className="ss-skeleton rounded-0" style={{ aspectRatio: "1/1", width: "100%" }} />
      <div className="p-3 d-flex flex-column gap-2">
        <div className="ss-skeleton" style={{ height: 10, width: "40%" }} />
        <div className="ss-skeleton" style={{ height: 14, width: "85%" }} />
        <div className="ss-skeleton" style={{ height: 18, width: "50%" }} />
        <div className="ss-skeleton mt-1" style={{ height: 34, width: "100%" }} />
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 6 }) {
  return (
    <div className="ss-card p-3">
      <div className="d-flex flex-column gap-3">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="ss-skeleton" style={{ height: 38, width: "100%" }} />
        ))}
      </div>
    </div>
  );
}

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || "Unexpected UI error" };
  }

  componentDidCatch(error, info) {
    console.error("ErrorBoundary:", error, info?.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="container py-5">
          <div className="ss-card p-5 text-center mx-auto" style={{ maxWidth: 480 }}>
            <AlertTriangle size={36} className="text-danger mb-3" />
            <h1 className="h4 fw-bold">Something went wrong</h1>
            <p className="small text-secondary mb-4">{this.state.message}</p>
            <div className="d-flex justify-content-center gap-2">
              <button
                type="button"
                className="btn btn-ss-navy btn-sm"
                onClick={() => window.location.assign("/")}
              >
                Go Home
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={() => window.location.reload()}
              >
                Reload
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
