import { useCallback, useEffect, useState } from "react";
import { CreditCard, RotateCcw } from "lucide-react";
import { EmptyState, Modal, Pagination, StatusBadge, TableSkeleton } from "../../components/common/UI";
import { useToast } from "../../context/ToastContext";
import { adminApi } from "../../services/api";
import { getErrorMessage } from "../../services/apiClient";
import { formatDateTime, formatINRFromPaise } from "../../utils/format";

export function AdminPaymentsPage() {
  const toast = useToast();
  const [tab, setTab] = useState("payments");

  const [payments, setPayments] = useState([]);
  const [payPagination, setPayPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [payStatus, setPayStatus] = useState("");
  const [payPage, setPayPage] = useState(1);

  const [refunds, setRefunds] = useState([]);
  const [refPagination, setRefPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [refPage, setRefPage] = useState(1);

  const [loading, setLoading] = useState(true);

  const [refundTarget, setRefundTarget] = useState(null);
  const [refundForm, setRefundForm] = useState({ amountRupees: "", reason: "Admin initiated refund", restock: true });
  const [refunding, setRefunding] = useState(false);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.payments({
        page: payPage,
        limit: 20,
        status: payStatus || undefined,
      });
      setPayments(res.data || []);
      setPayPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      toast.error("Failed to load payments", getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [payPage, payStatus, toast]);

  const loadRefunds = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.refunds({ page: refPage, limit: 20 });
      setRefunds(res.data || []);
      setRefPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      toast.error("Failed to load refunds", getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [refPage, toast]);

  useEffect(() => {
    if (tab === "payments") void loadPayments();
    else void loadRefunds();
  }, [tab, loadPayments, loadRefunds]);

  const openRefundModal = (payment) => {
    setRefundTarget(payment);
    setRefundForm({
      amountRupees: String(Number(payment.amountPaise || 0) / 100),
      reason: "Admin initiated refund",
      restock: true,
    });
  };

  const handleProcessRefund = async (e) => {
    e.preventDefault();
    if (!refundTarget) return;
    setRefunding(true);
    try {
      const payload = {
        amountPaise: Math.round(Number(refundForm.amountRupees || 0) * 100),
        reason: refundForm.reason.trim() || "Admin initiated refund",
        restock: refundForm.restock,
      };
      await adminApi.refundPayment(refundTarget.id, payload);
      toast.success("Refund processed successfully");
      setRefundTarget(null);
      void loadPayments();
    } catch (err) {
      toast.error("Refund failed", getErrorMessage(err));
    } finally {
      setRefunding(false);
    }
  };

  return (
    <div className="d-flex flex-column gap-3 ss-fade-in">
      <div>
        <h1 className="h4 fw-extrabold font-display mb-1">Payments &amp; Refunds</h1>
        <p className="small text-secondary mb-0">
          Review captured payment transactions and process full or partial refunds directly through the backend.
        </p>
      </div>

      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
        <ul className="nav nav-pills gap-1">
          <li className="nav-item">
            <button
              type="button"
              className={`nav-link btn-sm ${tab === "payments" ? "active" : "bg-white border text-dark"}`}
              onClick={() => setTab("payments")}
            >
              Payments
            </button>
          </li>
          <li className="nav-item">
            <button
              type="button"
              className={`nav-link btn-sm ${tab === "refunds" ? "active" : "bg-white border text-dark"}`}
              onClick={() => setTab("refunds")}
            >
              Refunds
            </button>
          </li>
        </ul>

        {tab === "payments" && (
          <select
            className="form-select form-select-sm"
            style={{ width: 180 }}
            aria-label="Filter payments by status"
            value={payStatus}
            onChange={(e) => {
              setPayStatus(e.target.value);
              setPayPage(1);
            }}
          >
            <option value="">All Statuses</option>
            <option value="captured">Captured</option>
            <option value="created">Created</option>
            <option value="authorized">Authorized</option>
            <option value="failed">Failed</option>
            <option value="partially_refunded">Partially Refunded</option>
            <option value="refunded">Refunded</option>
          </select>
        )}
      </div>

      {loading ? (
        <TableSkeleton rows={6} />
      ) : tab === "payments" ? (
        payments.length === 0 ? (
          <EmptyState icon={<CreditCard size={28} />} title="No payments found" description="Payments will appear as customers place orders." />
        ) : (
          <>
            <div className="ss-card overflow-hidden">
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0 small">
                  <thead className="table-light">
                    <tr>
                      <th>Order #</th>
                      <th>Provider</th>
                      <th>Payment Ref</th>
                      <th className="text-end">Amount</th>
                      <th>Status</th>
                      <th>Date</th>
                      <th className="text-end">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((p) => {
                      const canRefund = ["captured", "partially_refunded"].includes(p.status);
                      return (
                        <tr key={p.id}>
                          <td className="font-mono-code fw-semibold">{p.orderNumber}</td>
                          <td className="text-uppercase">{p.provider}</td>
                          <td className="font-mono-code text-secondary" style={{ fontSize: "0.72rem" }}>
                            {p.providerPaymentId || p.providerOrderId || "—"}
                          </td>
                          <td className="text-end fw-bold tabular-nums">{formatINRFromPaise(p.amountPaise)}</td>
                          <td>
                            <StatusBadge status={p.status} />
                            {p.failureReason && (
                              <div className="text-danger" style={{ fontSize: "0.68rem" }}>
                                {p.failureReason}
                              </div>
                            )}
                          </td>
                          <td className="text-secondary">{formatDateTime(p.createdAt)}</td>
                          <td className="text-end">
                            {canRefund ? (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1"
                                onClick={() => openRefundModal(p)}
                              >
                                <RotateCcw size={12} /> Refund
                              </button>
                            ) : (
                              <span className="text-secondary">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
            <Pagination page={payPagination.page} totalPages={payPagination.totalPages} total={payPagination.total} onPageChange={setPayPage} />
          </>
        )
      ) : refunds.length === 0 ? (
        <EmptyState icon={<RotateCcw size={28} />} title="No refunds yet" description="Processed refunds will appear here." />
      ) : (
        <>
          <div className="ss-card overflow-hidden">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0 small">
                <thead className="table-light">
                  <tr>
                    <th>Order #</th>
                    <th>Refund Ref</th>
                    <th className="text-end">Amount</th>
                    <th>Reason</th>
                    <th>Initiated By</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {refunds.map((rf) => (
                    <tr key={rf.id}>
                      <td className="font-mono-code fw-semibold">{rf.orderNumber}</td>
                      <td className="font-mono-code text-secondary" style={{ fontSize: "0.72rem" }}>
                        {rf.providerRefundId || "—"}
                      </td>
                      <td className="text-end fw-bold tabular-nums text-danger">{formatINRFromPaise(rf.amountPaise)}</td>
                      <td>{rf.reason || "—"}</td>
                      <td className="text-secondary">{rf.initiatedByEmail || "—"}</td>
                      <td><StatusBadge status={rf.status} /></td>
                      <td className="text-secondary">{formatDateTime(rf.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <Pagination page={refPagination.page} totalPages={refPagination.totalPages} total={refPagination.total} onPageChange={setRefPage} />
        </>
      )}

      <Modal open={Boolean(refundTarget)} onClose={() => setRefundTarget(null)} title="Issue Refund" subtitle={refundTarget ? `Order ${refundTarget.orderNumber}` : undefined} size="sm">
        <form onSubmit={handleProcessRefund} className="d-flex flex-column gap-3">
          <div>
            <label className="form-label small fw-semibold">Refund Amount (₹) *</label>
            <input
              type="number"
              min="1"
              max={refundTarget ? Number(refundTarget.amountPaise) / 100 : undefined}
              step="0.01"
              className="form-control form-control-sm"
              required
              value={refundForm.amountRupees}
              onChange={(e) => setRefundForm({ ...refundForm, amountRupees: e.target.value })}
            />
            {refundTarget && (
              <div className="form-text">Max captured: {formatINRFromPaise(refundTarget.amountPaise)}</div>
            )}
          </div>
          <div>
            <label className="form-label small fw-semibold">Reason *</label>
            <textarea
              rows={2}
              className="form-control form-control-sm"
              required
              value={refundForm.reason}
              onChange={(e) => setRefundForm({ ...refundForm, reason: e.target.value })}
            />
          </div>
          <div className="form-check">
            <input
              id="refund-restock"
              type="checkbox"
              className="form-check-input"
              checked={refundForm.restock}
              onChange={(e) => setRefundForm({ ...refundForm, restock: e.target.checked })}
            />
            <label htmlFor="refund-restock" className="form-check-label small">
              Restock ordered items back into inventory
            </label>
          </div>
          <div className="d-flex justify-content-end gap-2 pt-2 border-top">
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setRefundTarget(null)}>Cancel</button>
            <button type="submit" className="btn btn-danger btn-sm" disabled={refunding}>
              {refunding ? "Processing..." : "Confirm Refund"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
