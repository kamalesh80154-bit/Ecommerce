import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, MessageSquare } from "lucide-react";
import { EmptyState, Pagination, RatingStars, StatusBadge, TableSkeleton } from "../../components/common/UI";
import { useToast } from "../../context/ToastContext";
import { adminApi } from "../../services/api";
import { getErrorMessage } from "../../services/apiClient";
import { formatDate } from "../../utils/format";

export function AdminReviewsPage() {
  const toast = useToast();
  const [reviews, setReviews] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [updatingId, setUpdatingId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.reviews({
        page,
        limit: 20,
        status: statusFilter || undefined,
      });
      setReviews(res.data || []);
      setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      toast.error("Failed to load reviews", getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleModerate = async (reviewId, status) => {
    setUpdatingId(reviewId);
    try {
      await adminApi.moderateReview(reviewId, status);
      toast.success(`Review marked ${status}`);
      void load();
    } catch (err) {
      toast.error("Moderation failed", getErrorMessage(err));
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="d-flex flex-column gap-3 ss-fade-in">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div>
          <h1 className="h4 fw-extrabold font-display mb-1">Review Moderation</h1>
          <p className="small text-secondary mb-0">
            Publish, flag, or hide customer product reviews. Average product ratings recalculate automatically.
          </p>
        </div>
        <select
          className="form-select form-select-sm"
          style={{ width: 170 }}
          aria-label="Filter reviews by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Statuses</option>
          <option value="published">Published</option>
          <option value="flagged">Flagged</option>
          <option value="hidden">Hidden</option>
        </select>
      </div>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : reviews.length === 0 ? (
        <EmptyState
          icon={<MessageSquare size={28} />}
          title="No reviews found"
          description="Customer product reviews matching this filter will appear here."
        />
      ) : (
        <div className="ss-card overflow-hidden">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0 small">
              <thead className="table-light">
                <tr>
                  <th>Product</th>
                  <th>Author</th>
                  <th>Rating &amp; Review</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th style={{ width: 145 }}>Moderate</th>
                </tr>
              </thead>
              <tbody>
                {/* Backend returns raw snake_case columns for admin reviews */}
                {reviews.map((r) => (
                  <tr key={r.id}>
                    <td className="fw-semibold" style={{ maxWidth: 190 }}>{r.product_name}</td>
                    <td>
                      <div className="fw-medium">{r.author_name}</div>
                      <div className="text-secondary" style={{ fontSize: "0.7rem" }}>{r.author_email}</div>
                      {r.is_verified_purchase && (
                        <span className="badge ss-badge-success mt-1 d-inline-flex align-items-center gap-1" style={{ fontSize: "0.6rem" }}>
                          <CheckCircle2 size={10} /> Verified
                        </span>
                      )}
                    </td>
                    <td style={{ maxWidth: 320 }}>
                      <RatingStars rating={r.rating} size={13} />
                      {r.title && <div className="fw-semibold mt-1">{r.title}</div>}
                      {r.comment && <div className="text-secondary">{r.comment}</div>}
                    </td>
                    <td><StatusBadge status={r.status} /></td>
                    <td className="text-secondary">{formatDate(r.created_at)}</td>
                    <td>
                      <select
                        className="form-select form-select-sm"
                        disabled={updatingId === r.id}
                        aria-label={`Moderate review ${r.id}`}
                        value={r.status}
                        onChange={(e) => void handleModerate(r.id, e.target.value)}
                      >
                        <option value="published">Published</option>
                        <option value="flagged">Flagged</option>
                        <option value="hidden">Hidden</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Pagination page={pagination.page} totalPages={pagination.totalPages} total={pagination.total} onPageChange={setPage} />
    </div>
  );
}
