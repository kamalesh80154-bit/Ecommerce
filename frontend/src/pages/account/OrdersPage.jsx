import { useEffect, useState } from "react";
import { Package } from "lucide-react";
import { Link } from "react-router-dom";
import { EmptyState, PageLoader, Pagination, StatusBadge } from "../../components/common/UI";
import { ordersApi } from "../../services/api";
import { formatDate, formatINRFromPaise } from "../../utils/format";

export function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    ordersApi
      .list({ page, limit: 10, status: status || undefined })
      .then((res) => {
        if (!active) return;
        setOrders(res.data);
        setPagination(res.pagination || null);
      })
      .catch((err) => active && setError(err?.message || "Failed to load orders"))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [page, status]);

  return (
    <div className="d-flex flex-column gap-3 ss-fade-in">
      <div className="d-flex flex-wrap justify-content-between align-items-end gap-2">
        <div>
          <h1 className="h4 fw-extrabold font-display mb-0">My Orders</h1>
          <div className="small text-secondary">Track deliveries, invoices, and order status.</div>
        </div>
        <select
          className="form-select form-select-sm"
          style={{ width: 185 }}
          aria-label="Filter order status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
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

      {error && <div className="alert alert-danger small">{error}</div>}
      {loading ? (
        <PageLoader />
      ) : orders.length === 0 ? (
        <EmptyState
          icon={<Package size={30} />}
          title="No orders yet"
          description="Your completed orders and shipment tracking will show up here."
          action={<Link to="/products" className="btn btn-ss-amber btn-sm">Start Shopping</Link>}
        />
      ) : (
        <div className="d-flex flex-column gap-2">
          {orders.map((o) => (
            <div key={o.id} className="ss-card p-3 d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-3">
              <div>
                <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                  <span className="font-mono-code small fw-bold">{o.orderNumber}</span>
                  <StatusBadge status={o.status} />
                  <StatusBadge status={o.paymentStatus} />
                </div>
                <div className="text-secondary" style={{ fontSize: "0.75rem" }}>
                  Placed {formatDate(o.createdAt)} · {o.itemCount ?? 0} item(s) · <span className="text-uppercase">{o.paymentMethod}</span>
                </div>
              </div>
              <div className="d-flex flex-sm-column align-items-center align-items-sm-end justify-content-between gap-1">
                <strong className="fs-6 tabular-nums">{formatINRFromPaise(o.totalPaise)}</strong>
                <Link to={`/orders/${o.id}`} className="small fw-bold text-decoration-none">
                  Details &amp; tracking →
                </Link>
              </div>
            </div>
          ))}
          {pagination && (
            <div className="ss-card p-3 mt-1">
              <Pagination page={pagination.page} totalPages={pagination.totalPages} total={pagination.total} onPageChange={setPage} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
