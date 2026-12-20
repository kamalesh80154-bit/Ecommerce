import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { AdminRoute, GuestOnlyRoute, ProtectedRoute } from "./components/common/RouteGuards";
import { ErrorBoundary, PageLoader } from "./components/common/UI";
import { StoreLayout } from "./components/store/StoreLayout";
import { AuthProvider } from "./context/AuthContext";
import { CartProvider } from "./context/CartContext";
import { ToastProvider } from "./context/ToastContext";
import { WishlistProvider } from "./context/WishlistContext";

// Lazy-loaded storefront, checkout, auth, and customer account routes
const HomePage = lazy(() =>
  import("./pages/store/HomePage").then((m) => ({ default: m.HomePage }))
);
const ProductsPage = lazy(() =>
  import("./pages/store/ProductsPage").then((m) => ({ default: m.ProductsPage }))
);
const ProductDetailPage = lazy(() =>
  import("./pages/store/ProductDetailPage").then((m) => ({ default: m.ProductDetailPage }))
);
const CartPage = lazy(() =>
  import("./pages/store/CartPage").then((m) => ({ default: m.CartPage }))
);
const WishlistPage = lazy(() =>
  import("./pages/store/WishlistPage").then((m) => ({ default: m.WishlistPage }))
);
const CheckoutPage = lazy(() =>
  import("./pages/store/CheckoutPage").then((m) => ({ default: m.CheckoutPage }))
);
const OrderConfirmationPage = lazy(() =>
  import("./pages/store/OrderConfirmationPage").then((m) => ({ default: m.OrderConfirmationPage }))
);
const NotFoundPage = lazy(() =>
  import("./pages/NotFoundPage").then((m) => ({ default: m.NotFoundPage }))
);

const LoginPage = lazy(() =>
  import("./pages/auth/AuthPages").then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import("./pages/auth/AuthPages").then((m) => ({ default: m.RegisterPage }))
);
const ForgotPasswordPage = lazy(() =>
  import("./pages/auth/AuthPages").then((m) => ({ default: m.ForgotPasswordPage }))
);
const ResetPasswordPage = lazy(() =>
  import("./pages/auth/AuthPages").then((m) => ({ default: m.ResetPasswordPage }))
);
const VerifyEmailPage = lazy(() =>
  import("./pages/auth/AuthPages").then((m) => ({ default: m.VerifyEmailPage }))
);
const NeonAuthPage = lazy(() =>
  import("./pages/auth/NeonAuthPage").then((m) => ({ default: m.NeonAuthPage }))
);

const AccountLayout = lazy(() =>
  import("./pages/account/AccountLayout").then((m) => ({ default: m.AccountLayout }))
);
const AccountPage = lazy(() =>
  import("./pages/account/AccountPage").then((m) => ({ default: m.AccountPage }))
);
const AddressesPage = lazy(() =>
  import("./pages/account/AddressesPage").then((m) => ({ default: m.AddressesPage }))
);
const NotificationsPage = lazy(() =>
  import("./pages/account/NotificationsPage").then((m) => ({ default: m.NotificationsPage }))
);
const OrdersPage = lazy(() =>
  import("./pages/account/OrdersPage").then((m) => ({ default: m.OrdersPage }))
);
const OrderDetailPage = lazy(() =>
  import("./pages/account/OrderDetailPage").then((m) => ({ default: m.OrderDetailPage }))
);
const OrderInvoicePage = lazy(() =>
  import("./pages/account/OrderInvoicePage").then((m) => ({ default: m.OrderInvoicePage }))
);

// Lazy-loaded single-admin console chunk (keeps customer storefront fast)
const AdminLayout = lazy(() =>
  import("./pages/admin/AdminLayout").then((m) => ({ default: m.AdminLayout }))
);
const AdminDashboardPage = lazy(() =>
  import("./pages/admin/AdminDashboardPage").then((m) => ({ default: m.AdminDashboardPage }))
);
const AdminProductsPage = lazy(() =>
  import("./pages/admin/AdminProductsPage").then((m) => ({ default: m.AdminProductsPage }))
);
const AdminCategoriesPage = lazy(() =>
  import("./pages/admin/AdminCategoriesPage").then((m) => ({ default: m.AdminCategoriesPage }))
);
const AdminInventoryPage = lazy(() =>
  import("./pages/admin/AdminInventoryPage").then((m) => ({ default: m.AdminInventoryPage }))
);
const AdminOrdersPage = lazy(() =>
  import("./pages/admin/AdminOrdersPage").then((m) => ({ default: m.AdminOrdersPage }))
);
const AdminCustomersPage = lazy(() =>
  import("./pages/admin/AdminCustomersPage").then((m) => ({ default: m.AdminCustomersPage }))
);
const AdminCouponsPage = lazy(() =>
  import("./pages/admin/AdminCouponsPage").then((m) => ({ default: m.AdminCouponsPage }))
);
const AdminReviewsPage = lazy(() =>
  import("./pages/admin/AdminReviewsPage").then((m) => ({ default: m.AdminReviewsPage }))
);
const AdminPaymentsPage = lazy(() =>
  import("./pages/admin/AdminPaymentsPage").then((m) => ({ default: m.AdminPaymentsPage }))
);
const AdminReportsPage = lazy(() =>
  import("./pages/admin/AdminReportsPage").then((m) => ({ default: m.AdminReportsPage }))
);
const AdminAuditLogsPage = lazy(() =>
  import("./pages/admin/AdminAuditLogsPage").then((m) => ({ default: m.AdminAuditLogsPage }))
);

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);
  return null;
}

function LazyRoute({ children, label = "Loading..." }) {
  return <Suspense fallback={<PageLoader label={label} />}>{children}</Suspense>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <ScrollToTop />
        <ToastProvider>
          <AuthProvider>
            <CartProvider>
              <WishlistProvider>
                <Routes>
                  {/* Customer Storefront Shell */}
                  <Route element={<StoreLayout />}>
                    <Route path="/" element={<LazyRoute><HomePage /></LazyRoute>} />
                    <Route path="/products" element={<LazyRoute><ProductsPage /></LazyRoute>} />
                    <Route path="/category/:slug" element={<LazyRoute><ProductsPage /></LazyRoute>} />
                    <Route path="/products/:slug" element={<LazyRoute><ProductDetailPage /></LazyRoute>} />
                    <Route path="/cart" element={<LazyRoute><CartPage /></LazyRoute>} />
                    <Route path="/checkout" element={<LazyRoute><CheckoutPage /></LazyRoute>} />
                    <Route
                      path="/order-confirmation/:id"
                      element={<LazyRoute><OrderConfirmationPage /></LazyRoute>}
                    />
                    <Route path="/verify-email" element={<LazyRoute><VerifyEmailPage /></LazyRoute>} />
                    <Route path="/neon-signup" element={<LazyRoute><NeonAuthPage /></LazyRoute>} />

                    {/* Guest-Only Auth Routes */}
                    <Route element={<GuestOnlyRoute />}>
                      <Route path="/login" element={<LazyRoute><LoginPage /></LazyRoute>} />
                      <Route path="/register" element={<LazyRoute><RegisterPage /></LazyRoute>} />
                      <Route path="/forgot-password" element={<LazyRoute><ForgotPasswordPage /></LazyRoute>} />
                      <Route path="/reset-password" element={<LazyRoute><ResetPasswordPage /></LazyRoute>} />
                    </Route>

                    {/* Protected Customer Routes */}
                    <Route element={<ProtectedRoute />}>
                      <Route path="/wishlist" element={<LazyRoute><WishlistPage /></LazyRoute>} />
                      <Route element={<LazyRoute><AccountLayout /></LazyRoute>}>
                        <Route path="/account" element={<LazyRoute><AccountPage /></LazyRoute>} />
                        <Route path="/account/addresses" element={<LazyRoute><AddressesPage /></LazyRoute>} />
                        <Route path="/account/notifications" element={<LazyRoute><NotificationsPage /></LazyRoute>} />
                        <Route path="/orders" element={<LazyRoute><OrdersPage /></LazyRoute>} />
                        <Route path="/orders/:id" element={<LazyRoute><OrderDetailPage /></LazyRoute>} />
                      </Route>
                    </Route>

                    <Route path="*" element={<LazyRoute><NotFoundPage /></LazyRoute>} />
                  </Route>

                  {/* Standalone Printable Invoice */}
                  <Route element={<ProtectedRoute />}>
                    <Route
                      path="/orders/:id/invoice"
                      element={<LazyRoute label="Loading invoice..."><OrderInvoicePage /></LazyRoute>}
                    />
                  </Route>

                  {/* Strict Single-Vendor ONE ADMIN Console (`user.role === "admin"`) */}
                  <Route element={<AdminRoute />}>
                    <Route
                      path="/admin"
                      element={
                        <Suspense fallback={<PageLoader label="Loading admin console..." />}>
                          <AdminLayout />
                        </Suspense>
                      }
                    >
                      <Route index element={<AdminDashboardPage />} />
                      <Route path="products" element={<AdminProductsPage />} />
                      <Route path="categories" element={<AdminCategoriesPage />} />
                      <Route path="inventory" element={<AdminInventoryPage />} />
                      <Route path="orders" element={<AdminOrdersPage />} />
                      <Route path="customers" element={<AdminCustomersPage />} />
                      <Route path="coupons" element={<AdminCouponsPage />} />
                      <Route path="reviews" element={<AdminReviewsPage />} />
                      <Route path="payments" element={<AdminPaymentsPage />} />
                      <Route path="reports" element={<AdminReportsPage />} />
                      <Route path="audit-logs" element={<AdminAuditLogsPage />} />
                    </Route>
                  </Route>
                </Routes>
              </WishlistProvider>
            </CartProvider>
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
