import { useEffect, useState } from "react";
import { ArrowUp, CreditCard, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import { Link } from "react-router-dom";
import { categoriesApi } from "../../services/api";

export function Footer() {
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    let active = true;
    categoriesApi
      .list({ limit: 50 })
      .then((res) => active && setCategories((res.data || []).slice(0, 8)))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <footer className="mt-5 bg-ss-navy text-white">
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        className="btn w-100 rounded-0 bg-ss-navy-light text-white small fw-semibold py-2 d-flex align-items-center justify-content-center gap-1 border-0"
      >
        <ArrowUp size={14} /> Back to top
      </button>

      <div className="border-bottom border-white border-opacity-10">
        <div className="container-xl py-4">
          <div className="row g-3">
            <div className="col-6 col-lg-3 d-flex align-items-start gap-2">
              <Truck size={20} style={{ color: "#fbbf24", flexShrink: 0 }} />
              <div>
                <div className="small fw-bold">Free Shipping ₹999+</div>
                <div className="text-white-50" style={{ fontSize: "0.72rem" }}>Express 1–2 day option</div>
              </div>
            </div>
            <div className="col-6 col-lg-3 d-flex align-items-start gap-2">
              <ShieldCheck size={20} style={{ color: "#fbbf24", flexShrink: 0 }} />
              <div>
                <div className="small fw-bold">Verified Checkout</div>
                <div className="text-white-50" style={{ fontSize: "0.72rem" }}>GST invoice on every order</div>
              </div>
            </div>
            <div className="col-6 col-lg-3 d-flex align-items-start gap-2">
              <CreditCard size={20} style={{ color: "#fbbf24", flexShrink: 0 }} />
              <div>
                <div className="small fw-bold">COD &amp; Razorpay</div>
                <div className="text-white-50" style={{ fontSize: "0.72rem" }}>Secure server-side verification</div>
              </div>
            </div>
            <div className="col-6 col-lg-3 d-flex align-items-start gap-2">
              <RotateCcw size={20} style={{ color: "#fbbf24", flexShrink: 0 }} />
              <div>
                <div className="small fw-bold">Easy Cancellation</div>
                <div className="text-white-50" style={{ fontSize: "0.72rem" }}>Cancel eligible orders anytime</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="container-xl py-5">
        <div className="row g-4">
          <div className="col-md-4">
            <div className="d-flex align-items-center gap-2 mb-3">
              <span
                className="rounded-3 d-inline-flex align-items-center justify-content-center fw-extrabold"
                style={{ width: 32, height: 32, backgroundColor: "#f59e0b", color: "#0e223d" }}
              >
                S
              </span>
              <span className="font-display fw-extrabold fs-5">
                Shop<span style={{ color: "#fbbf24" }}>Sphere</span>
              </span>
            </div>
            <p className="small text-white-50 mb-0">
              Single-vendor online store offering curated everyday essentials backed by live PostgreSQL inventory and transparent INR pricing.
            </p>
          </div>
          <div className="col-6 col-md-4">
            <h2 className="small fw-bold text-warning text-uppercase mb-3">Categories</h2>
            <ul className="list-unstyled d-flex flex-column gap-2 small mb-0">
              <li><Link to="/products" className="text-white-50 text-decoration-none">All Products</Link></li>
              {categories.map((cat) => (
                <li key={cat.id}>
                  <Link to={`/category/${cat.slug}`} className="text-white-50 text-decoration-none">
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="col-6 col-md-4">
            <h2 className="small fw-bold text-warning text-uppercase mb-3">Customer Account</h2>
            <ul className="list-unstyled d-flex flex-column gap-2 small mb-0">
              <li><Link to="/account" className="text-white-50 text-decoration-none">My Profile</Link></li>
              <li><Link to="/orders" className="text-white-50 text-decoration-none">My Orders &amp; Tracking</Link></li>
              <li><Link to="/account/addresses" className="text-white-50 text-decoration-none">Saved Addresses</Link></li>
              <li><Link to="/wishlist" className="text-white-50 text-decoration-none">Wishlist</Link></li>
              <li><Link to="/cart" className="text-white-50 text-decoration-none">Shopping Cart</Link></li>
            </ul>
          </div>
        </div>
      </div>

      <div className="bg-ss-navy-dark py-3 border-top border-white border-opacity-10">
        <div className="container-xl d-flex flex-column flex-sm-row justify-content-between align-items-center gap-2 text-white-50" style={{ fontSize: "0.72rem" }}>
          <span>© {new Date().getFullYear()} ShopSphere. All rights reserved.</span>
          <span>Single-Vendor Store · INR (₹)</span>
        </div>
      </div>
    </footer>
  );
}
