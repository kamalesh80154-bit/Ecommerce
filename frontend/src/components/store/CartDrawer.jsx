import { useEffect } from "react";
import { ArrowRight, Minus, Package, Plus, ShoppingCart, Trash2, Truck, X } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../../context/CartContext";
import { formatINRFromPaise, resolveAssetUrl } from "../../utils/format";

export function CartDrawer() {
  const { cart, drawerOpen, setDrawerOpen, updateItemQuantity, removeItem, updating } = useCart();
  const navigate = useNavigate();

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [drawerOpen, setDrawerOpen]);

  if (!drawerOpen) return null;

  const freeThreshold = cart?.shippingQuote?.freeShippingThresholdPaise ?? 99900;
  const effSubtotal = Math.max(0, (cart?.subtotalPaise ?? 0) - (cart?.discountPaise ?? 0));
  const remaining = Math.max(0, freeThreshold - effSubtotal);
  const pct = Math.min(100, freeThreshold > 0 ? (effSubtotal / freeThreshold) * 100 : 100);

  return (
    <div
      className="ss-drawer-backdrop justify-content-end"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setDrawerOpen(false);
      }}
    >
      <aside className="ss-drawer-panel">
        <div className="bg-ss-navy text-white px-4 py-3 d-flex align-items-center justify-content-between">
          <div className="d-flex align-items-center gap-2">
            <ShoppingCart size={20} style={{ color: "#fbbf24" }} />
            <h2 className="h6 fw-bold mb-0">
              Shopping Cart <span className="text-white-50 fw-normal tabular-nums">({cart?.itemCount ?? 0})</span>
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close cart"
            onClick={() => setDrawerOpen(false)}
            className="btn btn-sm p-1 text-white border-0"
          >
            <X size={20} />
          </button>
        </div>

        {cart && cart.items?.length > 0 && (
          <div className="bg-white border-bottom px-4 py-2.5 py-2">
            <div className="small d-flex align-items-center gap-2">
              <Truck size={15} style={{ color: "#15803d" }} />
              {remaining === 0 ? (
                <span className="fw-semibold" style={{ color: "#15803d" }}>
                  FREE standard delivery unlocked!
                </span>
              ) : (
                <span>
                  Add <strong className="tabular-nums">{formatINRFromPaise(remaining, { whole: true })}</strong> more for FREE delivery.
                </span>
              )}
            </div>
            <div className="progress mt-2" style={{ height: 5 }}>
              <div className="progress-bar bg-success" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}

        <div className="flex-grow-1 overflow-auto p-3">
          {!cart || cart.items?.length === 0 ? (
            <div className="bg-white rounded-4 border p-5 text-center my-4">
              <ShoppingCart size={40} className="text-primary mb-3" />
              <h3 className="h6 fw-bold">Your cart is empty</h3>
              <p className="small text-secondary mb-3">Explore today's featured products and deals.</p>
              <button
                type="button"
                className="btn btn-ss-amber btn-sm"
                onClick={() => {
                  setDrawerOpen(false);
                  navigate("/products");
                }}
              >
                Continue Shopping
              </button>
            </div>
          ) : (
            <div className="d-flex flex-column gap-2">
              {cart.items.map((item) => {
                const img = resolveAssetUrl(item.imageUrl);
                return (
                  <div key={item.id} className="bg-white rounded-3 border p-2 d-flex gap-3">
                    <Link
                      to={`/products/${item.productSlug}`}
                      onClick={() => setDrawerOpen(false)}
                      className="rounded border bg-light flex-shrink-0 d-flex align-items-center justify-content-center"
                      style={{ width: 72, height: 72 }}
                    >
                      {img ? (
                        <img src={img} alt={item.productName} className="w-100 h-100 object-fit-contain p-1" />
                      ) : (
                        <Package size={24} className="text-secondary" />
                      )}
                    </Link>
                    <div className="flex-grow-1 min-w-0 d-flex flex-column">
                      <div className="d-flex align-items-start justify-content-between gap-2">
                        <Link
                          to={`/products/${item.productSlug}`}
                          onClick={() => setDrawerOpen(false)}
                          className="small fw-semibold text-dark text-decoration-none ss-line-clamp-2"
                        >
                          {item.productName}
                        </Link>
                        <button
                          type="button"
                          disabled={updating}
                          aria-label={`Remove ${item.productName}`}
                          onClick={() => removeItem(item.id)}
                          className="btn btn-sm p-1 border-0 text-danger"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                      {item.variantTitle && <div className="text-secondary" style={{ fontSize: "0.7rem" }}>{item.variantTitle}</div>}
                      {!item.isAvailable && item.availabilityMessage && (
                        <div className="text-danger fw-semibold" style={{ fontSize: "0.7rem" }}>{item.availabilityMessage}</div>
                      )}
                      <div className="d-flex align-items-center justify-content-between mt-auto pt-2">
                        <div className="input-group input-group-sm" style={{ width: 92 }}>
                          <button
                            type="button"
                            className="btn btn-outline-secondary py-0 px-2"
                            disabled={updating || item.quantity <= 1}
                            onClick={() => updateItemQuantity(item.id, item.quantity - 1)}
                          >
                            <Minus size={11} />
                          </button>
                          <span className="form-control text-center py-0 fw-bold tabular-nums">{item.quantity}</span>
                          <button
                            type="button"
                            className="btn btn-outline-secondary py-0 px-2"
                            disabled={updating || item.quantity >= item.availableStock}
                            onClick={() => updateItemQuantity(item.id, item.quantity + 1)}
                          >
                            <Plus size={11} />
                          </button>
                        </div>
                        <strong className="small tabular-nums">
                          {formatINRFromPaise(item.lineSubtotalPaise, { whole: true })}
                        </strong>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {cart && cart.items?.length > 0 && (
          <div className="bg-white border-top p-3">
            <div className="small d-flex justify-content-between text-secondary mb-1">
              <span>Subtotal</span>
              <span className="fw-semibold text-dark tabular-nums">{formatINRFromPaise(cart.subtotalPaise)}</span>
            </div>
            {cart.discountPaise > 0 && (
              <div className="small d-flex justify-content-between mb-1" style={{ color: "#15803d" }}>
                <span>Discount ({cart.coupon?.code})</span>
                <span className="fw-bold tabular-nums">−{formatINRFromPaise(cart.discountPaise)}</span>
              </div>
            )}
            <div className="small d-flex justify-content-between text-secondary mb-2">
              <span>GST Tax</span>
              <span className="tabular-nums">{formatINRFromPaise(cart.taxPaise)}</span>
            </div>
            <div className="d-flex justify-content-between border-top pt-2 mb-3 fw-bold fs-6">
              <span>Estimated Total</span>
              <span className="tabular-nums">{formatINRFromPaise(cart.totalPaise)}</span>
            </div>
            <div className="d-grid gap-2">
              <button
                type="button"
                disabled={cart.hasAvailabilityIssues}
                className="btn btn-ss-buy d-inline-flex align-items-center justify-content-center gap-2"
                onClick={() => {
                  setDrawerOpen(false);
                  navigate("/checkout");
                }}
              >
                Proceed to Checkout <ArrowRight size={15} />
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={() => {
                  setDrawerOpen(false);
                  navigate("/cart");
                }}
              >
                View Full Cart
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
