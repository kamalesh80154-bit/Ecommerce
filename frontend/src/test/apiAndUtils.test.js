import axios from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  apiRequest,
  getErrorMessage,
  httpClient,
  setCsrfToken,
} from "../services/apiClient";
import {
  buildImageSrcSet,
  discountPercent,
  formatINRFromPaise,
  formatStatusLabel,
  getStatusBadgeClass,
  optimizeImageUrl,
} from "../utils/format";

describe("format utilities", () => {
  it("formats INR paise accurately", () => {
    expect(formatINRFromPaise(149900, { whole: true })).toContain("1,499");
    expect(formatINRFromPaise(149950)).toContain("1,499.50");
  });

  it("computes discount percentage safely", () => {
    expect(discountPercent(75000, 100000)).toBe(25);
    expect(discountPercent(100000, 100000)).toBe(0);
    expect(discountPercent(120000, 100000)).toBe(0);
    expect(discountPercent(50000, null)).toBe(0);
  });

  it("maps status badges and readable labels", () => {
    expect(formatStatusLabel("pending_payment")).toBe("Pending Payment");
    expect(getStatusBadgeClass("paid")).toBe("ss-badge-success");
    expect(getStatusBadgeClass("pending_payment")).toBe("ss-badge-warning");
    expect(getStatusBadgeClass("cancelled")).toBe("ss-badge-danger");
  });

  it("rewrites Unsplash image URLs to right-sized WebP and builds srcSet", () => {
    const raw = "https://images.unsplash.com/photo-1587826080692-f439cd0b70da?auto=format&fit=crop&w=900&q=80";
    const opt = optimizeImageUrl(raw, 400, 70);
    expect(opt).toContain("fm=webp");
    expect(opt).toContain("w=400");
    expect(opt).toContain("q=70");
    const set = buildImageSrcSet(raw, [260, 400, 600], 70);
    expect(set).toContain("w=260");
    expect(set).toContain("260w");
    expect(set).toContain("600w");
    expect(optimizeImageUrl("/uploads/products/a.jpg", 400)).toBe("/uploads/products/a.jpg");
    expect(buildImageSrcSet("/uploads/products/a.jpg")).toBeUndefined();
  });
});

describe("Axios apiClient security & single-flight refresh", () => {
  const originalAdapter = httpClient.defaults.adapter;

  beforeEach(() => {
    setCsrfToken(null);
    document.cookie = "csrf_token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
  });

  afterEach(() => {
    httpClient.defaults.adapter = originalAdapter;
    vi.restoreAllMocks();
  });

  it("attaches withCredentials and X-CSRF-Token on mutating requests", async () => {
    setCsrfToken("csrf-test-token");
    let capturedConfig = null;

    httpClient.defaults.adapter = async (config) => {
      capturedConfig = config;
      return {
        data: { success: true, message: "ok", data: { id: "1" } },
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      };
    };

    const res = await apiRequest("/cart/items", {
      method: "POST",
      body: { productId: "p1", quantity: 1 },
    });

    expect(res.data.id).toBe("1");
    expect(capturedConfig.withCredentials).toBe(true);
    expect(capturedConfig.headers["X-CSRF-Token"]).toBe("csrf-test-token");
  });

  it("throws typed ApiError with validation details", async () => {
    httpClient.defaults.adapter = async (config) => {
      const err = new axios.AxiosError("Bad Request", "ERR_BAD_REQUEST", config, null, {
        data: {
          success: false,
          message: "Validation failed",
          code: "VALIDATION_ERROR",
          details: [{ path: "email", message: "Invalid email" }],
        },
        status: 400,
        statusText: "Bad Request",
        headers: {},
        config,
      });
      throw err;
    };

    await expect(apiRequest("/auth/register", { method: "POST", body: {} })).rejects.toMatchObject({
      name: "ApiError",
      status: 400,
      code: "VALIDATION_ERROR",
    });

    const err = new ApiError("Validation failed", {
      status: 400,
      code: "VALIDATION_ERROR",
      details: [{ path: "email", message: "Invalid email" }],
    });
    expect(getErrorMessage(err)).toContain("email — Invalid email");
  });

  it("performs a single-flight 401 refresh and retries concurrent protected calls once", async () => {
    setCsrfToken("initial-csrf");
    const refreshSpy = vi.spyOn(axios, "post").mockResolvedValue({
      data: { success: true, data: { csrfToken: "rotated-csrf" } },
    });

    const attempts = { "/orders": 0, "/wishlist": 0 };
    httpClient.defaults.adapter = async (config) => {
      const key = config.url;
      attempts[key] = (attempts[key] || 0) + 1;
      if (attempts[key] === 1) {
        throw new axios.AxiosError("Unauthorized", "ERR_BAD_REQUEST", config, null, {
          data: { success: false, message: "Expired", code: "SESSION_EXPIRED" },
          status: 401,
          statusText: "Unauthorized",
          headers: {},
          config,
        });
      }
      return {
        data: { success: true, message: "ok", data: [{ key }] },
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      };
    };

    const [ordersRes, wishRes] = await Promise.all([
      apiRequest("/orders"),
      apiRequest("/wishlist"),
    ]);

    expect(refreshSpy).toHaveBeenCalledTimes(1);
    expect(ordersRes.data).toEqual([{ key: "/orders" }]);
    expect(wishRes.data).toEqual([{ key: "/wishlist" }]);
  });
});
