import { useEffect, useRef, useState } from "react";
import { Banknote, CreditCard, Edit3, Lock, MapPin, Plus, ShoppingCart, Tag, Truck, X } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { AddressFormModal } from "../../components/store/AddressFormModal";
import { EmptyState, PageLoader } from "../../components/common/UI";
import { useAuth } from "../../context/AuthContext";
import { useCart } from "../../context/CartContext";
import { useToast } from "../../context/ToastContext";
import { checkoutApi, customerApi, paymentsApi } from "../../services/api";
import { getErrorMessage } from "../../services/apiClient";
import { openRazorpayCheckout } from "../../services/razorpay";
import { formatINRFromPaise, generateIdempotencyKey, resolveAssetUrl } from "../../utils/format";

export function CheckoutPage() {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const { cart, loading: cartLoading, shippingMethod, setShippingMethod, refreshCart, applyCoupon, removeCoupon, updating } = useCart();
  const toast = useToast();
  const navigate = useNavigate();

  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [addrModalOpen, setAddrModalOpen] = useState(false);
  const [editingAddr, setEditingAddr] = useState(null);
  const [savingAddr, setSavingAddr] = useState(false);

  const [guestEmail, setGuestEmail] = useState("");
  const [guestAddress, setGuestAddress] = useState({
    recipientName: "",
    phone: "",
    line1: "",
    line2: "",
    city: "",
    state: "",
    postalCode: "",
    country: "IN",
  });

  const [paymentMethods, setPaymentMethods] = useState({ cod: true, razorpayTest: false });
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [couponInput, setCouponInput] = useState("");
  const [notes, setNotes] = useState("");
  const [placing, setPlacing] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const idempRef = useRef(generateIdempotencyKey("chk"));

  useEffect(() => {
    paymentsApi.methods().then((r) => setPaymentMethods(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      setAddresses([]);
      setSelectedAddressId("");
      return;
    }
    customerApi
      .listAddresses()
      .then((res) => {
        setAddresses(res.data);
        const def = res.data.find((a) => a.isDefault) || res.data[0];
        if (def) setSelectedAddressId(def.id);
      })
      .catch(() => {});
  }, [isAuthenticated]);

  if (authLoading || (cartLoading && !cart)) return <PageLoader />;
  if (!cart || !cart.items?.length) {
    return (
      <div className="container py-5">
        <EmptyState
          icon={<ShoppingCart size={32} />}
          title="Your cart is empty"
          description="Add products to your cart before proceeding to checkout."
          action={<Link to="/products" className="btn btn-ss-navy btn-sm">Browse Catalog</Link>}
        />
      </div>
    );
  }

  const handleSaveAddress = async (values) => {
    setSavingAddr(true);
    try {
      if (editingAddr) {
        const res = await customerApi.updateAddress(editingAddr.id, values);
        setAddresses((prev) => prev.map((a) => (a.id === res.data.id ? res.data : a)));
        setSelectedAddressId(res.data.id);
        toast.success("Address updated");
      } else {
        const res = await customerApi.createAddress(values);
        setAddresses((prev) => [res.data, ...prev]);
        setSelectedAddressId(res.data.id);
        toast.success("Address added");
      }
      setAddrModalOpen(false);
      setEditingAddr(null);
    } catch (err) {
      toast.error("Could not save address", getErrorMessage(err));
    } finally {
      setSavingAddr(false);
    }
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setCheckoutError("");
    if (cart.hasAvailabilityIssues) {
      setCheckoutError("Resolve stock availability issues in your cart before placing an order.");
      return;
    }

    let payload;
    if (isAuthenticated) {
      if (!selectedAddressId) {
        setCheckoutError("Please add or select a delivery address.");
        return;
      }
      payload = {
        addressId: selectedAddressId,
        paymentMethod,
        shippingMethod,
        expectedTotalPaise: cart.totalPaise,
        notes: notes.trim() || null,
      };
    } else {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail.trim())) {
        setCheckoutError("Enter a valid email address for order updates.");
        return;
      }
      if (!/^\d{6}$/.test(guestAddress.postalCode.trim())) {
        setCheckoutError("Indian PIN code must be exactly 6 digits.");
        return;
      }
      if (!guestAddress.recipientName.trim() || !guestAddress.phone.trim() || !guestAddress.line1.trim() || !guestAddress.city.trim() || !guestAddress.state.trim()) {
        setCheckoutError("Fill in all required delivery address fields.");
        return;
      }
      payload = {
        guestEmail: guestEmail.trim().toLowerCase(),
        shippingAddress: { ...guestAddress, line2: guestAddress.line2.trim() || null },
        paymentMethod,
        shippingMethod,
        expectedTotalPaise: cart.totalPaise,
        notes: notes.trim() || null,
      };
    }

    setPlacing(true);
    try {
      const res = await checkoutApi.placeOrder(payload, idempRef.current);
      const { order, paymentSession } = res.data;

      if (paymentMethod === "cod" || !paymentSession) {
        idempRef.current = generateIdempotencyKey("chk");
        await refreshCart(shippingMethod);
        toast.success("Order placed successfully");
        navigate(`/orders/${order.id}/confirmation`, { state: { order } });
        return;
      }

      if (!paymentSession.keyId || !paymentSession.providerOrderId) {
        navigate(`/orders/${order.id}/confirmation`, { state: { order, paymentSession } });
        return;
      }

      await openRazorpayCheckout({
        keyId: paymentSession.keyId,
        amountPaise: paymentSession.amountPaise,
        currency: paymentSession.currency,
        orderId: paymentSession.providerOrderId,
        orderNumber: order.orderNumber,
        customerName: order.shippingAddress.recipientName || user?.fullName,
        customerEmail: order.guestEmail || user?.email,
        customerPhone: order.shippingAddress.phone,
        onSuccess: async (rp) => {
          try {
            const verified = await paymentsApi.verify({
              orderId: order.id,
              razorpayOrderId: rp.razorpay_order_id,
              razorpayPaymentId: rp.razorpay_payment_id,
              razorpaySignature: rp.razorpay_signature,
            });
            idempRef.current = generateIdempotencyKey("chk");
            await refreshCart(shippingMethod);
            toast.success("Payment verified!");
            navigate(`/orders/${order.id}/confirmation`, { state: { order: verified.data } });
          } catch (vErr) {
            navigate(`/orders/${order.id}/confirmation`, { state: { order, paymentError: getErrorMessage(vErr) } });
          }
        },
        onFailure: async (reason) => {
          await paymentsApi.fail({ orderId: order.id, razorpayOrderId: paymentSession.providerOrderId, reason }).catch(() => {});
          navigate(`/orders/${order.id}/confirmation`, { state: { order, paymentError: reason } });
        },
        onDismiss: async () => {
          await paymentsApi.fail({ orderId: order.id, razorpayOrderId: paymentSession.providerOrderId, reason: "Payment cancelled by customer" }).catch(() => {});
          navigate(`/orders/${order.id}/confirmation`, { state: { order, paymentError: "Payment window closed before completion." } });
        },
      });
    } catch (err) {
      const msg = getErrorMessage(err);
      setCheckoutError(msg);
      if (msg.toLowerCase().includes("total has changed")) {
        idempRef.current = generateIdempotencyKey("chk");
        await refreshCart(shippingMethod);
      }
      toast.error("Checkout failed", msg);
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="container-xl py-4 ss-fade-in">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 className="h3 fw-extrabold font-display mb-0">Checkout</h1>
          <div className="small text-secondary d-flex align-items-center gap-1">
            <Lock size={13} className="text-success" /> Server-verified totals &amp; atomic stock reservation
          </div>
        </div>
        {!isAuthenticated && (
          <div className="small text-secondary">
            Already have an account? <Link to="/login" state={{ from: "/checkout" }} className="fw-bold">Sign in</Link>
          </div>
        )}
      </div>

      {checkoutError && <div className="alert alert-danger small rounded-3">{checkoutError}</div>}

      <form onSubmit={handlePlaceOrder} className="row g-4">
        <div className="col-lg-7 d-flex flex-column gap-3">
          {/* Address */}
          <section className="ss-card p-4">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h2 className="h6 fw-bold mb-0 d-flex align-items-center gap-2">
                <MapPin size={18} className="text-primary" /> Delivery Address
              </h2>
              {isAuthenticated && (
                <button
                  type="button"
                  className="btn btn-outline-primary btn-sm d-inline-flex align-items-center gap-1"
                  onClick={() => {
                    setEditingAddr(null);
                    setAddrModalOpen(true);
                  }}
                >
                  <Plus size={14} /> Add address
                </button>
              )}
            </div>

            {isAuthenticated ? (
              addresses.length === 0 ? (
                <div className="border border-dashed rounded-3 p-4 text-center bg-light">
                  <p className="small text-secondary mb-2">No saved addresses yet.</p>
                  <button
                    type="button"
                    className="btn btn-ss-navy btn-sm"
                    onClick={() => {
                      setEditingAddr(null);
                      setAddrModalOpen(true);
                    }}
                  >
                    Add Delivery Address
                  </button>
                </div>
              ) : (
                <div className="row g-2">
                  {addresses.map((addr) => {
                    const sel = addr.id === selectedAddressId;
                    return (
                      <div className="col-sm-6" key={addr.id}>
                        <label
                          className={`border rounded-3 p-3 w-100 h-100 d-block ${sel ? "border-primary bg-primary bg-opacity-10" : ""}`}
                          style={{ cursor: "pointer" }}
                        >
                          <div className="d-flex justify-content-between align-items-start gap-1">
                            <div className="form-check mb-1">
                              <input
                                type="radio"
                                name="address"
                                className="form-check-input"
                                checked={sel}
                                onChange={() => setSelectedAddressId(addr.id)}
                              />
                              <span className="small fw-bold text-uppercase">{addr.label}</span>
                            </div>
                            <button
                              type="button"
                              className="btn btn-sm p-0 border-0 text-secondary"
                              aria-label="Edit"
                              onClick={(ev) => {
                                ev.preventDefault();
                                setEditingAddr(addr);
                                setAddrModalOpen(true);
                              }}
                            >
                              <Edit3 size={13} />
                            </button>
                          </div>
                          <div className="small text-secondary ps-4">
                            <div className="fw-semibold text-dark">{addr.recipientName}</div>
                            <div>{addr.line1}{addr.line2 ? `, ${addr.line2}` : ""}</div>
                            <div>{addr.city}, {addr.state} — {addr.postalCode}</div>
                            <div>{addr.phone}</div>
                          </div>
                        </label>
                      </div>
                    );
                  })}
                </div>
              )
            ) : (
              <div className="row g-3">
                <div className="col-12">
                  <label className="form-label small fw-semibold">Email Address *</label>
                  <input type="email" className="form-control" required value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} />
                </div>
                <div className="col-sm-6">
                  <label className="form-label small fw-semibold">Recipient Name *</label>
                  <input className="form-control" required value={guestAddress.recipientName} onChange={(e) => setGuestAddress((p) => ({ ...p, recipientName: e.target.value }))} />
                </div>
                <div className="col-sm-6">
                  <label className="form-label small fw-semibold">Phone *</label>
                  <input className="form-control" required value={guestAddress.phone} onChange={(e) => setGuestAddress((p) => ({ ...p, phone: e.target.value }))} />
                </div>
                <div className="col-12">
                  <label className="form-label small fw-semibold">Address Line 1 *</label>
                  <input className="form-control" required value={guestAddress.line1} onChange={(e) => setGuestAddress((p) => ({ ...p, line1: e.target.value }))} />
                </div>
                <div className="col-12">
                  <label className="form-label small fw-semibold">Address Line 2 (Optional)</label>
                  <input className="form-control" value={guestAddress.line2} onChange={(e) => setGuestAddress((p) => ({ ...p, line2: e.target.value }))} />
                </div>
                <div className="col-sm-4">
                  <label className="form-label small fw-semibold">City *</label>
                  <input className="form-control" required value={guestAddress.city} onChange={(e) => setGuestAddress((p) => ({ ...p, city: e.target.value }))} />
                </div>
                <div className="col-sm-4">
                  <label className="form-label small fw-semibold">State *</label>
                  <input className="form-control" required value={guestAddress.state} onChange={(e) => setGuestAddress((p) => ({ ...p, state: e.target.value }))} />
                </div>
                <div className="col-sm-4">
                  <label className="form-label small fw-semibold">PIN Code *</label>
                  <input maxLength={6} className="form-control" required value={guestAddress.postalCode} onChange={(e) => setGuestAddress((p) => ({ ...p, postalCode: e.target.value.replace(/\D/g, "") }))} />
                </div>
              </div>
            )}
          </section>

          {/* Shipping */}
          <section className="ss-card p-4">
            <h2 className="h6 fw-bold mb-3 d-flex align-items-center gap-2">
              <Truck size={18} className="text-primary" /> Delivery Service
            </h2>
            <select
              aria-label="Delivery service"
              className="form-select mb-3"
              value={shippingMethod}
              onChange={(e) => setShippingMethod(e.target.value)}
            >
              <option value="standard">Standard Delivery (4–6 business days) — Free on ₹999+</option>
              <option value="express">Express Delivery (1–2 business days) — ₹149</option>
            </select>
            <label className="form-label small fw-semibold">Order Notes (Optional)</label>
            <textarea className="form-control" rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </section>

          {/* Payment */}
          <section className="ss-card p-4">
            <h2 className="h6 fw-bold mb-3 d-flex align-items-center gap-2">
              <CreditCard size={18} className="text-primary" /> Payment Method
            </h2>
            <div className="d-flex flex-column gap-2">
              <label className={`border rounded-3 p-3 d-flex gap-3 ${paymentMethod === "cod" ? "border-primary bg-primary bg-opacity-10" : ""}`} style={{ cursor: "pointer" }}>
                <input type="radio" name="paymentMethod" className="form-check-input mt-1" checked={paymentMethod === "cod"} onChange={() => setPaymentMethod("cod")} />
                <div>
                  <div className="small fw-bold d-flex align-items-center gap-1"><Banknote size={15} className="text-success" /> Cash on Delivery (COD)</div>
                  <div className="text-secondary" style={{ fontSize: "0.75rem" }}>Pay when your order is delivered.</div>
                </div>
              </label>

              <label
                className={`border rounded-3 p-3 d-flex gap-3 ${
                  !paymentMethods.razorpayTest ? "bg-light opacity-75" : paymentMethod === "razorpay" ? "border-primary bg-primary bg-opacity-10" : ""
                }`}
                style={{ cursor: paymentMethods.razorpayTest ? "pointer" : "not-allowed" }}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  disabled={!paymentMethods.razorpayTest}
                  className="form-check-input mt-1"
                  checked={paymentMethod === "razorpay"}
                  onChange={() => setPaymentMethod("razorpay")}
                />
                <div>
                  <div className="small fw-bold d-flex flex-wrap align-items-center gap-2">
                    <CreditCard size={15} className="text-primary" /> Online Payment (Razorpay Test Mode)
                    {!paymentMethods.razorpayTest && (
                      <span className="badge ss-badge-warning">Not configured in backend/.env</span>
                    )}
                  </div>
                  <div className="text-secondary" style={{ fontSize: "0.75rem" }}>
                    {paymentMethods.razorpayTest
                      ? "UPI, cards, or netbanking verified via server HMAC signature."
                      : "Configure RAZORPAY_KEY_ID (rzp_test_*) & RAZORPAY_KEY_SECRET to enable."}
                  </div>
                </div>
              </label>
            </div>
          </section>
        </div>

        {/* Summary */}
        <div className="col-lg-5">
          <div className="ss-card p-4 sticky-top" style={{ top: 120 }}>
            <h2 className="h5 fw-bold mb-3">Order Summary</h2>
            <div className="d-flex flex-column gap-2 mb-3 overflow-auto" style={{ maxHeight: 260 }}>
              {cart.items.map((item) => (
                <div key={item.id} className="d-flex align-items-center gap-2">
                  <div className="position-relative border rounded bg-light flex-shrink-0" style={{ width: 52, height: 52 }}>
                    {resolveAssetUrl(item.imageUrl) && (
                      <img src={resolveAssetUrl(item.imageUrl)} alt="" className="w-100 h-100 object-fit-contain p-1" />
                    )}
                    <span className="badge bg-dark rounded-pill position-absolute top-0 start-100 translate-middle" style={{ fontSize: "0.6rem" }}>
                      {item.quantity}
                    </span>
                  </div>
                  <div className="min-w-0 flex-grow-1 small">
                    <div className="fw-semibold text-truncate">{item.productName}</div>
                    {item.variantTitle && <div className="text-secondary" style={{ fontSize: "0.7rem" }}>{item.variantTitle}</div>}
                  </div>
                  <strong className="small tabular-nums">{formatINRFromPaise(item.lineSubtotalPaise)}</strong>
                </div>
              ))}
            </div>

            <div className="border-top pt-3 mb-3">
              {cart.coupon ? (
                <div className="alert alert-success py-2 px-3 d-flex justify-content-between align-items-center small mb-0">
                  <span className="fw-bold font-mono-code"><Tag size={13} className="me-1" />{cart.coupon.code}</span>
                  <button type="button" className="btn btn-sm p-0 border-0 text-success" onClick={removeCoupon}><X size={15} /></button>
                </div>
              ) : (
                <div className="input-group input-group-sm">
                  <input
                    className="form-control font-mono-code text-uppercase"
                    placeholder="Promo code"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  />
                  <button
                    type="button"
                    className="btn btn-outline-primary"
                    disabled={!couponInput.trim() || updating}
                    onClick={async () => {
                      const ok = await applyCoupon(couponInput);
                      if (ok) setCouponInput("");
                    }}
                  >
                    Apply
                  </button>
                </div>
              )}
            </div>

            <dl className="small border-top pt-3 mb-3 tabular-nums">
              <div className="d-flex justify-content-between mb-1"><dt className="text-secondary fw-normal">Subtotal</dt><dd className="mb-0">{formatINRFromPaise(cart.subtotalPaise)}</dd></div>
              {cart.discountPaise > 0 && (
                <div className="d-flex justify-content-between mb-1" style={{ color: "#15803d" }}><dt className="fw-normal">Discount</dt><dd className="mb-0 fw-bold">−{formatINRFromPaise(cart.discountPaise)}</dd></div>
              )}
              <div className="d-flex justify-content-between mb-1"><dt className="text-secondary fw-normal">Shipping ({shippingMethod})</dt><dd className="mb-0">{cart.shippingPaise === 0 ? "FREE" : formatINRFromPaise(cart.shippingPaise)}</dd></div>
              <div className="d-flex justify-content-between mb-2"><dt className="text-secondary fw-normal">GST Tax</dt><dd className="mb-0">{formatINRFromPaise(cart.taxPaise)}</dd></div>
              <div className="d-flex justify-content-between border-top pt-2 fs-5 fw-extrabold"><dt>Total Payable</dt><dd className="mb-0">{formatINRFromPaise(cart.totalPaise)}</dd></div>
            </dl>

            <button type="submit" disabled={cart.hasAvailabilityIssues || placing} className="btn btn-ss-buy btn-lg w-100">
              {placing ? "Placing Order..." : `Place Order · ${formatINRFromPaise(cart.totalPaise)}`}
            </button>
          </div>
        </div>
      </form>

      <AddressFormModal
        open={addrModalOpen}
        onClose={() => {
          setAddrModalOpen(false);
          setEditingAddr(null);
        }}
        initial={editingAddr}
        onSubmit={handleSaveAddress}
        loading={savingAddr}
      />
    </div>
  );
}
