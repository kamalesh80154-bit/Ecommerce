import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Boxes, Save, Search } from "lucide-react";
import { EmptyState, Pagination, StatusBadge, TableSkeleton } from "../../components/common/UI";
import { useToast } from "../../context/ToastContext";
import { adminApi } from "../../services/api";
import { getErrorMessage } from "../../services/apiClient";
import { formatDateTime } from "../../utils/format";

export function AdminInventoryPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [drafts, setDrafts] = useState({});
  const [savingId, setSavingId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.inventory({
        page,
        limit: 20,
        search: search.trim() || undefined,
        lowStockOnly,
      });
      const rows = res.data || [];
      setItems(rows);
      setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
      const nextDrafts = {};
      rows.forEach((r) => {
        nextDrafts[r.id] = {
          quantityOnHand: String(r.quantityOnHand),
          lowStockThreshold: String(r.lowStockThreshold),
        };
      });
      setDrafts(nextDrafts);
    } catch (err) {
      toast.error("Failed to load inventory", getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, lowStockOnly, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSaveRow = async (row) => {
    const draft = drafts[row.id];
    if (!draft) return;
    setSavingId(row.id);
    try {
      await adminApi.adjustInventory(row.id, {
        quantityOnHand: Math.max(0, Number(draft.quantityOnHand || 0)),
        lowStockThreshold: Math.max(0, Number(draft.lowStockThreshold || 0)),
        reason: "admin_adjustment",
      });
      toast.success("Inventory updated", row.productName);
      void load();
    } catch (err) {
      toast.error("Update failed", getErrorMessage(err));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="d-flex flex-column gap-3 ss-fade-in">
      <div>
        <h1 className="h4 fw-extrabold font-display mb-1">Inventory Management</h1>
        <p className="small text-secondary mb-0">
          Update on-hand stock counts and low-stock thresholds across products and variants. Reserved stock cannot be reduced below active checkouts.
        </p>
      </div>

      <div className="ss-card p-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div className="input-group input-group-sm" style={{ maxWidth: 300 }}>
          <span className="input-group-text bg-white">
            <Search size={14} className="text-secondary" />
          </span>
          <input
            type="search"
            className="form-control"
            placeholder="Search product or SKU..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <div className="btn-group btn-group-sm" role="group" aria-label="Inventory filter">
          <button
            type="button"
            className={`btn ${!lowStockOnly ? "btn-ss-navy" : "btn-outline-secondary"}`}
            onClick={() => {
              setLowStockOnly(false);
              setPage(1);
            }}
          >
            All Stock
          </button>
          <button
            type="button"
            className={`btn ${lowStockOnly ? "btn-danger" : "btn-outline-danger"} d-inline-flex align-items-center gap-1`}
            onClick={() => {
              setLowStockOnly(true);
              setPage(1);
            }}
          >
            <AlertTriangle size={13} /> Low Stock Only
          </button>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={6} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Boxes size={28} />}
          title={lowStockOnly ? "No low-stock items" : "No inventory records"}
          description={
            lowStockOnly
              ? "All tracked SKUs are above their low-stock thresholds."
              : "Add products to start tracking stock."
          }
        />
      ) : (
        <div className="ss-card overflow-hidden">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0 small">
              <thead className="table-light">
                <tr>
                  <th>Product / Variant</th>
                  <th>SKU</th>
                  <th>Status</th>
                  <th className="text-end">Reserved</th>
                  <th className="text-end">Available</th>
                  <th style={{ width: 120 }}>On Hand</th>
                  <th style={{ width: 120 }}>Threshold</th>
                  <th>Updated</th>
                  <th className="text-end">Save</th>
                </tr>
              </thead>
              <tbody>
                {items.map((row) => {
                  const d = drafts[row.id] || {
                    quantityOnHand: String(row.quantityOnHand),
                    lowStockThreshold: String(row.lowStockThreshold),
                  };
                  return (
                    <tr key={row.id}>
                      <td>
                        <div className="fw-semibold">{row.productName}</div>
                        {row.variantTitle && (
                          <div className="text-secondary" style={{ fontSize: "0.72rem" }}>
                            Variant: {row.variantTitle}
                          </div>
                        )}
                      </td>
                      <td className="font-mono-code">{row.sku}</td>
                      <td>
                        {row.isLowStock ? (
                          <span className="badge ss-badge-danger">Low Stock</span>
                        ) : (
                          <StatusBadge status={row.productStatus} />
                        )}
                      </td>
                      <td className="text-end tabular-nums text-secondary">{row.quantityReserved}</td>
                      <td className="text-end tabular-nums fw-bold">
                        <span className={row.availableStock <= 0 ? "text-danger" : row.isLowStock ? "text-warning" : "text-success"}>
                          {row.availableStock}
                        </span>
                      </td>
                      <td>
                        <input
                          type="number"
                          min={row.quantityReserved}
                          className="form-control form-control-sm tabular-nums"
                          aria-label={`On hand stock for ${row.sku}`}
                          value={d.quantityOnHand}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [row.id]: { ...d, quantityOnHand: e.target.value },
                            }))
                          }
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min={0}
                          className="form-control form-control-sm tabular-nums"
                          aria-label={`Low stock threshold for ${row.sku}`}
                          value={d.lowStockThreshold}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [row.id]: { ...d, lowStockThreshold: e.target.value },
                            }))
                          }
                        />
                      </td>
                      <td className="text-secondary" style={{ fontSize: "0.72rem" }}>
                        {formatDateTime(row.updatedAt)}
                      </td>
                      <td className="text-end">
                        <button
                          type="button"
                          className="btn btn-sm btn-ss-navy d-inline-flex align-items-center gap-1"
                          disabled={savingId === row.id}
                          onClick={() => void handleSaveRow(row)}
                        >
                          <Save size={13} /> {savingId === row.id ? "..." : "Save"}
                        </button>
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
    </div>
  );
}
