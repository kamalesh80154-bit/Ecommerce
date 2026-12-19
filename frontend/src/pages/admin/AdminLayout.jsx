import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  Boxes,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  ExternalLink,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Users,
  X,
} from "lucide-react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { healthApi } from "../../services/api";

const NAV_ITEMS = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/products", label: "Product Cards", icon: Package },
  { to: "/admin/categories", label: "Categories", icon: FolderTree },
  { to: "/admin/inventory", label: "Inventory", icon: Boxes },
  { to: "/admin/orders", label: "Orders", icon: ShoppingBag },
  { to: "/admin/customers", label: "Customers", icon: Users },
  { to: "/admin/coupons", label: "Coupons", icon: Tag },
  { to: "/admin/reviews", label: "Reviews", icon: MessageSquare },
  { to: "/admin/payments", label: "Payments", icon: CreditCard },
  { to: "/admin/reports", label: "Reports", icon: BarChart3 },
  { to: "/admin/audit-logs", label: "Audit Logs", icon: Activity },
];

export function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [health, setHealth] = useState({ state: "checking", label: "Checking API" });

  const checkHealth = useCallback(async () => {
    setHealth({ state: "checking", label: "Checking API" });
    try {
      await healthApi.check();
      setHealth({ state: "online", label: "API Connected" });
    } catch {
      setHealth({ state: "offline", label: "API Offline" });
    }
  }, []);

  useEffect(() => {
    void checkHealth();
  }, [checkHealth]);

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  const renderLinks = (isCollapsed = false, onNavigate) => (
    <nav className="d-flex flex-column gap-1 px-2 flex-grow-1" aria-label="Admin navigation">
      {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          title={isCollapsed ? label : undefined}
          className={({ isActive }) =>
            `ss-admin-link ${isActive ? "active" : ""} ${isCollapsed ? "justify-content-center px-2" : ""}`
          }
        >
          <Icon size={18} className="flex-shrink-0" />
          {!isCollapsed && <span className="text-truncate">{label}</span>}
        </NavLink>
      ))}
    </nav>
  );

  const healthBadgeClass =
    health.state === "online"
      ? "ss-badge-success"
      : health.state === "offline"
        ? "ss-badge-danger"
        : "ss-badge-neutral";

  return (
    <div className="d-flex min-vh-100" style={{ backgroundColor: "var(--ss-canvas)" }}>
      {/* Desktop collapsible sidebar */}
      <aside
        className={`ss-admin-sidebar d-none d-lg-flex flex-column position-sticky top-0 vh-100 overflow-y-auto py-3 ${
          collapsed ? "collapsed" : ""
        }`}
      >
        <div className={`d-flex align-items-center mb-3 px-3 ${collapsed ? "justify-content-center" : "justify-content-between"}`}>
          {!collapsed && (
            <Link to="/admin" className="text-white text-decoration-none d-flex align-items-center gap-2 min-w-0">
              <div
                className="rounded-3 d-inline-flex align-items-center justify-content-center fw-extrabold flex-shrink-0"
                style={{ width: 32, height: 32, backgroundColor: "#f59e0b", color: "#0e223d" }}
              >
                S
              </div>
              <div className="min-w-0">
                <div className="fw-extrabold font-display small lh-1 text-truncate">ShopSphere</div>
                <div className="text-white-50" style={{ fontSize: "0.65rem" }}>
                  Single-Store Admin
                </div>
              </div>
            </Link>
          )}
          <button
            type="button"
            className="btn btn-sm p-1 border-0 text-white-50"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setCollapsed((c) => !c)}
          >
            {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
        </div>

        {renderLinks(collapsed)}

        <div className="border-top border-secondary border-opacity-25 pt-3 mt-3 px-2 d-flex flex-column gap-1">
          <Link
            to="/"
            className={`ss-admin-link ${collapsed ? "justify-content-center px-2" : ""}`}
            title={collapsed ? "View Storefront" : undefined}
          >
            <ExternalLink size={18} className="flex-shrink-0" />
            {!collapsed && <span>View Storefront</span>}
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className={`ss-admin-link border-0 bg-transparent w-100 text-start ${
              collapsed ? "justify-content-center px-2" : ""
            }`}
            title={collapsed ? "Logout" : undefined}
          >
            <LogOut size={18} className="flex-shrink-0" />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div
          className="ss-drawer-backdrop d-lg-none"
          role="dialog"
          aria-modal="true"
          aria-label="Admin menu"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <div className="ss-drawer-panel bg-ss-navy text-white p-3" style={{ maxWidth: 280 }}>
            <div className="d-flex align-items-center justify-content-between mb-3 px-1">
              <div className="d-flex align-items-center gap-2">
                <div
                  className="rounded-3 d-inline-flex align-items-center justify-content-center fw-extrabold"
                  style={{ width: 32, height: 32, backgroundColor: "#f59e0b", color: "#0e223d" }}
                >
                  S
                </div>
                <div>
                  <div className="fw-bold font-display small lh-1">ShopSphere</div>
                  <div className="text-white-50" style={{ fontSize: "0.65rem" }}>
                    Admin Console
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-sm p-1 border-0 text-white"
                aria-label="Close menu"
                onClick={() => setMobileOpen(false)}
              >
                <X size={20} />
              </button>
            </div>
            <div className="overflow-y-auto flex-grow-1">{renderLinks(false, () => setMobileOpen(false))}</div>
            <div className="border-top border-secondary border-opacity-25 pt-3 mt-2 d-flex flex-column gap-1">
              <Link to="/" onClick={() => setMobileOpen(false)} className="ss-admin-link">
                <ExternalLink size={18} /> View Storefront
              </Link>
              <button type="button" onClick={handleLogout} className="ss-admin-link border-0 bg-transparent text-start">
                <LogOut size={18} /> Logout
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-grow-1 d-flex flex-column min-w-0">
        <header className="bg-white border-bottom sticky-top px-3 px-md-4 py-2 d-flex align-items-center justify-content-between gap-2">
          <div className="d-flex align-items-center gap-2 min-w-0">
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary d-lg-none"
              aria-label="Open admin menu"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={18} />
            </button>
            <div className="d-flex align-items-center gap-2 min-w-0">
              <span
                className="badge ss-badge-info d-inline-flex align-items-center gap-1"
                style={{ fontSize: "0.68rem" }}
              >
                <ShieldCheck size={12} /> Store Admin
              </span>
              <span className="small text-secondary d-none d-md-inline text-truncate">
                {user?.fullName || user?.email}
              </span>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={checkHealth}
              className={`badge rounded-pill border-1 d-inline-flex align-items-center gap-1 ${healthBadgeClass}`}
              style={{ fontSize: "0.7rem", cursor: "pointer", padding: "0.4em 0.7em" }}
              title="Click to re-check backend API health"
            >
              <span
                className="rounded-circle d-inline-block"
                style={{
                  width: 7,
                  height: 7,
                  backgroundColor:
                    health.state === "online"
                      ? "#15803d"
                      : health.state === "offline"
                        ? "#b91c1c"
                        : "#64748b",
                }}
              />
              {health.label}
              <RefreshCw size={10} />
            </button>
            <Link to="/" className="btn btn-sm btn-outline-secondary d-none d-sm-inline-flex align-items-center gap-1">
              <ExternalLink size={13} /> Store
            </Link>
          </div>
        </header>

        <main className="p-3 p-md-4 flex-grow-1">
          <div className="container-fluid px-0">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
