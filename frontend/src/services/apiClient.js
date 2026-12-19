import axios from "axios";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "/api/v1").replace(/\/$/, "");

let inMemoryCsrfToken = null;
let csrfPromise = null;
let refreshPromise = null;

function readCookie(name) {
  if (typeof document === "undefined") return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export function setCsrfToken(token) {
  if (typeof token === "string" && token.length > 0) {
    inMemoryCsrfToken = token;
  } else if (token === null) {
    inMemoryCsrfToken = null;
  }
}

export function getCsrfToken() {
  return readCookie("csrf_token") || inMemoryCsrfToken;
}

export class ApiError extends Error {
  constructor(message, { status = 0, code = null, details = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const httpClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 15000,
});

export async function ensureCsrfToken() {
  const existing = getCsrfToken();
  if (existing) return existing;
  if (!csrfPromise) {
    csrfPromise = axios
      .get(`${API_BASE_URL}/auth/csrf-token`, { withCredentials: true })
      .then((res) => {
        const token = res?.data?.data?.csrfToken || null;
        if (token) setCsrfToken(token);
        return token;
      })
      .catch(() => null)
      .finally(() => {
        csrfPromise = null;
      });
  }
  return csrfPromise;
}

const UNSAFE_METHODS = new Set(["post", "put", "patch", "delete"]);
const AUTH_NO_RETRY_PATHS = [
  "/auth/login",
  "/auth/register",
  "/auth/refresh",
  "/auth/logout",
  "/auth/forgot-password",
  "/auth/reset-password",
  "/auth/verify-email",
];

function shouldSkipRefresh(url = "") {
  const clean = url.split("?")[0];
  return AUTH_NO_RETRY_PATHS.some((p) => clean.endsWith(p));
}

async function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const csrf = await ensureCsrfToken();
      const res = await axios.post(
        `${API_BASE_URL}/auth/refresh`,
        {},
        {
          withCredentials: true,
          headers: csrf ? { "X-CSRF-Token": csrf } : {},
        }
      );
      const token = res?.data?.data?.csrfToken;
      if (token) setCsrfToken(token);
    })()
      .catch((err) => {
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("shopsphere:auth-expired"));
        }
        throw err;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

httpClient.interceptors.request.use(async (config) => {
  const method = (config.method || "get").toLowerCase();
  const isFormData = typeof FormData !== "undefined" && config.data instanceof FormData;

  if (UNSAFE_METHODS.has(method) && !shouldSkipRefresh(config.url || "")) {
    const csrf = await ensureCsrfToken();
    if (csrf) {
      config.headers = config.headers || {};
      config.headers["X-CSRF-Token"] = csrf;
    }
  } else {
    const csrf = getCsrfToken();
    if (csrf) {
      config.headers = config.headers || {};
      config.headers["X-CSRF-Token"] = csrf;
    }
  }

  if (isFormData && config.headers) {
    delete config.headers["Content-Type"];
  }
  return config;
});

function normalizeAxiosError(error) {
  if (error instanceof ApiError) return error;
  if (axios.isCancel(error) || error?.code === "ERR_CANCELED") {
    return error;
  }
  const response = error?.response;
  if (!response) {
    return new ApiError(
      "Unable to reach the backend server. Please verify the API is running and check your connection.",
      { status: 0, code: "NETWORK_ERROR" }
    );
  }
  const payload = response.data;
  if (payload && typeof payload === "object") {
    return new ApiError(payload.message || "Request failed", {
      status: response.status,
      code: payload.code || null,
      details: payload.details || null,
    });
  }
  return new ApiError("Unexpected response from server", {
    status: response.status,
    code: "INVALID_RESPONSE",
  });
}

httpClient.interceptors.response.use(
  (response) => {
    const payload = response.data;
    if (payload?.data?.csrfToken) {
      setCsrfToken(payload.data.csrfToken);
    }
    return response;
  },
  async (error) => {
    const original = error?.config;
    const status = error?.response?.status;

    if (
      status === 401 &&
      original &&
      !original._retried &&
      original.retryOn401 !== false &&
      !shouldSkipRefresh(original.url || "")
    ) {
      original._retried = true;
      try {
        await refreshSession();
        return httpClient(original);
      } catch {
        // fall through to normalized original 401
      }
    }

    return Promise.reject(normalizeAxiosError(error));
  }
);

function cleanParams(params) {
  if (!params) return undefined;
  const out = {};
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") {
      out[k] = v;
    }
  }
  return out;
}

export async function apiRequest(path, { method = "GET", body, params, headers, signal, retryOn401 = true } = {}) {
  const response = await httpClient.request({
    url: path.startsWith("/") ? path : `/${path}`,
    method,
    data: body,
    params: cleanParams(params),
    headers,
    signal,
    retryOn401,
  });

  const payload = response.data;
  if (!payload || typeof payload !== "object" || payload.success === false) {
    throw new ApiError(payload?.message || "Request failed", {
      status: response.status,
      code: payload?.code || "REQUEST_FAILED",
      details: payload?.details || null,
    });
  }
  return payload;
}

export function getErrorMessage(error, fallback = "Something went wrong. Please try again.") {
  if (error instanceof ApiError) {
    if (Array.isArray(error.details) && error.details.length > 0) {
      return `${error.message}: ${error.details.map((d) => `${d.path} — ${d.message}`).join(", ")}`;
    }
    return error.message;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}
