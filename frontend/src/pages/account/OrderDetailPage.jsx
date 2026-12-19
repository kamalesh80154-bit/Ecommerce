import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ExternalLink, FileText, Package, RefreshCw, Truck } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { Modal, PageLoader, StatusBadge } from "../../components/common/UI";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { ordersApi, paymentsApi } from "../../services/api";
import { getErrorMessage } from "../../services/apiClient";
import { openRazorpayCheckout } from "../../services/razorpay";
import { formatDateTime, formatINRFromPaise, generateIdempotencyKey, resolveAssetUrl } from "../../utils/format";

const STEPS = ["confirmed", "processing", "shipped", "delivered"];

export function OrderDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("Changed my mind");
  const [cancelling, setCancelling] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await ordersApi.detail(id);
      setOrder(res.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <PageLoader />;
  if (error || !order) return <div className="alert alert-danger">{error || "Order not found"}</div>;

  const canCancel = ["pending_payment", "confirmed", "processing"].includes(order.status);
  const canRetry =
    order.paymentMethod === "razorpay" &&
    order.status === "pending_payment" &&
    ["pending", "failed"].includes(order.paymentStatus);
  const stepIdx = STEPS.indexOf(order.status);

  return (
    <div className="d-flex flex-column gap-3 ss-fade-in">
      <Link to="/orders" className="small fw-semibold text-decoration-none d-inline-flex align-items-center gap-1">
        <ArrowLeft size={14} /> Back to My Orders
      </Link>

      <div className="ss-card p-4 d-flex flex-wrap justify-content-between align-items-start gap-3">
        <div>
          <div className="h5 font-mono-code fw-extrabold mb-1">{order.orderNumber}</div>
          <div className="small text-secondary mb-2">Placed {formatDateTime(order.createdAt)}</div>
          <div className="d-flex flex-wrap gap-2">
            <StatusBadge status={order.status} />
            <StatusBadge status={order.paymentStatus} />
            <span className="badge ss-badge-neutral text-uppercase">{order.paymentMethod}</span>
          </div>
        </div>
        <div className="d-flex flex-wrap gap-2">
          {canRetry && (
            <button
              type="button"
              className="btn btn-ss-buy btn-sm d-inline-flex align-items-center gap-1"
              disabled={retrying}
              onClick={async () => {
                setRetrying(true);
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
                      toast.success("Payment verified!");
                    },
                    onFailure: (msg) => toast.error("Payment failed", msg),
                    onDismiss: () => toast.warning("Payment cancelled"),
                  });
                } catch (err) {
                  toast.error("Retry failed", getErrorMessage(err));
                } finally {
                  setRetrying(false);
                }
              }}
            >
              <RefreshCw size={13} /> Complete Payment
            </button>
          )}
          <Link to={`/orders/${order.id}/invoice`} className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1">
            <FileText size={13} /> Invoice
          </Link>
          {canCancel && (
            <button type="button" className="btn btn-danger btn-sm" onClick={() => setCancelOpen(true)}>
              Cancel order
            </button>
          )}
        </div>
      </div>

      {/* Shipment Tracking */}
      <section className="ss-card p-4">
        <h2 className="h6 fw-bold mb-3 d-flex align-items-center gap-2">
          <Truck size={16} className="text-primary" /> Shipment Tracking
        </h2>
        {!["cancelled", "refunded"].includes(order.status) && (
          <div className="row g-2 mb-3">
            {STEPS.map((st, idx) => (
              <div className="col-3" key={st}>
                <div className="rounded-pill mb-1" style={{ height: 6, backgroundColor: stepIdx >= idx ? "#15803d" : "#e2e8f0" }} />
                <div className={`text-capitalize small ${stepIdx >= idx ? "fw-bold text-dark" : "text-secondary"}`} style={{ fontSize: "0.7rem" }}>
                  {st}
                </div>
              </div>
            ))}
          </div>
        )}
        {order.shipment ? (
          <div className="bg-light rounded-3 p-3 row g-2 small">
            <div className="col-sm-6">
              <div className="text-secondary">Shipment Status</div>
              <StatusBadge status={order.shipment.status} className="mt-1" />
            </div>
            <div className="col-sm-6">
              <div className="text-secondary">Carrier &amp; Tracking</div>
              <div className="fw-semibold">
                {order.shipment.carrier || "Pending"} {order.shipment.trackingNumber || ""}
              </div>
              {order.shipment.trackingUrl && (
                <a href={order.shipment.trackingUrl} target="_blank" rel="noreferrer" className="small text-decoration-none">
                  External tracking <ExternalLink size={12} />
                </a>
              )}
            </div>
          </div>
        ) : (
          <p className="small text-secondary mb-0">Tracking details will appear once shipped.</p>
        )}
        {order.cancellationReason && (
          <div className="alert alert-danger small mt-3 mb-0">
            <strong>Cancellation Reason:</strong> {order.cancellationReason}
          </div>
        )}
      </section>

      {/* Items */}
      <section className="ss-card p-4">
        <h2 className="h6 fw-bold mb-3">Items</h2>
        <div className="list-group list-group-flush mb-3">
          {order.items?.map((item) => (
            <div key={item.id} className="list-group-item px-0 d-flex align-items-center gap-3">
              <div className="rounded border bg-light flex-shrink-0 d-flex align-items-center justify-content-center" style={{ width: 56, height: 56 }}>
                {resolveAssetUrl(item.imageUrl) ? (
                  <img src={resolveAssetUrl(item.imageUrl)} alt="" className="w-100 h-100 object-fit-contain p-1" />
                ) : (
                  <Package size={20} className="text-secondary" />
                )}
              </div>
              <div className="flex-grow-1 min-w-0 small">
                <div className="fw-bold">{item.productName}</div>
                <div className="text-secondary" style={{ fontSize: "0.72rem" }}>
                  {item.variantTitle ? `${item.variantTitle} · ` : ""}SKU: {item.sku} · Qty {item.quantity}
                </div>
              </div>
              <strong className="small tabular-nums">{formatINRFromPaise(item.lineTotalPaise)}</strong>
            </div>
          ))}
        </div>

        <div className="row g-3 border-top pt-3 small">
          <div className="col-sm-6 text-secondary">
            <strong className="text-dark d-block mb-1">Delivery Address</strong>
            <div>{order.shippingAddress.recipientName}</div>
            <div>{order.shippingAddress.line1}{order.shippingAddress.line2 ? `, ${order.shippingAddress.line2}` : ""}</div>
            <div>{order.shippingAddress.city}, {order.shippingAddress.state} — {order.shippingAddress.postalCode}</div>
            <div>{order.shippingAddress.phone}</div>
          </div>
          <div className="col-sm-6 tabular-nums">
            <div className="d-flex justify-content-between mb-1"><span className="text-secondary">Subtotal</span><span>{formatINRFromPaise(order.subtotalPaise)}</span></div>
            {order.discountPaise > 0 && <div className="d-flex justify-content-between mb-1" style={{ color: "#15803d" }}><span>Discount</span><span>−{formatINRFromPaise(order.discountPaise)}</span></div>}
            <div className="d-flex justify-content-between mb-1"><span className="text-secondary">Shipping</span><span>{order.shippingPaise === 0 ? "FREE" : formatINRFromPaise(order.shippingPaise)}</span></div>
            <div className="d-flex justify-content-between mb-2"><span className="text-secondary">GST</span><span>{formatINRFromPaise(order.taxPaise)}</span></div>
            <div className="d-flex justify-content-between border-top pt-2 fw-extrabold fs-6"><span>Total</span><span>{formatINRFromPaise(order.totalPaise)}</span></div>
          </div>
        </div>
      </section>

      <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title="Cancel Order" size="sm">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setCancelling(true);
            try {
              const res = await ordersApi.cancel(order.id, reason.trim() || "Cancelled by customer");
              setOrder(res.data);
              setCancelOpen(false);
              toast.success("Order cancelled");
            } catch (err) {
              toast.error("Cancel failed", getErrorMessage(err));
            } finally {
              setCancelling(false);
            }
          }}
        >
          <p className="small text-secondary">Cancelling releases reserved inventory immediately.</p>
          <textarea className="form-control mb-3" rows={3} required value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="d-flex justify-content-end gap-2">
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setCancelOpen(false)}>Keep Order</button>
            <button type="submit" className="btn btn-danger btn-sm" disabled={cancelling}>
              {cancelling ? "Cancelling..." : "Confirm Cancel"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
