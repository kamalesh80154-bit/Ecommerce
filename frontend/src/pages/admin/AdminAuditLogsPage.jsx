import { useCallback, useEffect, useState } from "react";
import { Activity, Eye, Search } from "lucide-react";
import { EmptyState, Modal, Pagination, TableSkeleton } from "../../components/common/UI";
import { useToast } from "../../context/ToastContext";
import { adminApi } from "../../services/api";
import { getErrorMessage } from "../../services/apiClient";
import { formatDateTime } from "../../utils/format";

export function AdminAuditLogsPage() {
  const toast = useToast();
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.auditLogs({
        page,
        limit: 30,
        search: search.trim() || undefined,
      });
      setLogs(res.data || []);
      setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      toast.error("Failed to load audit logs", getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="d-flex flex-column gap-3 ss-fade-in">
      <div>
        <h1 className="h4 fw-extrabold font-display mb-1">Audit Logs</h1>
        <p className="small text-secondary mb-0">
          Immutable trail of administrative mutations across products, inventory, orders, coupons, reviews, and refunds.
        </p>
      </div>

      <div className="ss-card p-3">
        <div className="input-group input-group-sm" style={{ maxWidth: 340 }}>
          <span className="input-group-text bg-white">
            <Search size={14} className="text-secondary" />
          </span>
          <input
            type="search"
            className="form-control"
            placeholder="Search action, entity, or actor email..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={7} />
      ) : logs.length === 0 ? (
        <EmptyState
          icon={<Activity size={28} />}
          title="No audit events found"
          description="Actions performed by the admin account will be logged here."
        />
      ) : (
        <div className="ss-card overflow-hidden">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0 small">
              <thead className="table-light">
                <tr>
                  <th>Action</th>
                  <th>Entity</th>
                  <th>Actor</th>
                  <th>Timestamp</th>
                  <th className="text-end">Payload</th>
                </tr>
              </thead>
              <tbody>
                {/* Backend returns raw snake_case columns for audit logs */}
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="font-mono-code fw-semibold text-primary">{l.action}</td>
                    <td>
                      <span className="badge ss-badge-neutral">{l.entity_type}</span>
                      {l.entity_id && (
                        <div className="font-mono-code text-secondary mt-1" style={{ fontSize: "0.65rem" }}>
                          {l.entity_id}
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="fw-medium">{l.actor_name || l.actor_email || "System"}</div>
                      <div className="text-secondary" style={{ fontSize: "0.7rem" }}>
                        {l.actor_email || "—"} {l.actor_role ? `(${l.actor_role})` : ""}
                      </div>
                    </td>
                    <td className="text-secondary">{formatDateTime(l.created_at)}</td>
                    <td className="text-end">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1"
                        onClick={() => setSelected(l)}
                      >
                        <Eye size={12} /> JSON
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
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.action || "Audit Event"}
        subtitle={selected ? `${selected.entity_type} • ${formatDateTime(selected.created_at)}` : undefined}
        size="lg"
      >
        {selected && (
          <div className="row g-3">
            <div className="col-md-6">
              <div className="small fw-bold text-secondary mb-1">Before State</div>
              <pre
                className="bg-light border rounded-3 p-3 font-mono-code mb-0 overflow-auto"
                style={{ fontSize: "0.72rem", maxHeight: 320 }}
              >
                {selected.before_state ? JSON.stringify(selected.before_state, null, 2) : "null"}
              </pre>
            </div>
            <div className="col-md-6">
              <div className="small fw-bold text-secondary mb-1">After State</div>
              <pre
                className="bg-light border rounded-3 p-3 font-mono-code mb-0 overflow-auto"
                style={{ fontSize: "0.72rem", maxHeight: 320 }}
              >
                {selected.after_state ? JSON.stringify(selected.after_state, null, 2) : "null"}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
