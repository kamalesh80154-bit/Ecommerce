# ShopSphere Backend-to-Frontend API Mapping

> Generated directly from inspecting the Express 5 + PostgreSQL backend in `../backend/backend/src/`.
> No endpoints, database columns, roles, or payment states have been invented.

## Architecture Overview

- **Base URL:** `/api/v1` (proxied in local dev via Vite to `http://localhost:3000`; configurable via `VITE_API_BASE_URL`)
- **Asset URLs:** Local uploaded product images served from `/uploads/*` (proxied in dev; configurable via `VITE_ASSETS_BASE_URL`)
- **Envelope Format:**
  - Success: `{ success: true, message: string, data: T, pagination?: { page, limit, total, totalPages } }`
  - Error: `{ success: false, message: string, code?: string, details?: Array<{ path, message }> }`
- **Money Format:** Stored and computed in integer **INR paise** (`100 paise = ₹1`). Note: fixed-type coupon `discount_value` is also stored/evaluated in **paise** (`couponService.js`).
- **Authentication:** Dual support (HTTP-only `access_token` + `refresh_token` cookies with readable `csrf_token` double-submit header **or** `Authorization: Bearer <token>`). Frontend uses **HTTP-only cookies + in-memory `X-CSRF-Token`** (no JWTs stored in `localStorage`).
- **Roles (`users.role`):** `'customer' | 'staff' | 'admin'` *(No seller/vendor role exists.)*

---

## Complete Endpoint Map

### 1. Health & Docs
| Method | Endpoint | Auth | Frontend Usage |
|---|---|---|---|
| `GET` | `/health`, `/api/v1/health` | Public | Backend health check |
| `GET` | `/api/docs`, `/api/openapi.json` | Public | Swagger documentation |

### 2. Authentication (`/api/v1/auth`)
| Method | Endpoint | Auth | Request / Key Fields | Frontend Consumer |
|---|---|---|---|---|
| `GET` | `/auth/csrf-token` | Public | Issues `csrf_token` cookie & JSON `{ csrfToken }` | `apiClient.ts` (`ensureCsrfToken`) |
| `POST` | `/auth/register` | Public | `{ fullName, email, password, phone? }` | `RegisterPage` |
| `POST` | `/auth/login` | Public | `{ email, password }` (merges guest cart) | `LoginPage` |
| `POST` | `/auth/refresh` | Cookie / Body | Rotates refresh token family | `apiClient.ts` (single-flight 401 retry) |
| `POST` | `/auth/logout` | Cookie / Public | Revokes refresh token, clears cookies | `Navbar`, `AccountLayout`, `AdminLayout` |
| `GET` | `/auth/me` | Required | Returns current user profile | `AuthContext` |
| `PATCH` | `/auth/me` | Required | `{ fullName?, phone? }` | `AccountPage` |
| `POST` | `/auth/change-password` | Required | `{ currentPassword, newPassword }` | `AccountPage` |
| `POST` | `/auth/forgot-password` | Public | `{ email }` | `ForgotPasswordPage` |
| `POST` | `/auth/reset-password` | Public | `{ token, newPassword }` | `ResetPasswordPage` |
| `POST` | `/auth/verify-email` | Public | `{ token }` | `VerifyEmailPage` |
| `POST` | `/auth/resend-verification` | Required | Empty body | `AccountPage` |
| `POST` | `/auth/deactivate` | Required | `{ password }` | `AccountPage` |

### 3. Customer Addresses, Wishlist & Notifications
| Method | Endpoint | Auth | Request / Key Fields | Frontend Consumer |
|---|---|---|---|---|
| `GET` | `/users/me/addresses` | Required | Returns `Address[]` | `AddressesPage`, `CheckoutPage`, `LocationModal` |
| `POST` | `/users/me/addresses` | Required | `{ label, recipientName, phone, line1, line2?, city, state, postalCode, country, isDefault }` | `AddressFormModal` |
| `PATCH` / `PUT` | `/users/me/addresses/:addressId` | Required | Partial/full address fields | `AddressFormModal` |
| `PATCH` | `/users/me/addresses/:addressId/default` | Required | Marks address default | `AddressesPage`, `LocationModal` |
| `DELETE` | `/users/me/addresses/:addressId` | Required | Deletes saved address | `AddressesPage` |
| `GET` | `/users/me/notifications` | Required | `?page&limit` → `{ items, unreadCount }` | `NotificationsPage` |
| `PATCH` | `/users/me/notifications/:id/read` | Required | Marks one read | `NotificationsPage` |
| `PATCH` | `/users/me/notifications/read-all` | Required | Marks all read | `NotificationsPage` |
| `PATCH` | `/users/me/notification-preferences` | Required | `{ email_orders?, email_promotions?, in_app? }` | `AccountPage` |
| `GET` | `/wishlist` | Required | Returns `WishlistItem[]` | `WishlistContext`, `WishlistPage` |
| `POST` | `/wishlist` | Required | `{ productId, variantId? }` | `WishlistContext` |
| `DELETE` | `/wishlist/:productId` | Required | Optional `?variantId=` | `WishlistContext`, `WishlistPage` |

### 4. Categories, Products & Reviews
| Method | Endpoint | Auth | Request / Key Fields | Frontend Consumer |
|---|---|---|---|---|
| `GET` | `/categories` | Public / Opt | `?page&limit&search&parentId&includeInactive` | `Navbar`, `HomePage`, `ProductsPage`, `Footer` |
| `GET` | `/categories/:idOrSlug` | Public / Opt | Category detail | `ProductsPage` (`/category/:slug`) |
| `POST` | `/categories` | `admin`/`staff` | `{ name, slug?, parentId?, description?, imageUrl?, isActive?, sortOrder? }` | `AdminCategoriesPage` |
| `PATCH` / `PUT` | `/categories/:id` | `admin`/`staff` | Category update fields | `AdminCategoriesPage` |
| `DELETE` | `/categories/:id` | `admin`/`staff` | `?archive=true&reassignTo=` | `AdminCategoriesPage` |
| `GET` | `/products` | Public / Opt | `?page&limit&search&category&brand&minPrice&maxPrice&inStock&featured&status&sort` | `HomePage`, `ProductsPage`, `Navbar` suggestions |
| `GET` | `/products/featured` | Public | `?limit=` | `HomePage` |
| `GET` | `/products/:idOrSlug` | Public / Opt | Full detail with `images[]`, `variants[]`, `metadata` | `ProductDetailPage`, `AdminProductsPage` |
| `GET` | `/products/:idOrSlug/related` | Public | `?limit=` | `ProductDetailPage` |
| `POST` | `/products` | `admin`/`staff` | Product + optional initialStock, images, variants | `AdminProductsPage` |
| `PATCH` / `PUT` | `/products/:id` | `admin`/`staff` | Product update fields | `AdminProductsPage` |
| `DELETE` | `/products/:id` | `admin`/`staff` | `?archive=true` (auto-archives if referenced by orders) | `AdminProductsPage` |
| `POST` | `/products/:id/images` | `admin`/`staff` | Multipart `image` (JPEG/PNG/WebP) or JSON `{ url, altText?, isPrimary?, sortOrder? }` | `AdminProductsPage` |
| `DELETE` | `/products/:id/images/:imageId` | `admin`/`staff` | Removes DB record + local file | `AdminProductsPage` |
| `POST` / `PATCH` / `DELETE` | `/products/:id/variants[/:variantId]` | `admin`/`staff` | Variant CRUD + initial stock | `AdminProductsPage` |
| `GET` | `/products/:idOrSlug/reviews` | Public | `?page&limit&rating&sort=newest|highest|lowest` → `{ summary, items }` | `ProductDetailPage`, `HomePage` |
| `POST` | `/products/:id/reviews` | Required | `{ rating (1-5), title?, comment? }` | `ProductDetailPage` |
| `PATCH` / `DELETE` | `/reviews/:reviewId` | Required | Owner or staff/admin | `ProductDetailPage` |

### 5. Cart, Coupons, Shipping, Checkout, Orders & Payments
| Method | Endpoint | Auth | Request / Key Fields | Frontend Consumer |
|---|---|---|---|---|
| `GET` | `/cart` | Opt (Guest cookie) | `?shippingMethod=standard|express` | `CartContext` |
| `POST` | `/cart/items` | Opt | `{ productId, variantId?, quantity }` | `CartContext` |
| `PATCH` / `DELETE` | `/cart/items/:itemId` | Opt | `{ quantity }` / remove | `CartContext`, `CartPage`, `CartDrawer` |
| `DELETE` | `/cart` | Opt | Clear all cart items | `CartPage` |
| `POST` / `DELETE` | `/cart/apply-coupon`, `/cart/coupon` | Opt | `{ code }` | `CartPage`, `CheckoutPage` |
| `POST` | `/cart/merge` | Required | Merges guest cart (also automatic on login/register) | Backend auth flow |
| `POST` | `/coupons/validate` | Opt | `{ code, subtotalPaise? | subtotal? }` | Exposed in `couponsApi.validate` |
| `POST` | `/shipping/calculate` | Public | `{ subtotalPaise?, shippingMethod, postalCode?, country? }` | `ProductDetailPage` PIN estimator, `LocationModal` |
| `POST` | `/checkout` | Opt (or `guestEmail`) | `{ addressId | shippingAddress, guestEmail?, paymentMethod, shippingMethod, expectedTotalPaise?, notes? }` + `Idempotency-Key` | `CheckoutPage` |
| `GET` | `/payments/methods` | Public | `{ cod, razorpayTest, email }` | `CheckoutPage` |
| `POST` | `/payments/create-order` | Opt | `{ orderId, idempotencyKey? }` | `OrderConfirmationPage`, `OrderDetailPage` |
| `POST` | `/payments/verify` | Opt | `{ orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature }` | `CheckoutPage`, `OrderConfirmationPage`, `OrderDetailPage` |
| `POST` | `/payments/fail` | Opt | `{ orderId, razorpayOrderId?, reason? }` | `CheckoutPage`, `OrderConfirmationPage` |
| `GET` | `/orders` | Required | `?page&limit&status` | `OrdersPage` |
| `GET` | `/orders/:id` | Required | Order detail + items, payments, refunds, shipment | `OrderDetailPage`, `OrderConfirmationPage` |
| `GET` | `/orders/:id/tracking` | Required | Tracking status & shipment | Exposed in `ordersApi.tracking` |
| `GET` | `/orders/:id/invoice` | Required | GST tax invoice payload | `OrderInvoicePage` |
| `POST` | `/orders/:id/cancel` | Required | `{ reason }` (only `pending_payment`/`confirmed`/`processing`) | `OrderDetailPage` |

### 6. Admin & Staff Console (`/api/v1/admin`)
| Method | Endpoint | Role | Frontend Consumer |
|---|---|---|---|
| `GET` | `/admin/dashboard` | `admin` / `staff` | `AdminDashboardPage` |
| `GET` | `/admin/products` | `admin` / `staff` | `AdminProductsPage` |
| `GET` | `/admin/categories` | `admin` / `staff` | `AdminCategoriesPage` |
| `GET` | `/admin/inventory`, `/admin/inventory/low-stock` | `admin` / `staff` | `AdminInventoryPage` |
| `PATCH` | `/admin/inventory/:inventoryId` | `admin` / `staff` | `AdminInventoryPage` |
| `GET` | `/admin/orders`, `/admin/orders/:id` | `admin` / `staff` | `AdminOrdersPage` |
| `PATCH` | `/admin/orders/:id/status`, `/admin/orders/:id/shipment` | `admin` / `staff` | `AdminOrdersPage` |
| `GET` | `/admin/customers`, `/admin/customers/:id` | `admin` / `staff` | `AdminCustomersPage` |
| `PATCH` | `/admin/customers/:id` | **`admin` only** | `AdminCustomersPage` |
| `GET` / `POST` / `PATCH` | `/admin/coupons`, `/admin/coupons/:id` | `admin` / `staff` | `AdminCouponsPage` |
| `DELETE` | `/admin/coupons/:id` | **`admin` only** | `AdminCouponsPage` |
| `GET` | `/admin/reviews` | `admin` / `staff` | `AdminReviewsPage` |
| `PATCH` | `/admin/reviews/:id/status` | `admin` / `staff` | `AdminReviewsPage` |
| `GET` | `/admin/payments`, `/admin/refunds` | `admin` / `staff` | `AdminPaymentsPage` |
| `POST` | `/admin/payments/:paymentId/refund` | **`admin` only** | `AdminPaymentsPage` |
| `GET` | `/admin/reports/sales`, `/admin/reports/revenue` | `admin` / `staff` | `AdminReportsPage`, `AdminDashboardPage` |
| `GET` | `/admin/audit-logs` | **`admin` only** | `AdminAuditLogsPage` |

---

## Missing / Unavailable Backend Capabilities

These requested marketplace features do **not** have endpoints in the existing backend and are documented honestly rather than mocked:

1. **Multi-Seller / Vendor System:** No `seller` role, seller registration, seller-owned products/orders, or commission tables exist. No seller dashboard is shown.
2. **Customer Self-Service Return / Refund Requests:** Customers can cancel eligible orders (`POST /orders/:id/cancel`), and admins issue refunds (`POST /admin/payments/:paymentId/refund`), but there is no customer return-request endpoint.
3. **Standalone Brands Management API (`/brands`):** Brands exist only as a nullable string column on `products`; filters and homepage brand showcases are derived from live catalog records.
4. **Server-Side Minimum Rating Filter on `GET /products`:** `listProductsQuerySchema` has no `minRating` query parameter. On the listing page, rating filtering is explicitly labeled as filtering the **currently loaded page** rather than silently distorting server pagination.
5. **Public Coupons List / Promotional Banners CMS:** Only `POST /coupons/validate` and admin `/admin/coupons` exist. Promotional banners link to live categories, featured items, and real discounted products (`compareAtPricePaise > pricePaise`).
6. **Newsletter Subscription Endpoint:** No endpoint exists; footer directs users to Account Notification Preferences.
7. **Global Reviews Feed & Recently Viewed Endpoints:** Reviews are fetched per product; recently viewed product slugs are saved locally in browser storage and hydrated live via `GET /products/:slug`.
8. **Guest Order Tracking Lookup:** `/orders` and `/orders/:id` require authentication.
9. **Product Image Reordering / Primary Switching (`PATCH`)** and **Admin Store Settings API:** Not implemented in the backend (`config` is environment-variable driven).
10. **Strict PIN-code Delivery Serviceability Lookup:** `POST /shipping/calculate` validates 6-digit Indian PIN format and calculates rates/ETAs, always returning `serviceable: true`.
