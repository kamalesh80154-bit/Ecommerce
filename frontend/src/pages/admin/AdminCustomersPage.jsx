import { useCallback, useEffect, useState } from "react";
import { Eye, Search, UserCheck, Users, UserX } from "lucide-react";
import { EmptyState, Modal, Pagination, StatusBadge, TableSkeleton } from "../../components/common/UI";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { adminApi } from "../../services/api";
import { getErrorMessage } from "../../services/apiClient";
import { formatDate, formatDateTime, formatINRFromPaise } from "../../utils/format";

export function AdminCustomersPage() {
  const { user: currentAdmin } = useAuth();
  const toast = useToast();

  const [customers, setCustomers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [togglingId, setTogglingId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.customers({
        page,
        limit: 20,
        search: search.trim() || undefined,
      });
      setCustomers(res.data || []);
      setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      toast.error("Failed to load customers", getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCustomer = async (id) => {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetail(null);
    try {
      const res = await adminApi.customerDetail(id);
      setDetail(res.data);
    } catch (err) {
      toast.error("Failed to load customer", getErrorMessage(err));
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  // Single-vendor rule: only account activation/deactivation is exposed (no role-promotion dropdown)
  const handleToggleActive = async (cust) => {
    if (cust.id === currentAdmin?.id) {
      toast.warning("You cannot deactivate your own admin account.");
      return;
    }
    setTogglingId(cust.id);
    try {
      await adminApi.setCustomerActive(cust.id, !cust.isActive);
      toast.success(cust.isActive ? "Customer deactivated" : "Customer activated", cust.fullName);
      if (detail?.id === cust.id) {
        setDetail((prev) => (prev ? { ...prev, isActive: !cust.isActive } : prev));
      }
      void load();
    } catch (err) {
      toast.error("Update failed", getErrorMessage(err));
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="d-flex flex-column gap-3 ss-fade-in">
      <div>
        <h1 className="h4 fw-extrabold font-display mb-1">Customer Management</h1>
        <p className="small text-secondary mb-0">
          Inspect registered customer accounts, saved addresses, and order history. Single-admin policy: role promotion is disabled.
        </p>
      </div>

      <div className="ss-card p-3">
        <div className="input-group input-group-sm" style={{ maxWidth: 320 }}>
          <span className="input-group-text bg-white">
            <Search size={14} className="text-secondary" />
          </span>
          <input
            type="search"
            className="form-control"
            placeholder="Search name, email, or phone..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={6} />
      ) : customers.length === 0 ? (
        <EmptyState
          icon={<Users size={28} />}
          title="No customers found"
          description="Registered customers will appear here."
        />
      ) : (
        <div className="ss-card overflow-hidden">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0 small">
              <thead className="table-light">
                <tr>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th>Account</th>
                  <th className="text-end">Orders</th>
                  <th className="text-end">Lifetime Spend</th>
                  <th>Status</th>
                  <th>Joined</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => {
                  const isSelf = c.id === currentAdmin?.id;
                  return (
                    <tr key={c.id}>
                      <td>
                        <div className="fw-semibold">{c.fullName}</div>
                        <div className="text-secondary" style={{ fontSize: "0.72rem" }}>
                          {c.email}
                        </div>
                      </td>
                      <td className="text-secondary">{c.phone || "—"}</td>
                      <td>
                        <span className={`badge ${c.role === "admin" ? "ss-badge-info" : "ss-badge-neutral"} text-capitalize`}>
                          {c.role}
                        </span>
                      </td>
                      <td className="text-end tabular-nums fw-semibold">{c.orderCount ?? 0}</td>
                      <td className="text-end tabular-nums fw-bold">{formatINRFromPaise(c.lifetimeSpendPaise, { whole: true })}</td>
                      <td><StatusBadge status={c.isActive ? "active" : "cancelled"} /></td>
                      <td className="text-secondary">{formatDate(c.createdAt)}</td>
                      <td className="text-end">
                        <div className="d-inline-flex gap-1">
                          <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => void openCustomer(c.id)}>
                            <Eye size={13} /> Details
                          </button>
                          {!isSelf && (
                            <button
                              type="button"
                              className={`btn btn-sm ${c.isActive ? "btn-outline-danger" : "btn-outline-success"}`}
                              disabled={togglingId === c.id}
                              onClick={() => void handleToggleActive(c)}
                              title={c.isActive ? "Deactivate customer" : "Activate customer"}
                            >
                              {c.isActive ? <UserX size={13} /> : <UserCheck size={13} />}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Pagination page={pagination.page} totalPages={pagination.totalPages} total={pagination.total} onPageChange={setPage} />

      <Modal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title={detail?.fullName || "Customer Details"}
        subtitle={detail?.email}
        size="lg"
      >
        {detailLoading || !detail ? (
          <TableSkeleton rows={4} />
        ) : (
          <div className="d-flex flex-column gap-4">
            <div className="bg-light rounded-3 p-3 d-flex flex-wrap align-items-center justify-content-between gap-2 small">
              <div className="d-flex flex-wrap align-items-center gap-2">
                <StatusBadge status={detail.isActive ? "active" : "cancelled"} />
                <span className="badge ss-badge-neutral text-capitalize">{detail.role}</span>
                <span className="text-secondary">Phone: {detail.phone || "—"}</span>
                <span className="text-secondary">Last login: {formatDateTime(detail.lastLoginAt)}</span>
              </div>
              {detail.id !== currentAdmin?.id && (
                <button
                  type="button"
                  className={`btn btn-sm ${detail.isActive ? "btn-danger" : "btn-success"}`}
                  disabled={togglingId === detail.id}
                  onClick={() => void handleToggleActive(detail)}
                >
                  {detail.isActive ? "Deactivate Account" : "Activate Account"}
                </button>
              )}
            </div>

            {/* Raw snake_case address rows from backend */}
            <div>
              <h3 className="h6 fw-bold mb-2">Saved Addresses ({detail.addresses?.length || 0})</h3>
              {!detail.addresses || detail.addresses.length === 0 ? (
                <p className="small text-secondary mb-0">No saved addresses.</p>
              ) : (
                <div className="row g-2">
                  {detail.addresses.map((a) => (
                    <div className="col-sm-6" key={a.id}>
                      <div className="border rounded-3 p-3 small h-100">
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <strong>{a.recipient_name || a.recipientName}</strong>
                          {(a.is_default || a.isDefault) && (
                            <span className="badge ss-badge-info" style={{ fontSize: "0.62rem" }}>Default</span>
                          )}
                        </div>
                        <div className="text-secondary">
                          {a.line1}
                          {a.line2 ? `, ${a.line2}` : ""}
                        </div>
                        <div className="text-secondary">
                          {a.city}, {a.state} — {a.postal_code || a.postalCode}
                        </div>
                        <div className="text-secondary">{a.phone}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Orders */}
            <div>
              <h3 className="h6 fw-bold mb-2">Order History ({detail.recentOrders?.length || 0})</h3>
              {!detail.recentOrders || detail.recentOrders.length === 0 ? (
                <p className="small text-secondary mb-0">No orders placed by this customer yet.</p>
              ) : (
                <div className="table-responsive">
                  <table className="table table-sm align-middle small mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Order #</th>
                        <th>Status</th>
                        <th>Payment</th>
                        <th className="text-end">Total</th>
                        <th>Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.recentOrders.map((o) => (
                        <tr key={o.id}>
                          <td className="font-mono-code fw-semibold">{o.orderNumber}</td>
                          <td><StatusBadge status={o.status} /></td>
                          <td><StatusBadge status={o.paymentStatus} /></td>
                          <td className="text-end fw-bold tabular-nums">{formatINRFromPaise(o.totalPaise)}</td>
                          <td className="text-secondary">{formatDate(o.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
