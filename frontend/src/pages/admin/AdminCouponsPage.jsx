import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Search, Tag, Trash2 } from "lucide-react";
import { ConfirmDialog, EmptyState, Modal, Pagination, StatusBadge, TableSkeleton } from "../../components/common/UI";
import { useToast } from "../../context/ToastContext";
import { adminApi } from "../../services/api";
import { getErrorMessage } from "../../services/apiClient";
import { formatDate, formatINRFromPaise } from "../../utils/format";

function emptyForm() {
  return {
    code: "",
    description: "",
    discountType: "percentage",
    discountInput: "10",
    minOrderRupees: "0",
    maxDiscountRupees: "",
    usageLimit: "",
    perUserLimit: "1",
    expiresAt: "",
    isActive: true,
  };
}

function toDatetimeLocal(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AdminCouponsPage() {
  const toast = useToast();
  const [coupons, setCoupons] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.coupons({
        page,
        limit: 20,
        search: search.trim() || undefined,
      });
      setCoupons(res.data || []);
      setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      toast.error("Failed to load coupons", getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setModalOpen(true);
  };

  const openEdit = (c) => {
    setEditing(c);
    setForm({
      code: c.code || "",
      description: c.description || "",
      discountType: c.discountType || "percentage",
      // Backend stores fixed coupon discountValue in paise; percentage is 0-100
      discountInput:
        c.discountType === "fixed" ? String(Number(c.discountValue || 0) / 100) : String(c.discountValue || 0),
      minOrderRupees: String(Number(c.minOrderPaise || 0) / 100),
      maxDiscountRupees: c.maxDiscountPaise !== null && c.maxDiscountPaise !== undefined ? String(Number(c.maxDiscountPaise) / 100) : "",
      usageLimit: c.usageLimit !== null && c.usageLimit !== undefined ? String(c.usageLimit) : "",
      perUserLimit: String(c.perUserLimit ?? 1),
      expiresAt: toDatetimeLocal(c.expiresAt),
      isActive: Boolean(c.isActive),
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const discountValue =
        form.discountType === "fixed"
          ? Math.round(Number(form.discountInput || 0) * 100)
          : Number(form.discountInput || 0);

      const common = {
        description: form.description.trim() || null,
        discountType: form.discountType,
        discountValue,
        minOrderPaise: Math.round(Number(form.minOrderRupees || 0) * 100),
        maxDiscountPaise: form.maxDiscountRupees ? Math.round(Number(form.maxDiscountRupees) * 100) : null,
        usageLimit: form.usageLimit ? Number(form.usageLimit) : null,
        perUserLimit: Math.max(1, Number(form.perUserLimit || 1)),
        expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
        isActive: form.isActive,
      };

      if (editing) {
        await adminApi.updateCoupon(editing.id, common);
        toast.success("Coupon updated");
      } else {
        await adminApi.createCoupon({ code: form.code.trim().toUpperCase(), ...common });
        toast.success("Coupon created");
      }
      setModalOpen(false);
      void load();
    } catch (err) {
      toast.error("Save failed", getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await adminApi.deleteCoupon(deleteTarget.id);
      toast.success("Coupon deleted");
      setDeleteTarget(null);
      void load();
    } catch (err) {
      toast.error("Delete failed", getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="d-flex flex-column gap-3 ss-fade-in">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div>
          <h1 className="h4 fw-extrabold font-display mb-1">Coupons &amp; Discounts</h1>
          <p className="small text-secondary mb-0">
            Create percentage or fixed rupee coupons. Fixed amounts are automatically stored in integer paise for backend accuracy.
          </p>
        </div>
        <button type="button" className="btn btn-ss-navy btn-sm d-inline-flex align-items-center gap-1" onClick={openCreate}>
          <Plus size={15} /> Create Coupon
        </button>
      </div>

      <div className="ss-card p-3">
        <div className="input-group input-group-sm" style={{ maxWidth: 300 }}>
          <span className="input-group-text bg-white">
            <Search size={14} className="text-secondary" />
          </span>
          <input
            type="search"
            className="form-control"
            placeholder="Search coupon code..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : coupons.length === 0 ? (
        <EmptyState
          icon={<Tag size={28} />}
          title="No coupons yet"
          description="Create promotional discount codes for checkout."
          action={<button type="button" className="btn btn-ss-navy btn-sm" onClick={openCreate}>Create Coupon</button>}
        />
      ) : (
        <div className="ss-card overflow-hidden">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0 small">
              <thead className="table-light">
                <tr>
                  <th>Code</th>
                  <th>Discount</th>
                  <th className="text-end">Min Order</th>
                  <th className="text-end">Max Cap</th>
                  <th className="text-end">Usage</th>
                  <th>Expires</th>
                  <th>Status</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {coupons.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div className="font-mono-code fw-bold text-primary">{c.code}</div>
                      {c.description && <div className="text-secondary" style={{ fontSize: "0.72rem" }}>{c.description}</div>}
                    </td>
                    <td className="fw-semibold tabular-nums">
                      {c.discountType === "percentage"
                        ? `${c.discountValue}% off`
                        : `${formatINRFromPaise(c.discountValue, { whole: true })} off`}
                    </td>
                    <td className="text-end tabular-nums">{formatINRFromPaise(c.minOrderPaise, { whole: true })}</td>
                    <td className="text-end tabular-nums">
                      {c.maxDiscountPaise !== null && c.maxDiscountPaise !== undefined
                        ? formatINRFromPaise(c.maxDiscountPaise, { whole: true })
                        : "—"}
                    </td>
                    <td className="text-end tabular-nums">
                      {c.usageCount ?? 0} / {c.usageLimit ?? "∞"}
                    </td>
                    <td className="text-secondary">{c.expiresAt ? formatDate(c.expiresAt) : "No expiry"}</td>
                    <td><StatusBadge status={c.isActive ? "active" : "hidden"} /></td>
                    <td className="text-end">
                      <div className="d-inline-flex gap-1">
                        <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => openEdit(c)}>
                          <Pencil size={13} />
                        </button>
                        <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setDeleteTarget(c)}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Pagination page={pagination.page} totalPages={pagination.totalPages} total={pagination.total} onPageChange={setPage} />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit Coupon ${editing.code}` : "Create Coupon"}>
        <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
          {!editing && (
            <div>
              <label className="form-label small fw-semibold">Code *</label>
              <input
                className="form-control form-control-sm font-mono-code text-uppercase"
                required
                placeholder="WELCOME10"
                pattern="[A-Za-z0-9_-]+"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              />
            </div>
          )}
          <div>
            <label className="form-label small fw-semibold">Description</label>
            <input className="form-control form-control-sm" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="row g-2">
            <div className="col-sm-6">
              <label className="form-label small fw-semibold">Discount Type</label>
              <select className="form-select form-select-sm" value={form.discountType} onChange={(e) => setForm({ ...form, discountType: e.target.value })}>
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed Amount (₹)</option>
              </select>
            </div>
            <div className="col-sm-6">
              <label className="form-label small fw-semibold">
                {form.discountType === "percentage" ? "Discount (%) *" : "Discount Amount (₹) *"}
              </label>
              <input
                type="number"
                min="0.01"
                max={form.discountType === "percentage" ? "100" : undefined}
                step={form.discountType === "percentage" ? "1" : "0.01"}
                className="form-control form-control-sm"
                required
                value={form.discountInput}
                onChange={(e) => setForm({ ...form, discountInput: e.target.value })}
              />
            </div>
          </div>
          <div className="row g-2">
            <div className="col-sm-6">
              <label className="form-label small fw-semibold">Min Order (₹)</label>
              <input type="number" min="0" step="0.01" className="form-control form-control-sm" value={form.minOrderRupees} onChange={(e) => setForm({ ...form, minOrderRupees: e.target.value })} />
            </div>
            <div className="col-sm-6">
              <label className="form-label small fw-semibold">Max Discount Cap (₹)</label>
              <input type="number" min="0" step="0.01" className="form-control form-control-sm" placeholder="Optional" value={form.maxDiscountRupees} onChange={(e) => setForm({ ...form, maxDiscountRupees: e.target.value })} />
            </div>
          </div>
          <div className="row g-2">
            <div className="col-sm-4">
              <label className="form-label small fw-semibold">Usage Limit</label>
              <input type="number" min="1" className="form-control form-control-sm" placeholder="Unlimited" value={form.usageLimit} onChange={(e) => setForm({ ...form, usageLimit: e.target.value })} />
            </div>
            <div className="col-sm-4">
              <label className="form-label small fw-semibold">Per User Limit</label>
              <input type="number" min="1" className="form-control form-control-sm" value={form.perUserLimit} onChange={(e) => setForm({ ...form, perUserLimit: e.target.value })} />
            </div>
            <div className="col-sm-4">
              <label className="form-label small fw-semibold">Expires At</label>
              <input type="datetime-local" className="form-control form-control-sm" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} />
            </div>
          </div>
          <div className="form-check form-switch">
            <input
              id="coupon-active"
              type="checkbox"
              className="form-check-input"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            />
            <label htmlFor="coupon-active" className="form-check-label small fw-semibold">Active</label>
          </div>
          <div className="d-flex justify-content-end gap-2 pt-2 border-top">
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-ss-navy btn-sm" disabled={saving}>
              {saving ? "Saving..." : editing ? "Save Changes" : "Create Coupon"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Coupon?"
        description={deleteTarget ? `Permanently delete coupon "${deleteTarget.code}"?` : ""}
        confirmLabel="Delete"
      />
    </div>
  );
}
