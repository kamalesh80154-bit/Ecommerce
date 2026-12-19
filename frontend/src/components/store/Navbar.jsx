import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ChevronDown,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Search,
  ShoppingCart,
  Tag,
  User,
  X,
  Zap,
  Star,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useCart } from "../../context/CartContext";
import { useWishlist } from "../../context/WishlistContext";
import { categoriesApi, productsApi } from "../../services/api";
import { discountPercent, formatINRFromPaise, optimizeImageUrl } from "../../utils/format";

export function Navbar() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { itemCount, setDrawerOpen } = useCart();
  const { count: wishlistCount } = useWishlist();
  const navigate = useNavigate();
  const location = useLocation();

  const [categories, setCategories] = useState([]);
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchScope, setSearchScope] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);

  const searchRef = useRef(null);
  const accRef = useRef(null);

  useEffect(() => {
    let active = true;
    categoriesApi
      .list({ limit: 50 })
      .then((res) => active && setCategories((res.data || []).slice(0, 20)))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setAccountOpen(false);
    setSearchFocused(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onDown = (e) => {
      if (accRef.current && !accRef.current.contains(e.target)) setAccountOpen(false);
      if (searchRef.current && !searchRef.current.contains(e.target)) setSearchFocused(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    setSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await productsApi.list(
          { search: trimmed, limit: 6, ...(searchScope ? { category: searchScope } : {}) },
          controller.signal
        );
        setSuggestions(res.data);
      } catch {
        // ignore cancellation
      } finally {
        setSearching(false);
      }
    }, 230);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, searchScope]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setSearchFocused(false);
    const sp = new URLSearchParams();
    if (searchQuery.trim()) sp.set("search", searchQuery.trim());
    if (searchScope) {
      navigate(`/category/${encodeURIComponent(searchScope)}${sp.toString() ? `?${sp.toString()}` : ""}`);
    } else {
      navigate(`/products${sp.toString() ? `?${sp.toString()}` : ""}`);
    }
  };

  const renderSearch = (isMobile = false) => (
    <div ref={!isMobile ? searchRef : undefined} className="position-relative w-100">
      <form onSubmit={handleSearchSubmit} className="input-group ss-search-group bg-white">
        {!isMobile && (
          <select
            aria-label="Search category"
            value={searchScope}
            onChange={(e) => setSearchScope(e.target.value)}
            className="form-select border-0 bg-light text-secondary small fw-medium d-none d-md-block"
            style={{ maxWidth: 145, fontSize: "0.78rem" }}
          >
            <option value="">All</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.slug}>
                {cat.name}
              </option>
            ))}
          </select>
        )}
        <input
          type="search"
          className="form-control border-0 py-2"
          placeholder="Search products, brands, SKUs..."
          aria-label="Search products"
          value={searchQuery}
          onFocus={() => setSearchFocused(true)}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setSearchFocused(true);
          }}
        />
        <button
          type="submit"
          aria-label="Submit search"
          className="btn btn-ss-amber px-3 d-flex align-items-center"
        >
          <Search size={18} />
        </button>
      </form>

      {!isMobile && searchFocused && searchQuery.trim().length >= 2 && (
        <div className="ss-search-dropdown">
          {searching ? (
            <div className="p-3 small text-secondary">Searching catalog…</div>
          ) : suggestions.length === 0 ? (
            <div className="p-3 text-center">
              <div className="small fw-semibold">No products found</div>
              <div className="text-secondary" style={{ fontSize: "0.72rem" }}>
                Try another keyword or department.
              </div>
            </div>
          ) : (
            <>
              <div className="list-group list-group-flush">
                {suggestions.map((item) => {
                  const img = optimizeImageUrl(item.primaryImage, 96, 65);
                  const pct = discountPercent(item.pricePaise, item.compareAtPricePaise);
                  return (
                    <Link
                      key={item.id}
                      to={`/products/${item.slug}`}
                      onClick={() => setSearchFocused(false)}
                      className="list-group-item list-group-item-action d-flex align-items-center gap-3 py-2"
                    >
                      <div
                        className="rounded border bg-light flex-shrink-0 d-flex align-items-center justify-content-center"
                        style={{ width: 42, height: 42 }}
                      >
                        {img ? (
                          <img
                            src={img}
                            alt=""
                            width={34}
                            height={34}
                            loading="lazy"
                            decoding="async"
                            className="w-100 h-100 object-fit-contain p-1"
                          />
                        ) : (
                          <Package size={16} className="text-secondary" />
                        )}
                      </div>
                      <div className="min-w-0 flex-grow-1">
                        <div className="small fw-semibold text-dark text-truncate">{item.name}</div>
                        <div className="d-flex align-items-center gap-2" style={{ fontSize: "0.74rem" }}>
                          <span className="fw-bold text-dark tabular-nums">
                            {formatINRFromPaise(item.pricePaise, { whole: true })}
                          </span>
                          {pct > 0 && <span className="fw-semibold text-success">{pct}% off</span>}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={handleSearchSubmit}
                className="btn btn-light btn-sm w-100 rounded-0 border-top fw-bold text-primary py-2 d-flex align-items-center justify-content-center gap-1"
              >
                View all results <ArrowRight size={13} />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );

  return (
    <>
      <header className="sticky-top shadow-sm">
        {/* Announcement Strip */}
        <div className="bg-ss-navy-dark text-center text-white-50 py-1 px-2" style={{ fontSize: "0.72rem" }}>
          Free Standard Shipping on orders <strong className="text-warning">₹999+</strong>
          <span className="mx-2 opacity-50">|</span>
          Cash on Delivery &amp; Secure Online Checkout Available
        </div>

        {/* Main Header */}
        <div className="bg-ss-navy text-white py-2">
          <div className="container-xl d-flex flex-wrap flex-lg-nowrap align-items-center justify-content-between gap-2 gap-lg-3">
            <div className="d-flex align-items-center gap-2">
              <button
                type="button"
                aria-label="Open menu"
                onClick={() => setMobileOpen(true)}
                className="btn btn-sm text-white d-lg-none p-1"
              >
                <Menu size={22} />
              </button>

              <Link to="/" className="d-flex align-items-center gap-2 text-decoration-none text-white">
                <span
                  className="rounded-3 d-inline-flex align-items-center justify-content-center fw-extrabold"
                  style={{ width: 34, height: 34, backgroundColor: "#f59e0b", color: "#0e223d", fontSize: "1.1rem" }}
                >
                  S
                </span>
                <div className="lh-1">
                  <div className="font-display fw-extrabold fs-5">
                    Shop<span style={{ color: "#fbbf24" }}>Sphere</span>
                  </div>
                  <div className="text-uppercase text-white-50 d-none d-sm-block" style={{ fontSize: "0.58rem", letterSpacing: "0.08em" }}>
                    Official Store
                  </div>
                </div>
              </Link>
            </div>

            <div className="d-none d-lg-block flex-grow-1 mx-3" style={{ maxWidth: 660 }}>
              {renderSearch(false)}
            </div>

            <div className="d-flex align-items-center gap-1 gap-sm-2">
              {isAdmin && (
                <Link
                  to="/admin"
                  className="btn btn-sm fw-bold text-white d-none d-sm-inline-flex align-items-center gap-1"
                  style={{ backgroundColor: "#ea580c" }}
                >
                  <LayoutDashboard size={14} /> Admin
                </Link>
              )}

              <div ref={accRef} className="position-relative">
                {isAuthenticated ? (
                  <button
                    type="button"
                    onClick={() => setAccountOpen((v) => !v)}
                    className="btn btn-sm text-white d-flex align-items-center gap-1 px-2 py-1"
                    style={{ backgroundColor: accountOpen ? "rgba(255,255,255,0.12)" : "transparent" }}
                  >
                    <User size={16} className="d-sm-none" />
                    <div className="d-none d-sm-block text-start lh-1">
                      <div className="text-white-50" style={{ fontSize: "0.65rem" }}>
                        Hello, {user?.fullName?.split(" ")[0]}
                      </div>
                      <div className="fw-bold d-flex align-items-center gap-1" style={{ fontSize: "0.78rem" }}>
                        Account <ChevronDown size={12} />
                      </div>
                    </div>
                  </button>
                ) : (
                  <Link to="/login" className="btn btn-light btn-sm fw-bold px-3 d-inline-flex align-items-center gap-1">
                    <User size={14} /> Sign In
                  </Link>
                )}

                {accountOpen && isAuthenticated && (
                  <div
                    className="position-absolute end-0 mt-2 bg-white text-dark rounded-3 border shadow-lg p-1"
                    style={{ width: 230, zIndex: 1080 }}
                  >
                    <div className="px-3 py-2 border-bottom">
                      <div className="small fw-bold text-truncate">{user?.fullName}</div>
                      <div className="text-secondary text-truncate" style={{ fontSize: "0.72rem" }}>{user?.email}</div>
                    </div>
                    <Link to="/account" className="dropdown-item rounded py-2 small d-flex align-items-center gap-2">
                      <User size={14} /> My Account
                    </Link>
                    <Link to="/orders" className="dropdown-item rounded py-2 small d-flex align-items-center gap-2">
                      <Package size={14} /> My Orders
                    </Link>
                    <Link to="/wishlist" className="dropdown-item rounded py-2 small d-flex align-items-center gap-2">
                      <Heart size={14} /> Wishlist
                    </Link>
                    {isAdmin && (
                      <Link to="/admin" className="dropdown-item rounded py-2 small fw-bold text-primary d-flex align-items-center gap-2">
                        <LayoutDashboard size={14} /> Admin Dashboard
                      </Link>
                    )}
                    <div className="border-top mt-1 pt-1">
                      <button
                        type="button"
                        onClick={async () => {
                          await logout();
                          navigate("/");
                        }}
                        className="dropdown-item rounded py-2 small text-danger d-flex align-items-center gap-2"
                      >
                        <LogOut size={14} /> Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <Link
                to="/orders"
                className="btn btn-sm text-white d-none d-md-block text-start lh-1 px-2 py-1"
              >
                <div className="text-white-50" style={{ fontSize: "0.65rem" }}>Track</div>
                <div className="fw-bold" style={{ fontSize: "0.78rem" }}>Orders</div>
              </Link>

              <Link
                to="/wishlist"
                aria-label="Wishlist"
                className="btn btn-sm text-white position-relative px-2"
              >
                <Heart size={19} />
                {wishlistCount > 0 && (
                  <span
                    className="badge rounded-pill position-absolute top-0 end-0"
                    style={{ backgroundColor: "#ea580c", fontSize: "0.6rem" }}
                  >
                    {wishlistCount}
                  </span>
                )}
              </Link>

              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label={`Open shopping cart (${itemCount} items)`}
                className="btn btn-sm text-white d-flex align-items-center gap-2 px-2"
              >
                <span className="position-relative">
                  <ShoppingCart size={20} />
                  <span
                    className="badge rounded-pill position-absolute top-0 start-100 translate-middle tabular-nums"
                    style={{ backgroundColor: "#f59e0b", color: "#0e223d", fontSize: "0.62rem" }}
                  >
                    {itemCount}
                  </span>
                </span>
                <span className="d-none d-sm-inline small fw-bold">Cart</span>
              </button>
            </div>

            <div className="w-100 d-lg-none pt-1">{renderSearch(true)}</div>
          </div>
        </div>

        {/* Category Strip */}
        <nav className="bg-ss-navy-light text-white" aria-label="Product categories" style={{ minHeight: 38 }}>
          <div className="container-xl ss-dept-strip d-flex align-items-center gap-1 py-1" style={{ minHeight: 38 }}>
            <Link to="/products" className="btn btn-sm text-white text-nowrap py-1 px-2 fw-semibold" style={{ fontSize: "0.78rem" }}>
              All Products
            </Link>
            <Link to="/products?sort=price_asc" className="btn btn-sm text-warning text-nowrap py-1 px-2 fw-semibold d-inline-flex align-items-center gap-1" style={{ fontSize: "0.78rem" }}>
              <Zap size={13} /> Deals
            </Link>
            <Link to="/products?sort=rating_desc" className="btn btn-sm text-white text-nowrap py-1 px-2 d-inline-flex align-items-center gap-1" style={{ fontSize: "0.78rem" }}>
              <Star size={13} /> Top Rated
            </Link>
            <Link to="/products?featured=true" className="btn btn-sm text-white text-nowrap py-1 px-2" style={{ fontSize: "0.78rem" }}>
              Featured
            </Link>
            <span className="text-white-50 mx-1">|</span>
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/category/${cat.slug}`}
                className={`btn btn-sm text-nowrap py-1 px-2 ${
                  location.pathname === `/category/${cat.slug}` ? "btn-light text-dark fw-bold" : "text-white"
                }`}
                style={{ fontSize: "0.78rem" }}
              >
                <Tag size={11} className="me-1 opacity-75" />
                {cat.name}
              </Link>
            ))}
          </div>
        </nav>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="ss-drawer-backdrop"
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <aside className="ss-drawer-panel bg-white" style={{ maxWidth: 310 }}>
            <div className="bg-ss-navy text-white px-4 py-3 d-flex align-items-center justify-content-between">
              <div className="fw-bold small d-flex align-items-center gap-2">
                <User size={16} />
                {isAuthenticated ? `Hello, ${user?.fullName?.split(" ")[0]}` : "Welcome, Guest"}
              </div>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMobileOpen(false)}
                className="btn btn-sm p-1 text-white border-0"
              >
                <X size={20} />
              </button>
            </div>
            <div className="flex-grow-1 overflow-auto p-3">
              <div className="text-uppercase fw-bold text-secondary mb-2" style={{ fontSize: "0.7rem" }}>
                Categories
              </div>
              <div className="list-group list-group-flush mb-3">
                <Link to="/products" className="list-group-item list-group-item-action small fw-semibold">
                  All Products
                </Link>
                {categories.map((cat) => (
                  <Link
                    key={cat.id}
                    to={`/category/${cat.slug}`}
                    className="list-group-item list-group-item-action small d-flex justify-content-between"
                  >
                    <span>{cat.name}</span>
                    {typeof cat.productCount === "number" && (
                      <span className="badge bg-light text-secondary">{cat.productCount}</span>
                    )}
                  </Link>
                ))}
              </div>
              <div className="text-uppercase fw-bold text-secondary mb-2" style={{ fontSize: "0.7rem" }}>
                Customer Links
              </div>
              <div className="list-group list-group-flush">
                <Link to="/account" className="list-group-item list-group-item-action small">My Account</Link>
                <Link to="/orders" className="list-group-item list-group-item-action small">My Orders</Link>
                <Link to="/account/addresses" className="list-group-item list-group-item-action small">Saved Addresses</Link>
                <Link to="/wishlist" className="list-group-item list-group-item-action small">Wishlist</Link>
                {isAdmin && (
                  <Link to="/admin" className="list-group-item list-group-item-action small fw-bold text-primary">
                    Admin Dashboard
                  </Link>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
