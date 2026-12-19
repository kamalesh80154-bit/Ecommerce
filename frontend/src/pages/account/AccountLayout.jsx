import { Bell, Heart, LayoutDashboard, LogOut, MapPin, Package, User } from "lucide-react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

const NAV = [
  { to: "/account", label: "Profile & Security", icon: User, end: true },
  { to: "/orders", label: "My Orders", icon: Package },
  { to: "/addresses", label: "Saved Addresses", icon: MapPin },
  { to: "/wishlist", label: "Wishlist", icon: Heart },
  { to: "/notifications", label: "Notifications", icon: Bell },
];

export function AccountLayout() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="container-xl py-4">
      <div className="row g-4">
        <aside className="col-lg-3">
          <div className="ss-card p-3">
            <div className="d-flex align-items-center gap-3 pb-3 mb-3 border-bottom">
              <div
                className="rounded-circle d-flex align-items-center justify-content-center fw-bold text-white flex-shrink-0"
                style={{ width: 42, height: 42, backgroundColor: "#0e223d" }}
              >
                {user?.fullName?.charAt(0)?.toUpperCase() || "U"}
              </div>
              <div className="min-w-0">
                <div className="small fw-bold text-truncate">{user?.fullName}</div>
                <div className="text-secondary text-truncate" style={{ fontSize: "0.72rem" }}>{user?.email}</div>
              </div>
            </div>

            <nav className="nav flex-row flex-lg-column gap-1 overflow-auto pb-1">
              {NAV.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `nav-link rounded-3 d-flex align-items-center gap-2 small fw-semibold text-nowrap ${
                      isActive ? "bg-ss-navy text-white" : "text-dark"
                    }`
                  }
                >
                  <Icon size={15} /> {label}
                </NavLink>
              ))}
              {isAdmin && (
                <NavLink to="/admin" className="nav-link rounded-3 d-flex align-items-center gap-2 small fw-bold text-primary text-nowrap bg-primary bg-opacity-10">
                  <LayoutDashboard size={15} /> Admin Dashboard
                </NavLink>
              )}
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  navigate("/login");
                }}
                className="nav-link rounded-3 d-flex align-items-center gap-2 small fw-semibold text-danger text-nowrap border-0 bg-transparent text-start"
              >
                <LogOut size={15} /> Sign Out
              </button>
            </nav>
          </div>
        </aside>
        <div className="col-lg-9 min-w-0">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
