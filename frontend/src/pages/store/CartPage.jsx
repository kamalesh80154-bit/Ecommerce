import { useState } from "react";
import { AlertTriangle, ArrowRight, Minus, Package, Plus, ShoppingCart, Tag, Trash2, Truck, X } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { ConfirmDialog, EmptyState, PageLoader } from "../../components/common/UI";
import { useCart } from "../../context/CartContext";
import { formatINRFromPaise, resolveAssetUrl } from "../../utils/format";

export function CartPage() {
  const {
    cart,
    loading,
    updating,
    updateItemQuantity,
    removeItem,
    clearCart,
    applyCoupon,
    removeCoupon,
    shippingMethod,
    setShippingMethod,
  } = useCart();
  const navigate = useNavigate();
  const [couponInput, setCouponInput] = useState("");
  const [clearOpen, setClearOpen] = useState(false);

  if (loading && !cart) return <PageLoader />;
  if (!cart || !cart.items?.length) {
    return (
      <div className="container py-5">
        <EmptyState
          icon={<ShoppingCart size={32} />}
          title="Your cart is empty"
          description="Looks like you haven't added anything yet. Browse our catalog to find everyday essentials."
          action={<Link to="/products" className="btn btn-ss-amber px-4">Continue Shopping</Link>}
        />
      </div>
    );
  }

  const freeThreshold = cart.shippingQuote?.freeShippingThresholdPaise ?? 99900;
  const effSubtotal = Math.max(0, cart.subtotalPaise - cart.discountPaise);
  const remaining = Math.max(0, freeThreshold - effSubtotal);
  const pct = Math.min(100, freeThreshold > 0 ? (effSubtotal / freeThreshold) * 100 : 100);

  return (
    <div className="container-xl py-4 ss-fade-in">
      <div className="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-3">
        <div>
          <h1 className="h3 fw-extrabold font-display mb-0">Shopping Cart</h1>
          <div className="small text-secondary tabular-nums">{cart.itemCount} item(s)</div>
        </div>
        <button type="button" className="btn btn-outline-danger btn-sm d-inline-flex align-items-center gap-1" onClick={() => setClearOpen(true)}>
          <Trash2 size={14} /> Clear Cart
        </button>
      </div>

      {cart.hasAvailabilityIssues && (
        <div className="alert alert-danger d-flex align-items-center gap-2 rounded-3 small">
          <AlertTriangle size={18} />
          <span>Some items need attention (out of stock or reduced quantity). Update them before checkout.</span>
        </div>
      )}

      <div className="row g-4">
        <div className="col-lg-8">
          <div className="ss-card p-3 mb-3">
            <div className="small d-flex align-items-center gap-2">
              <Truck size={16} style={{ color: "#15803d" }} />
              {remaining === 0 ? (
                <span className="fw-semibold" style={{ color: "#15803d" }}>
                  FREE standard delivery unlocked!
                </span>
              ) : (
                <span>Add <strong className="tabular-nums">{formatINRFromPaise(remaining, { whole: true })}</strong> more for FREE delivery.</span>
              )}
            </div>
            <div className="progress mt-2" style={{ height: 6 }}>
              <div className="progress-bar bg-success" style={{ width: `${pct}%` }} />
            </div>
          </div>

          <div className="ss-card overflow-hidden">
            {cart.items.map((item, idx) => {
              const img = resolveAssetUrl(item.imageUrl);
              return (
                <div key={item.id} className={`p-3 p-md-4 d-flex flex-column flex-sm-row align-items-sm-center gap-3 ${idx > 0 ? "border-top" : ""}`}>
                  <Link
                    to={`/products/${item.productSlug}`}
                    className="rounded-3 border bg-light flex-shrink-0 d-flex align-items-center justify-content-center"
                    style={{ width: 92, height: 92 }}
                  >
                    {img ? (
                      <img src={img} alt={item.productName} className="w-100 h-100 object-fit-contain p-1" />
                    ) : (
                      <Package size={28} className="text-secondary" />
                    )}
                  </Link>
                  <div className="flex-grow-1 min-w-0">
                    <Link to={`/products/${item.productSlug}`} className="fw-bold text-dark text-decoration-none">
                      {item.productName}
                    </Link>
                    <div className="small text-secondary">
                      {item.variantTitle ? `Option: ${item.variantTitle} · ` : ""}
                      <span className="font-mono-code">SKU: {item.sku}</span>
                    </div>
                    <div className="small fw-semibold mt-1 tabular-nums">{formatINRFromPaise(item.unitPricePaise)} each</div>
                    {!item.isAvailable && item.availabilityMessage && (
                      <div className="badge ss-badge-danger mt-1">{item.availabilityMessage}</div>
                    )}
                  </div>
                  <div className="d-flex flex-sm-column align-items-center align-items-sm-end justify-content-between gap-2">
                    <div className="input-group input-group-sm" style={{ width: 108 }}>
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        disabled={updating || item.quantity <= 1}
                        onClick={() => updateItemQuantity(item.id, item.quantity - 1)}
                        aria-label="Decrease quantity"
                      >
                        <Minus size={12} />
                      </button>
                      <span className="form-control text-center fw-bold tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        disabled={updating || item.quantity >= Math.min(item.availableStock, 100)}
                        onClick={() => updateItemQuantity(item.id, item.quantity + 1)}
                        aria-label="Increase quantity"
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                    <div className="d-flex align-items-center gap-3">
                      <strong className="tabular-nums">{formatINRFromPaise(item.lineSubtotalPaise)}</strong>
                      <button
                        type="button"
                        className="btn btn-sm btn-link text-danger p-0 text-decoration-none small"
                        disabled={updating}
                        onClick={() => removeItem(item.id)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="col-lg-4">
          <div className="ss-card p-4 sticky-top" style={{ top: 120 }}>
            <h2 className="h5 fw-bold mb-3">Order Summary</h2>

            {cart.coupon ? (
              <div className="alert alert-success py-2 px-3 d-flex align-items-center justify-content-between small mb-3">
                <span className="fw-bold font-mono-code d-flex align-items-center gap-1">
                  <Tag size={14} /> {cart.coupon.code}
                </span>
                <button type="button" className="btn btn-sm p-0 border-0 text-success" onClick={removeCoupon} aria-label="Remove coupon">
                  <X size={16} />
                </button>
              </div>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!couponInput.trim()) return;
                  const ok = await applyCoupon(couponInput);
                  if (ok) setCouponInput("");
                }}
                className="input-group input-group-sm mb-3"
              >
                <input
                  type="text"
                  className="form-control font-mono-code text-uppercase"
                  placeholder="Coupon code"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                />
                <button type="submit" className="btn btn-outline-primary fw-semibold" disabled={updating}>
                  Apply
                </button>
              </form>
            )}
            {cart.couponWarning && <div className="small text-warning-emphasis mb-2">{cart.couponWarning}</div>}

            <div className="mb-3">
              <div className="small fw-bold text-secondary mb-1">Delivery Estimate</div>
              <div className="btn-group w-100 btn-group-sm">
                <button
                  type="button"
                  onClick={() => setShippingMethod("standard")}
                  className={`btn ${shippingMethod === "standard" ? "btn-ss-navy" : "btn-outline-secondary"}`}
                >
                  Standard (4–6d)
                </button>
                <button
                  type="button"
                  onClick={() => setShippingMethod("express")}
                  className={`btn ${shippingMethod === "express" ? "btn-ss-navy" : "btn-outline-secondary"}`}
                >
                  Express (1–2d)
                </button>
              </div>
            </div>

            <dl className="small border-top pt-3 mb-3 tabular-nums">
              <div className="d-flex justify-content-between mb-1">
                <dt className="text-secondary fw-normal">Subtotal</dt>
                <dd className="mb-0 fw-semibold">{formatINRFromPaise(cart.subtotalPaise)}</dd>
              </div>
              {cart.discountPaise > 0 && (
                <div className="d-flex justify-content-between mb-1" style={{ color: "#15803d" }}>
                  <dt className="fw-normal">Discount</dt>
                  <dd className="mb-0 fw-bold">−{formatINRFromPaise(cart.discountPaise)}</dd>
                </div>
              )}
              <div className="d-flex justify-content-between mb-1">
                <dt className="text-secondary fw-normal">Shipping ({shippingMethod})</dt>
                <dd className="mb-0 fw-semibold">{cart.shippingPaise === 0 ? "FREE" : formatINRFromPaise(cart.shippingPaise)}</dd>
              </div>
              <div className="d-flex justify-content-between mb-2">
                <dt className="text-secondary fw-normal">Estimated GST</dt>
                <dd className="mb-0 fw-semibold">{formatINRFromPaise(cart.taxPaise)}</dd>
              </div>
              <div className="d-flex justify-content-between border-top pt-2 fs-6 fw-extrabold">
                <dt>Total</dt>
                <dd className="mb-0">{formatINRFromPaise(cart.totalPaise)}</dd>
              </div>
            </dl>

            <button
              type="button"
              disabled={cart.hasAvailabilityIssues || updating}
              onClick={() => navigate("/checkout")}
              className="btn btn-ss-buy w-100 d-flex align-items-center justify-content-center gap-2 mb-2"
            >
              Proceed to Checkout <ArrowRight size={16} />
            </button>
            <Link to="/products" className="btn btn-outline-secondary btn-sm w-100">
              ← Continue Shopping
            </Link>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        onConfirm={async () => {
          await clearCart();
          setClearOpen(false);
        }}
        title="Clear your entire cart?"
        description="This removes all items and any applied coupon from your shopping bag."
        confirmLabel="Clear Cart"
        loading={updating}
      />
    </div>
  );
}
