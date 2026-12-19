import { useCallback, useEffect, useState } from "react";
import { Eye, Search, ShoppingBag, Truck } from "lucide-react";
import { EmptyState, Modal, Pagination, StatusBadge, TableSkeleton } from "../../components/common/UI";
import { useToast } from "../../context/ToastContext";
import { adminApi } from "../../services/api";
import { getErrorMessage } from "../../services/apiClient";
import { formatDate, formatDateTime, formatINRFromPaise, formatStatusLabel } from "../../utils/format";

const ALLOWED_TRANSITIONS = {
  pending_payment: ["cancelled"],
  confirmed: ["processing", "shipped", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
  refunded: [],
};

const SHIPMENT_STATUSES = [
  "pending",
  "packed",
  "shipped",
  "in_transit",
  "out_for_delivery",
  "delivered",
  "returned",
  "cancelled",
];

export function AdminOrdersPage() {
  const toast = useToast();
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [nextStatus, setNextStatus] = useState("");
  const [statusReason, setStatusReason] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [shipForm, setShipForm] = useState({
    carrier: "",
    trackingNumber: "",
    trackingUrl: "",
    status: "pending",
    notes: "",
  });
  const [updatingShip, setUpdatingShip] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.orders({
        page,
        limit: 20,
        search: search.trim() || undefined,
        status: statusFilter || undefined,
      });
      setOrders(res.data || []);
      setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      toast.error("Failed to load orders", getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const hydrateDetail = useCallback((ord) => {
    setDetail(ord);
    const allowed = ALLOWED_TRANSITIONS[ord.status] || [];
    setNextStatus(allowed[0] || "");
    setStatusReason("");
    setShipForm({
      carrier: ord.shipment?.carrier || "",
      trackingNumber: ord.shipment?.trackingNumber || "",
      trackingUrl: ord.shipment?.trackingUrl || "",
      status: ord.shipment?.status || "pending",
      notes: ord.shipment?.notes || "",
    });
  }, []);

  const openOrder = async (orderId) => {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetail(null);
    try {
      const res = await adminApi.orderDetail(orderId);
      hydrateDetail(res.data);
    } catch (err) {
      toast.error("Failed to load order", getErrorMessage(err));
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleStatusUpdate = async (e) => {
    e.preventDefault();
    if (!detail || !nextStatus) return;
    setUpdatingStatus(true);
    try {
      const payload = { status: nextStatus };
      if (statusReason.trim()) payload.reason = statusReason.trim();
      const res = await adminApi.updateOrderStatus(detail.id, payload);
      hydrateDetail(res.data);
      toast.success("Order status updated");
      void load();
    } catch (err) {
      toast.error("Status update failed", getErrorMessage(err));
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleShipmentUpdate = async (e) => {
    e.preventDefault();
    if (!detail) return;
    setUpdatingShip(true);
    try {
      const payload = {
        carrier: shipForm.carrier.trim() || null,
        trackingNumber: shipForm.trackingNumber.trim() || null,
        trackingUrl: shipForm.trackingUrl.trim() || null,
        status: shipForm.status,
        notes: shipForm.notes.trim() || null,
      };
      const res = await adminApi.updateShipment(detail.id, payload);
      hydrateDetail(res.data);
      toast.success("Shipment details saved");
      void load();
    } catch (err) {
      toast.error("Shipment update failed", getErrorMessage(err));
    } finally {
      setUpdatingShip(false);
    }
  };

  const allowedTransitions = detail ? ALLOWED_TRANSITIONS[detail.status] || [] : [];
  const shipEditable = detail && !["pending_payment", "cancelled", "refunded"].includes(detail.status);

  return (
    <div className="d-flex flex-column gap-3 ss-fade-in">
      <div>
        <h1 className="h4 fw-extrabold font-display mb-1">Order Management</h1>
        <p className="small text-secondary mb-0">
          Process orders, transition statuses safely, and update shipment carrier &amp; tracking numbers.
        </p>
      </div>

      <div className="ss-card p-3 d-flex flex-wrap gap-2">
        <div className="input-group input-group-sm" style={{ maxWidth: 300 }}>
          <span className="input-group-text bg-white">
            <Search size={14} className="text-secondary" />
          </span>
          <input
            type="search"
            className="form-control"
            placeholder="Search order #, customer, email..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <select
          className="form-select form-select-sm"
          style={{ width: 180 }}
          aria-label="Filter by order status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Statuses</option>
          <option value="pending_payment">Pending Payment</option>
          <option value="confirmed">Confirmed</option>
          <option value="processing">Processing</option>
          <option value="shipped">Shipped</option>
          <option value="delivered">Delivered</option>
          <option value="cancelled">Cancelled</option>
          <option value="refunded">Refunded</option>
        </select>
      </div>

      {loading ? (
        <TableSkeleton rows={6} />
      ) : orders.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag size={28} />}
          title="No orders found"
          description="Try clearing the search or status filter."
        />
      ) : (
        <div className="ss-card overflow-hidden">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0 small">
              <thead className="table-light">
                <tr>
                  <th>Order #</th>
                  <th>Customer</th>
                  <th>Status</th>
                  <th>Payment</th>
                  <th>Shipment</th>
                  <th className="text-end">Total</th>
                  <th>Date</th>
                  <th className="text-end">Action</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((ord) => (
                  <tr key={ord.id}>
                    <td className="font-mono-code fw-semibold">{ord.orderNumber}</td>
                    <td>
                      <div className="fw-semibold">{ord.customerName}</div>
                      <div className="text-secondary" style={{ fontSize: "0.7rem" }}>
                        {ord.customerEmail || "—"}
                      </div>
                    </td>
                    <td><StatusBadge status={ord.status} /></td>
                    <td>
                      <StatusBadge status={ord.paymentStatus} />
                      <div className="text-secondary text-uppercase" style={{ fontSize: "0.62rem" }}>
                        {ord.paymentMethod}
                      </div>
                    </td>
                    <td>
                      {ord.shipmentStatus ? <StatusBadge status={ord.shipmentStatus} /> : <span className="text-secondary">—</span>}
                    </td>
                    <td className="text-end fw-bold tabular-nums">{formatINRFromPaise(ord.totalPaise)}</td>
                    <td className="text-secondary">{formatDate(ord.createdAt)}</td>
                    <td className="text-end">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1"
                        onClick={() => void openOrder(ord.id)}
                      >
                        <Eye size={13} /> Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Pagination page={pagination.page} totalPages={pagination.totalPages} total={pagination.total} onPageChange={setPage} />

      <Modal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title={detail ? `Order ${detail.orderNumber}` : "Loading Order"}
        subtitle={detail ? `Placed ${formatDateTime(detail.createdAt)}` : undefined}
        size="lg"
      >
        {detailLoading || !detail ? (
          <TableSkeleton rows={5} />
        ) : (
          <div className="d-flex flex-column gap-4">
            <div className="d-flex flex-wrap gap-2">
              <StatusBadge status={detail.status} />
              <StatusBadge status={detail.paymentStatus} />
              <span className="badge ss-badge-neutral text-uppercase">{detail.paymentMethod}</span>
            </div>

            {/* Order Items */}
            <div className="table-responsive">
              <table className="table table-sm align-middle small mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Item</th>
                    <th>SKU</th>
                    <th className="text-end">Qty</th>
                    <th className="text-end">Line Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(detail.items || []).map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div className="fw-semibold">{item.productName}</div>
                        {item.variantTitle && <div className="text-secondary">{item.variantTitle}</div>}
                      </td>
                      <td className="font-mono-code">{item.sku}</td>
                      <td className="text-end tabular-nums">{item.quantity}</td>
                      <td className="text-end fw-semibold tabular-nums">{formatINRFromPaise(item.lineTotalPaise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="row g-3 small bg-light rounded-3 p-3">
              <div className="col-sm-6">
                <div className="fw-bold mb-1">Delivery Address</div>
                <div>{detail.shippingAddress?.recipientName}</div>
                <div>
                  {detail.shippingAddress?.line1}
                  {detail.shippingAddress?.line2 ? `, ${detail.shippingAddress.line2}` : ""}
                </div>
                <div>
                  {detail.shippingAddress?.city}, {detail.shippingAddress?.state} — {detail.shippingAddress?.postalCode}
                </div>
                <div>{detail.shippingAddress?.phone}</div>
              </div>
              <div className="col-sm-6 tabular-nums">
                <div className="d-flex justify-content-between mb-1"><span>Subtotal</span><span>{formatINRFromPaise(detail.subtotalPaise)}</span></div>
                {detail.discountPaise > 0 && (
                  <div className="d-flex justify-content-between mb-1 text-success"><span>Discount</span><span>−{formatINRFromPaise(detail.discountPaise)}</span></div>
                )}
                <div className="d-flex justify-content-between mb-1"><span>Shipping</span><span>{formatINRFromPaise(detail.shippingPaise)}</span></div>
                <div className="d-flex justify-content-between mb-1"><span>Tax (GST)</span><span>{formatINRFromPaise(detail.taxPaise)}</span></div>
                <div className="d-flex justify-content-between border-top pt-1 fw-bold"><span>Total</span><span>{formatINRFromPaise(detail.totalPaise)}</span></div>
              </div>
            </div>

            {/* Allowed Status Transitions */}
            <div className="border-top pt-3">
              <h3 className="h6 fw-bold mb-2">Update Order Status</h3>
              {allowedTransitions.length === 0 ? (
                <p className="small text-secondary mb-0">
                  No further status transitions allowed from <strong>{formatStatusLabel(detail.status)}</strong>.
                </p>
              ) : (
                <form onSubmit={handleStatusUpdate} className="row g-2 align-items-end">
                  <div className="col-sm-4">
                    <label className="form-label small mb-1">Next Status</label>
                    <select className="form-select form-select-sm" value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
                      {allowedTransitions.map((st) => (
                        <option key={st} value={st}>
                          {formatStatusLabel(st)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-sm-5">
                    <label className="form-label small mb-1">Reason / Note (optional)</label>
                    <input className="form-control form-control-sm" value={statusReason} onChange={(e) => setStatusReason(e.target.value)} />
                  </div>
                  <div className="col-sm-3">
                    <button type="submit" className="btn btn-ss-navy btn-sm w-100" disabled={updatingStatus}>
                      {updatingStatus ? "Updating..." : "Update Status"}
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Shipment Editor */}
            <div className="border-top pt-3">
              <h3 className="h6 fw-bold mb-2 d-flex align-items-center gap-2">
                <Truck size={15} className="text-primary" /> Shipment &amp; Tracking
              </h3>
              {!shipEditable ? (
                <p className="small text-secondary mb-0">
                  Shipment details cannot be edited while the order is <strong>{formatStatusLabel(detail.status)}</strong>.
                </p>
              ) : (
                <form onSubmit={handleShipmentUpdate} className="row g-2">
                  <div className="col-sm-4">
                    <label className="form-label small mb-1">Carrier</label>
                    <input className="form-control form-control-sm" placeholder="Delhivery / BlueDart" value={shipForm.carrier} onChange={(e) => setShipForm({ ...shipForm, carrier: e.target.value })} />
                  </div>
                  <div className="col-sm-4">
                    <label className="form-label small mb-1">Tracking Number</label>
                    <input className="form-control form-control-sm font-mono-code" value={shipForm.trackingNumber} onChange={(e) => setShipForm({ ...shipForm, trackingNumber: e.target.value })} />
                  </div>
                  <div className="col-sm-4">
                    <label className="form-label small mb-1">Shipment Status</label>
                    <select className="form-select form-select-sm" value={shipForm.status} onChange={(e) => setShipForm({ ...shipForm, status: e.target.value })}>
                      {SHIPMENT_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {formatStatusLabel(s)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-sm-6">
                    <label className="form-label small mb-1">Tracking URL (optional)</label>
                    <input type="url" className="form-control form-control-sm" placeholder="https://..." value={shipForm.trackingUrl} onChange={(e) => setShipForm({ ...shipForm, trackingUrl: e.target.value })} />
                  </div>
                  <div className="col-sm-6">
                    <label className="form-label small mb-1">Notes</label>
                    <input className="form-control form-control-sm" value={shipForm.notes} onChange={(e) => setShipForm({ ...shipForm, notes: e.target.value })} />
                  </div>
                  <div className="col-12 d-flex justify-content-end mt-2">
                    <button type="submit" className="btn btn-outline-primary btn-sm" disabled={updatingShip}>
                      {updatingShip ? "Saving..." : "Save Shipment"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
