const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

const inrWholeFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function formatINRFromPaise(paise, { whole = false } = {}) {
  const safe = Number(paise ?? 0) / 100;
  if (whole && Number.isInteger(safe)) {
    return inrWholeFormatter.format(safe);
  }
  return inrFormatter.format(safe);
}

export function formatINRFromRupees(rupees, { whole = false } = {}) {
  const safe = Number(rupees ?? 0);
  if (whole && Number.isInteger(safe)) {
    return inrWholeFormatter.format(safe);
  }
  return inrFormatter.format(safe);
}

export function discountPercent(pricePaise, compareAtPricePaise) {
  if (!compareAtPricePaise || compareAtPricePaise <= pricePaise) return 0;
  return Math.round(((compareAtPricePaise - pricePaise) / compareAtPricePaise) * 100);
}

export function formatDate(value, options) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(
    "en-IN",
    options ?? { day: "numeric", month: "short", year: "numeric" }
  );
}

export function formatDateTime(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function resolveAssetUrl(url) {
  if (!url) return null;
  if (/^https?:\/\//i.test(url) || url.startsWith("data:")) return url;
  const base = (import.meta.env.VITE_ASSETS_BASE_URL || "").replace(/\/$/, "");
  if (url.startsWith("/")) return `${base}${url}`;
  return `${base}/${url}`;
}

// Rewrites supported CDN image URLs (Unsplash) to right-sized WebP payloads so
// product cards never download 900x1350 images for 220x300 slots.
export function optimizeImageUrl(url, width = 400, quality = 70) {
  const resolved = resolveAssetUrl(url);
  if (!resolved) return null;
  try {
    const parsed = new URL(resolved);
    if (parsed.hostname === "images.unsplash.com") {
      parsed.searchParams.set("auto", "format");
      parsed.searchParams.set("fit", "crop");
      parsed.searchParams.set("fm", "webp");
      parsed.searchParams.set("w", String(Math.round(width)));
      parsed.searchParams.set("q", String(Math.round(quality)));
      return parsed.toString();
    }
  } catch {
    // non-absolute or data URL
  }
  return resolved;
}

export function buildImageSrcSet(url, widths = [260, 400, 600], quality = 70) {
  const resolved = resolveAssetUrl(url);
  if (!resolved) return undefined;
  try {
    const parsed = new URL(resolved);
    if (parsed.hostname !== "images.unsplash.com") return undefined;
  } catch {
    return undefined;
  }
  return widths
    .map((w) => `${optimizeImageUrl(resolved, w, quality)} ${w}w`)
    .join(", ");
}

export function formatStatusLabel(status) {
  return String(status || "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function getStatusBadgeClass(status) {
  switch (status) {
    case "paid":
    case "captured":
    case "delivered":
    case "active":
    case "published":
    case "processed":
      return "ss-badge-success";
    case "confirmed":
    case "processing":
    case "packed":
    case "shipped":
    case "in_transit":
    case "out_for_delivery":
    case "authorized":
      return "ss-badge-info";
    case "pending":
    case "pending_payment":
    case "created":
    case "draft":
    case "flagged":
    case "partially_refunded":
      return "ss-badge-warning";
    case "failed":
    case "cancelled":
    case "refunded":
    case "hidden":
    case "archived":
    case "returned":
      return "ss-badge-danger";
    default:
      return "ss-badge-neutral";
  }
}

export function generateIdempotencyKey(prefix = "chk") {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  return `${prefix}_${rand}`;
}

const RECENT_KEY = "shopsphere_recently_viewed";
export function recordRecentlyViewed(slugOrId) {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const next = [slugOrId, ...list.filter((item) => item !== slugOrId)].slice(0, 8);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function getRecentlyViewed() {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((s) => typeof s === "string") : [];
  } catch {
    return [];
  }
}
