const PRIVATE_PREFIXES = [
  "/api/v1/auth",
  "/api/v1/users",
  "/api/v1/customers",
  "/api/v1/wishlist",
  "/api/v1/cart",
  "/api/v1/checkout",
  "/api/v1/orders",
  "/api/v1/payments",
  "/api/v1/admin",
];

const PUBLIC_GET_PREFIXES = [
  "/api/v1/categories",
  "/api/v1/products",
];

export function cacheHeadersMiddleware() {
  return function setCacheHeaders(req, res, next) {
    const path = req.originalUrl.split("?")[0];

    if (PRIVATE_PREFIXES.some((p) => path.startsWith(p))) {
      res.setHeader("Cache-Control", "private, no-store");
      return next();
    }

    if (
      req.method === "GET" &&
      PUBLIC_GET_PREFIXES.some((p) => path.startsWith(p)) &&
      !path.includes("/reviews")
    ) {
      const hasAuth = Boolean(
        req.headers.authorization || req.cookies?.access_token
      );
      if (hasAuth) {
        // Authenticated users (e.g., admin) may view draft/archived catalog records.
        res.setHeader("Cache-Control", "private, no-store");
      } else {
        res.setHeader("Cache-Control", "public, max-age=30, stale-while-revalidate=60");
        const existingVary = res.getHeader("Vary");
        if (!existingVary) {
          res.setHeader("Vary", "Authorization, Cookie, Accept-Encoding");
        }
      }
    }

    return next();
  };
}
