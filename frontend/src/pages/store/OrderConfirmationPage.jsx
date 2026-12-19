import { useEffect, useState } from "react";
import { AlertCircle, ArrowRight, CheckCircle2, Clock, FileText, RefreshCw } from "lucide-react";
import { Link, useLocation, useParams } from "react-router-dom";
import { PageLoader, StatusBadge } from "../../components/common/UI";
import { useAuth } from "../../context/AuthContext";
import { useCart } from "../../context/CartContext";
import { useToast } from "../../context/ToastContext";
import { ordersApi, paymentsApi } from "../../services/api";
import { getErrorMessage } from "../../services/apiClient";
import { openRazorpayCheckout } from "../../services/razorpay";
import { formatINRFromPaise, generateIdempotencyKey } from "../../utils/format";

export function OrderConfirmationPage() {
  const { id } = useParams();
  const location = useLocation();
  const { isAuthenticated, user } = useAuth();
  const { refreshCart } = useCart();
  const toast = useToast();

  const [order, setOrder] = useState(location.state?.order || null);
  const [paymentError, setPaymentError] = useState(location.state?.paymentError || "");
  const [loading, setLoading] = useState(!location.state?.order && Boolean(id) && isAuthenticated);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    if (order || !id || !isAuthenticated) return;
    setLoading(true);
    ordersApi.detail(id).then((r) => setOrder(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, [order, id, isAuthenticated]);

  if (loading) return <PageLoader />;
  if (!order) {
    return (
      <div className="container py-5 text-center">
        <div className="ss-card p-5 mx-auto" style={{ maxWidth: 480 }}>
          <h1 className="h4 fw-bold">Order confirmation unavailable</h1>
          <p className="small text-secondary mb-4">Sign in to view your orders or return to the store.</p>
          <div className="d-flex justify-content-center gap-2">
            <Link to="/orders" className="btn btn-ss-navy btn-sm">My Orders</Link>
            <Link to="/" className="btn btn-outline-secondary btn-sm">Home</Link>
          </div>
        </div>
      </div>
    );
  }

  const isPending =
    order.paymentMethod === "razorpay" &&
    order.status === "pending_payment" &&
    ["pending", "failed"].includes(order.paymentStatus);

  const handleRetry = async () => {
    setRetrying(true);
    setPaymentError("");
    try {
      const sRes = await paymentsApi.createOrder({ orderId: order.id, idempotencyKey: generateIdempotencyKey("retry") });
      const s = sRes.data;
      if (!s.keyId || !s.providerOrderId) throw new Error("Payment gateway is not configured.");
      await openRazorpayCheckout({
        keyId: s.keyId,
        amountPaise: s.amountPaise,
        currency: s.currency,
        orderId: s.providerOrderId,
        orderNumber: order.orderNumber,
        customerName: order.shippingAddress.recipientName || user?.fullName,
        customerEmail: order.guestEmail || user?.email,
        customerPhone: order.shippingAddress.phone,
        onSuccess: async (rp) => {
          const verified = await paymentsApi.verify({
            orderId: order.id,
            razorpayOrderId: rp.razorpay_order_id,
            razorpayPaymentId: rp.razorpay_payment_id,
            razorpaySignature: rp.razorpay_signature,
          });
          setOrder(verified.data);
          await refreshCart();
          toast.success("Payment verified!");
        },
        onFailure: async (reason) => {
          setPaymentError(reason);
          await paymentsApi.fail({ orderId: order.id, razorpayOrderId: s.providerOrderId, reason }).catch(() => {});
        },
        onDismiss: () => setPaymentError("Payment cancelled before completion."),
      });
    } catch (err) {
      setPaymentError(getErrorMessage(err));
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div className="container py-5 ss-fade-in">
      <div className="ss-card p-4 p-md-5 mx-auto" style={{ maxWidth: 680 }}>
        <div className="text-center mb-4">
          {isPending ? (
            order.paymentStatus === "failed" ? (
              <AlertCircle size={48} className="text-danger mb-2" />
            ) : (
              <Clock size={48} className="text-warning mb-2" />
            )
          ) : (
            <CheckCircle2 size={48} className="text-success mb-2" />
          )}
          <h1 className="h3 fw-extrabold font-display mb-1">
            {isPending ? (order.paymentStatus === "failed" ? "Payment Incomplete" : "Awaiting Payment") : "Order Confirmed!"}
          </h1>
          <div className="font-mono-code fw-bold text-primary mb-2">{order.orderNumber}</div>
          <div className="d-flex justify-content-center gap-2">
            <StatusBadge status={order.status} />
            <StatusBadge status={order.paymentStatus} />
          </div>
        </div>

        {paymentError && <div className="alert alert-danger small">{paymentError}</div>}

        {isPending && (
          <div className="alert alert-warning d-flex flex-wrap justify-content-between align-items-center gap-2 small">
            <span>Complete your payment before the 15-minute stock reservation expires.</span>
            <button type="button" className="btn btn-ss-buy btn-sm d-inline-flex align-items-center gap-1" disabled={retrying} onClick={handleRetry}>
              <RefreshCw size={13} /> Retry Payment
            </button>
          </div>
        )}

        <div className="border-top pt-3">
          <h2 className="small fw-bold text-uppercase text-secondary mb-2">Order Items</h2>
          <ul className="list-group list-group-flush mb-3">
            {order.items?.map((item) => (
              <li key={item.id} className="list-group-item px-0 d-flex justify-content-between small">
                <div>
                  <strong>{item.productName}</strong>
                  <div className="text-secondary" style={{ fontSize: "0.72rem" }}>
                    {item.variantTitle ? `${item.variantTitle} · ` : ""}Qty {item.quantity}
                  </div>
                </div>
                <strong className="tabular-nums">{formatINRFromPaise(item.lineTotalPaise)}</strong>
              </li>
            ))}
          </ul>
          <div className="d-flex justify-content-between fw-extrabold fs-6 border-top pt-2 tabular-nums">
            <span>Total</span>
            <span>{formatINRFromPaise(order.totalPaise)}</span>
          </div>
        </div>

        <div className="bg-light rounded-3 p-3 mt-4 small text-secondary">
          <strong className="text-dark">Shipping To:</strong> {order.shippingAddress.recipientName} ({order.shippingAddress.phone}) —{" "}
          {order.shippingAddress.line1}, {order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.postalCode}
        </div>

        {!isAuthenticated && (
          <div className="alert alert-info small mt-3 mb-0">
            Save your order number <strong className="font-mono-code">{order.orderNumber}</strong> for reference.
          </div>
        )}

        <div className="d-flex flex-wrap justify-content-center gap-2 mt-4">
          {isAuthenticated && (
            <>
              <Link to={`/orders/${order.id}/invoice`} className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1">
                <FileText size={14} /> View Invoice
              </Link>
              <Link to={`/orders/${order.id}`} className="btn btn-ss-navy btn-sm d-inline-flex align-items-center gap-1">
                Track Order <ArrowRight size={14} />
              </Link>
            </>
          )}
          <Link to="/products" className="btn btn-ss-amber btn-sm">Continue Shopping</Link>
        </div>
      </div>
    </div>
  );
}
