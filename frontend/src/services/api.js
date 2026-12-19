import { apiRequest, setCsrfToken } from "./apiClient";

// Lightweight in-memory TTL cache + in-flight request deduplication for public GET calls.
// Never used for authenticated, user-specific, cart, checkout, order, or admin data.
const responseCache = new Map();
const inFlightRequests = new Map();
const MAX_CLIENT_CACHE = 80;

function makeKey(prefix, params) {
  if (!params) return prefix;
  const entries = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .sort(([a], [b]) => a.localeCompare(b));
  return `${prefix}:${JSON.stringify(entries)}`;
}

function cachedGet(key, fetcher, ttlMs = 30000) {
  const now = Date.now();
  const hit = responseCache.get(key);
  if (hit && hit.expiresAt > now) {
    return Promise.resolve(hit.data);
  }
  if (hit) responseCache.delete(key);

  const pending = inFlightRequests.get(key);
  if (pending) return pending;

  const promise = fetcher()
    .then((data) => {
      if (responseCache.size >= MAX_CLIENT_CACHE) {
        const oldestKey = responseCache.keys().next().value;
        if (oldestKey !== undefined) responseCache.delete(oldestKey);
      }
      responseCache.set(key, { data, expiresAt: Date.now() + ttlMs });
      return data;
    })
    .finally(() => {
      inFlightRequests.delete(key);
    });

  inFlightRequests.set(key, promise);
  return promise;
}

export function invalidateCatalogCache(prefix = "") {
  if (!prefix) {
    responseCache.clear();
    return;
  }
  for (const key of responseCache.keys()) {
    if (key.startsWith(prefix)) responseCache.delete(key);
  }
}

export const healthApi = {
  check: () => apiRequest("/health", { retryOn401: false }),
};

let pendingMeRequest = null;

export const authApi = {
  getCsrf: () => apiRequest("/auth/csrf-token", { retryOn401: false }),
  register: (body) => apiRequest("/auth/register", { method: "POST", body }),
  login: (body) => apiRequest("/auth/login", { method: "POST", body }),
  refresh: () => apiRequest("/auth/refresh", { method: "POST", body: {} }),
  logout: async () => {
    const res = await apiRequest("/auth/logout", { method: "POST", body: {} });
    setCsrfToken(null);
    return res;
  },
  // Coalesce simultaneous in-flight /auth/me calls (no cross-request caching).
  me: () => {
    if (!pendingMeRequest) {
      pendingMeRequest = apiRequest("/auth/me", { retryOn401: true }).finally(() => {
        pendingMeRequest = null;
      });
    }
    return pendingMeRequest;
  },
  updateMe: (body) => apiRequest("/auth/me", { method: "PATCH", body }),
  changePassword: (body) => apiRequest("/auth/change-password", { method: "POST", body }),
  forgotPassword: (body) => apiRequest("/auth/forgot-password", { method: "POST", body }),
  resetPassword: (body) => apiRequest("/auth/reset-password", { method: "POST", body }),
  verifyEmail: (body) => apiRequest("/auth/verify-email", { method: "POST", body }),
  resendVerification: () => apiRequest("/auth/resend-verification", { method: "POST", body: {} }),
  deactivate: (body) => apiRequest("/auth/deactivate", { method: "POST", body }),
};

export const customerApi = {
  listAddresses: () => apiRequest("/users/me/addresses"),
  createAddress: (body) => apiRequest("/users/me/addresses", { method: "POST", body }),
  updateAddress: (addressId, body) =>
    apiRequest(`/users/me/addresses/${addressId}`, { method: "PATCH", body }),
  setDefaultAddress: (addressId) =>
    apiRequest(`/users/me/addresses/${addressId}/default`, { method: "PATCH" }),
  deleteAddress: (addressId) =>
    apiRequest(`/users/me/addresses/${addressId}`, { method: "DELETE" }),

  listNotifications: (params) => apiRequest("/users/me/notifications", { params }),
  markNotificationRead: (id) =>
    apiRequest(`/users/me/notifications/${id}/read`, { method: "PATCH" }),
  markAllNotificationsRead: () =>
    apiRequest("/users/me/notifications/read-all", { method: "PATCH" }),
  updateNotificationPreferences: (body) =>
    apiRequest("/users/me/notification-preferences", { method: "PATCH", body }),
};

export const wishlistApi = {
  list: () => apiRequest("/wishlist"),
  add: (body) => apiRequest("/wishlist", { method: "POST", body }),
  remove: (productId, variantId) =>
    apiRequest(`/wishlist/${productId}`, {
      method: "DELETE",
      params: variantId ? { variantId } : undefined,
    }),
};

export const categoriesApi = {
  list: (params) => {
    if (params?.includeInactive) return apiRequest("/categories", { params });
    const key = makeKey("categories", params);
    return cachedGet(key, () => apiRequest("/categories", { params }), 30000);
  },
  detail: (idOrSlug) =>
    cachedGet(
      `category:${encodeURIComponent(idOrSlug)}`,
      () => apiRequest(`/categories/${encodeURIComponent(idOrSlug)}`),
      30000
    ),
  create: async (body) => {
    const res = await apiRequest("/categories", { method: "POST", body });
    invalidateCatalogCache("categor");
    return res;
  },
  update: async (id, body) => {
    const res = await apiRequest(`/categories/${id}`, { method: "PATCH", body });
    invalidateCatalogCache();
    return res;
  },
  remove: async (id, params) => {
    const res = await apiRequest(`/categories/${id}`, { method: "DELETE", params });
    invalidateCatalogCache();
    return res;
  },
};

export const productsApi = {
  list: (params, signal) => {
    // Skip caching when caller supplies an AbortSignal (e.g., live search / rapid filter switching)
    if (signal || (params?.status && params.status !== "active")) {
      return apiRequest("/products", { params, signal });
    }
    const key = makeKey("products", params);
    return cachedGet(key, () => apiRequest("/products", { params }), 20000);
  },
  featured: (limit = 8) =>
    cachedGet(
      `featured:${limit}`,
      () => apiRequest("/products/featured", { params: { limit } }),
      20000
    ),
  detail: (idOrSlug) =>
    cachedGet(
      `product:${encodeURIComponent(idOrSlug)}`,
      () => apiRequest(`/products/${encodeURIComponent(idOrSlug)}`),
      20000
    ),
  related: (idOrSlug, limit = 4) =>
    cachedGet(
      `related:${encodeURIComponent(idOrSlug)}:${limit}`,
      () => apiRequest(`/products/${encodeURIComponent(idOrSlug)}/related`, { params: { limit } }),
      30000
    ),
  reviews: (idOrSlug, params) =>
    apiRequest(`/products/${encodeURIComponent(idOrSlug)}/reviews`, { params }),
  addReview: async (productId, body) => {
    const res = await apiRequest(`/products/${productId}/reviews`, { method: "POST", body });
    invalidateCatalogCache("product");
    invalidateCatalogCache("featured");
    return res;
  },
  updateReview: async (reviewId, body) => {
    const res = await apiRequest(`/reviews/${reviewId}`, { method: "PATCH", body });
    invalidateCatalogCache("product");
    invalidateCatalogCache("featured");
    return res;
  },
  deleteReview: async (reviewId) => {
    const res = await apiRequest(`/reviews/${reviewId}`, { method: "DELETE" });
    invalidateCatalogCache("product");
    invalidateCatalogCache("featured");
    return res;
  },

  // Single-admin product catalog management
  create: async (body) => {
    const res = await apiRequest("/products", { method: "POST", body });
    invalidateCatalogCache();
    return res;
  },
  update: async (id, body) => {
    const res = await apiRequest(`/products/${id}`, { method: "PATCH", body });
    invalidateCatalogCache();
    return res;
  },
  remove: async (id, archive = false) => {
    const res = await apiRequest(`/products/${id}`, {
      method: "DELETE",
      params: archive ? { archive: true } : undefined,
    });
    invalidateCatalogCache();
    return res;
  },
  uploadImageFile: async (productId, file, meta = {}) => {
    const fd = new FormData();
    fd.append("image", file);
    if (meta.altText) fd.append("altText", meta.altText);
    if (meta.isPrimary !== undefined) fd.append("isPrimary", String(meta.isPrimary));
    if (meta.sortOrder !== undefined) fd.append("sortOrder", String(meta.sortOrder));
    const res = await apiRequest(`/products/${productId}/images`, { method: "POST", body: fd });
    invalidateCatalogCache();
    return res;
  },
  addImageUrl: async (productId, body) => {
    const res = await apiRequest(`/products/${productId}/images`, { method: "POST", body });
    invalidateCatalogCache();
    return res;
  },
  deleteImage: async (productId, imageId) => {
    const res = await apiRequest(`/products/${productId}/images/${imageId}`, { method: "DELETE" });
    invalidateCatalogCache();
    return res;
  },
  createVariant: async (productId, body) => {
    const res = await apiRequest(`/products/${productId}/variants`, { method: "POST", body });
    invalidateCatalogCache();
    return res;
  },
  updateVariant: async (productId, variantId, body) => {
    const res = await apiRequest(`/products/${productId}/variants/${variantId}`, {
      method: "PATCH",
      body,
    });
    invalidateCatalogCache();
    return res;
  },
  deleteVariant: async (productId, variantId) => {
    const res = await apiRequest(`/products/${productId}/variants/${variantId}`, {
      method: "DELETE",
    });
    invalidateCatalogCache();
    return res;
  },
};

export const cartApi = {
  get: (shippingMethod = "standard") => apiRequest("/cart", { params: { shippingMethod } }),
  addItem: (body) => apiRequest("/cart/items", { method: "POST", body }),
  updateItem: (itemId, quantity) =>
    apiRequest(`/cart/items/${itemId}`, { method: "PATCH", body: { quantity } }),
  removeItem: (itemId) => apiRequest(`/cart/items/${itemId}`, { method: "DELETE" }),
  clear: () => apiRequest("/cart", { method: "DELETE" }),
  applyCoupon: (code) => apiRequest("/cart/apply-coupon", { method: "POST", body: { code } }),
  removeCoupon: () => apiRequest("/cart/coupon", { method: "DELETE" }),
};

export const shippingApi = {
  calculate: (body) => apiRequest("/shipping/calculate", { method: "POST", body }),
};

export const checkoutApi = {
  placeOrder: (body, idempotencyKey) =>
    apiRequest("/checkout", {
      method: "POST",
      body,
      headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined,
    }),
};

export const paymentsApi = {
  methods: () => apiRequest("/payments/methods"),
  createOrder: (body) => apiRequest("/payments/create-order", { method: "POST", body }),
  verify: (body) => apiRequest("/payments/verify", { method: "POST", body }),
  fail: (body) => apiRequest("/payments/fail", { method: "POST", body }),
};

export const ordersApi = {
  list: (params) => apiRequest("/orders", { params }),
  detail: (id) => apiRequest(`/orders/${id}`),
  tracking: (id) => apiRequest(`/orders/${id}/tracking`),
  invoice: (id) => apiRequest(`/orders/${id}/invoice`),
  cancel: (id, reason) =>
    apiRequest(`/orders/${id}/cancel`, {
      method: "POST",
      body: { reason: reason || "Cancelled by customer" },
    }),
};

export const adminApi = {
  dashboard: () => apiRequest("/admin/dashboard"),
  products: (params) => apiRequest("/admin/products", { params }),
  categories: (params) => apiRequest("/admin/categories", { params }),
  inventory: (params) =>
    apiRequest(params?.lowStockOnly ? "/admin/inventory/low-stock" : "/admin/inventory", {
      params: { page: params?.page, limit: params?.limit, search: params?.search },
    }),
  adjustInventory: async (inventoryId, body) => {
    const res = await apiRequest(`/admin/inventory/${inventoryId}`, { method: "PATCH", body });
    invalidateCatalogCache("product");
    invalidateCatalogCache("featured");
    invalidateCatalogCache("related");
    return res;
  },

  orders: (params) => apiRequest("/admin/orders", { params }),
  orderDetail: (id) => apiRequest(`/admin/orders/${id}`),
  updateOrderStatus: (id, body) =>
    apiRequest(`/admin/orders/${id}/status`, { method: "PATCH", body }),
  updateShipment: (id, body) =>
    apiRequest(`/admin/orders/${id}/shipment`, { method: "PATCH", body }),

  customers: (params) => apiRequest("/admin/customers", { params }),
  customerDetail: (id) => apiRequest(`/admin/customers/${id}`),
  setCustomerActive: (id, isActive) =>
    apiRequest(`/admin/customers/${id}`, { method: "PATCH", body: { isActive } }),

  coupons: (params) => apiRequest("/admin/coupons", { params }),
  createCoupon: (body) => apiRequest("/admin/coupons", { method: "POST", body }),
  updateCoupon: (id, body) => apiRequest(`/admin/coupons/${id}`, { method: "PATCH", body }),
  deleteCoupon: (id) => apiRequest(`/admin/coupons/${id}`, { method: "DELETE" }),

  reviews: (params) => apiRequest("/admin/reviews", { params }),
  moderateReview: async (id, status) => {
    const res = await apiRequest(`/admin/reviews/${id}/status`, {
      method: "PATCH",
      body: { status },
    });
    invalidateCatalogCache("product");
    invalidateCatalogCache("featured");
    return res;
  },

  payments: (params) => apiRequest("/admin/payments", { params }),
  refunds: (params) => apiRequest("/admin/refunds", { params }),
  refundPayment: (paymentId, body) =>
    apiRequest(`/admin/payments/${paymentId}/refund`, { method: "POST", body }),

  salesReport: (params) => apiRequest("/admin/reports/sales", { params }),
  revenueReport: (params) => apiRequest("/admin/reports/revenue", { params }),
  auditLogs: (params) => apiRequest("/admin/audit-logs", { params }),
};
