import { useEffect, useState } from "react";
import { ArrowLeft, Printer } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { PageLoader, StatusBadge } from "../../components/common/UI";
import { ordersApi } from "../../services/api";
import { getErrorMessage } from "../../services/apiClient";
import { formatDate, formatINRFromPaise } from "../../utils/format";

export function OrderInvoicePage() {
  const { id } = useParams();
  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    ordersApi
      .invoice(id)
      .then((res) => setInvoice(res.data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <PageLoader />;
  if (error || !invoice) return <div className="container py-5"><div className="alert alert-danger">{error || "Invoice unavailable"}</div></div>;

  return (
    <div className="container py-4" style={{ maxWidth: 880 }}>
      <div className="no-print d-flex justify-content-between align-items-center mb-3">
        <Link to={`/orders/${id}`} className="small fw-semibold text-decoration-none d-inline-flex align-items-center gap-1">
          <ArrowLeft size={14} /> Back to Order
        </Link>
        <button type="button" className="btn btn-ss-navy btn-sm d-inline-flex align-items-center gap-1" onClick={() => window.print()}>
          <Printer size={14} /> Print / Save PDF
        </button>
      </div>

      <article className="ss-card p-4 p-md-5 bg-white">
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 border-bottom pb-4 mb-4">
          <div>
            <div className="font-display fw-extrabold h4 mb-0">ShopSphere</div>
            <div className="small text-secondary">GST Tax Invoice</div>
          </div>
          <div className="text-sm-end">
            <div className="font-mono-code fw-bold h5 mb-1">{invoice.invoiceNumber}</div>
            <div className="small text-secondary">Order: <span className="font-mono-code">{invoice.orderNumber}</span></div>
            <div className="small text-secondary mb-2">Issued: {formatDate(invoice.issuedAt)}</div>
            <div className="d-flex gap-2 justify-content-sm-end">
              <StatusBadge status={invoice.orderStatus} />
              <StatusBadge status={invoice.paymentStatus} />
            </div>
          </div>
        </div>

        <div className="small mb-4">
          <div className="text-uppercase fw-bold text-secondary mb-1" style={{ fontSize: "0.7rem" }}>Bill / Ship To</div>
          <div className="fw-bold">{invoice.shippingAddress.recipientName}</div>
          <div>{invoice.shippingAddress.line1}{invoice.shippingAddress.line2 ? `, ${invoice.shippingAddress.line2}` : ""}</div>
          <div>{invoice.shippingAddress.city}, {invoice.shippingAddress.state} — {invoice.shippingAddress.postalCode}</div>
          <div className="text-secondary">{invoice.shippingAddress.phone}</div>
        </div>

        <div className="table-responsive">
          <table className="table table-sm align-middle tabular-nums">
            <thead className="table-light small text-uppercase">
              <tr>
                <th>Item</th>
                <th>SKU</th>
                <th className="text-end">Qty</th>
                <th className="text-end">Unit</th>
                <th className="text-end">GST</th>
                <th className="text-end">Total</th>
              </tr>
            </thead>
            <tbody className="small">
              {invoice.lineItems?.map((li, idx) => (
                <tr key={idx}>
                  <td>
                    <div className="fw-semibold">{li.productName}</div>
                    {li.variantTitle && <div className="text-secondary" style={{ fontSize: "0.72rem" }}>{li.variantTitle}</div>}
                  </td>
                  <td className="font-mono-code text-secondary">{li.sku}</td>
                  <td className="text-end">{li.quantity}</td>
                  <td className="text-end">{formatINRFromPaise(li.unitPricePaise)}</td>
                  <td className="text-end">{formatINRFromPaise(li.taxPaise)} ({(li.taxRateBps / 100).toFixed(0)}%)</td>
                  <td className="text-end fw-bold">{formatINRFromPaise(li.lineTotalPaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="d-flex justify-content-end mt-4">
          <dl className="small tabular-nums mb-0" style={{ width: 260 }}>
            <div className="d-flex justify-content-between mb-1"><dt className="text-secondary fw-normal">Subtotal</dt><dd className="mb-0">{formatINRFromPaise(invoice.summary.subtotalPaise)}</dd></div>
            {invoice.summary.discountPaise > 0 && <div className="d-flex justify-content-between mb-1 text-success"><dt className="fw-normal">Discount</dt><dd className="mb-0">−{formatINRFromPaise(invoice.summary.discountPaise)}</dd></div>}
            <div className="d-flex justify-content-between mb-1"><dt className="text-secondary fw-normal">Shipping</dt><dd className="mb-0">{invoice.summary.shippingPaise === 0 ? "FREE" : formatINRFromPaise(invoice.summary.shippingPaise)}</dd></div>
            <div className="d-flex justify-content-between mb-2"><dt className="text-secondary fw-normal">Total GST</dt><dd className="mb-0">{formatINRFromPaise(invoice.summary.taxPaise)}</dd></div>
            <div className="d-flex justify-content-between border-top border-dark pt-2 fw-extrabold fs-6"><dt>Grand Total</dt><dd className="mb-0">{formatINRFromPaise(invoice.summary.totalPaise)}</dd></div>
          </dl>
        </div>
      </article>
    </div>
  );
}
