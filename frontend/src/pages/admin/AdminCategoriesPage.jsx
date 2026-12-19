import { useCallback, useEffect, useState } from "react";
import { FolderTree, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { ConfirmDialog, EmptyState, Modal, Pagination, StatusBadge, TableSkeleton } from "../../components/common/UI";
import { useToast } from "../../context/ToastContext";
import { adminApi, categoriesApi } from "../../services/api";
import { getErrorMessage } from "../../services/apiClient";
import { resolveAssetUrl } from "../../utils/format";

function emptyForm() {
  return {
    name: "",
    slug: "",
    parentId: "",
    description: "",
    imageUrl: "",
    sortOrder: "0",
    isActive: true,
  };
}

export function AdminCategoriesPage() {
  const toast = useToast();
  const [categories, setCategories] = useState([]);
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
      const res = await adminApi.categories({
        page,
        limit: 50,
        search: search.trim() || undefined,
      });
      setCategories(res.data || []);
      setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      toast.error("Failed to load categories", getErrorMessage(err));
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

  const openEdit = (cat) => {
    setEditing(cat);
    setForm({
      name: cat.name || "",
      slug: cat.slug || "",
      parentId: cat.parentId || "",
      description: cat.description || "",
      imageUrl: cat.imageUrl || "",
      sortOrder: String(cat.sortOrder ?? 0),
      isActive: Boolean(cat.isActive),
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        parentId: form.parentId || null,
        description: form.description.trim() || null,
        imageUrl: form.imageUrl.trim() || null,
        sortOrder: Number(form.sortOrder || 0),
        isActive: form.isActive,
      };
      if (form.slug.trim()) payload.slug = form.slug.trim().toLowerCase();

      if (editing) {
        await categoriesApi.update(editing.id, payload);
        toast.success("Category updated");
      } else {
        await categoriesApi.create(payload);
        toast.success("Category created");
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
      const hasProducts = Number(deleteTarget.productCount || 0) > 0;
      await categoriesApi.remove(deleteTarget.id, hasProducts ? { archive: true } : undefined);
      toast.success(hasProducts ? "Category archived (contains products)" : "Category deleted");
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
          <h1 className="h4 fw-extrabold font-display mb-1">Category Management</h1>
          <p className="small text-secondary mb-0">
            Organize your single-store catalog departments. Categories with products are safely archived on removal.
          </p>
        </div>
        <button type="button" className="btn btn-ss-navy btn-sm d-inline-flex align-items-center gap-1" onClick={openCreate}>
          <Plus size={15} /> Add Category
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
            placeholder="Search categories..."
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
      ) : categories.length === 0 ? (
        <EmptyState
          icon={<FolderTree size={28} />}
          title="No categories found"
          description="Create categories to organize products and power storefront navigation."
          action={<button type="button" className="btn btn-ss-navy btn-sm" onClick={openCreate}>Add Category</button>}
        />
      ) : (
        <div className="ss-card overflow-hidden">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0 small">
              <thead className="table-light">
                <tr>
                  <th>Category</th>
                  <th>Slug</th>
                  <th className="text-end">Products</th>
                  <th className="text-end">Order</th>
                  <th>Status</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((cat) => (
                  <tr key={cat.id}>
                    <td>
                      <div className="d-flex align-items-center gap-2">
                        {resolveAssetUrl(cat.imageUrl) ? (
                          <img
                            src={resolveAssetUrl(cat.imageUrl)}
                            alt=""
                            className="rounded border bg-light object-fit-cover"
                            style={{ width: 38, height: 38 }}
                          />
                        ) : (
                          <div
                            className="rounded border bg-light d-flex align-items-center justify-content-center text-secondary"
                            style={{ width: 38, height: 38 }}
                          >
                            <FolderTree size={16} />
                          </div>
                        )}
                        <div>
                          <div className="fw-semibold">{cat.name}</div>
                          {cat.description && (
                            <div className="text-secondary text-truncate" style={{ maxWidth: 260, fontSize: "0.72rem" }}>
                              {cat.description}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="font-mono-code text-secondary">{cat.slug}</td>
                    <td className="text-end tabular-nums fw-semibold">{cat.productCount ?? 0}</td>
                    <td className="text-end tabular-nums">{cat.sortOrder ?? 0}</td>
                    <td><StatusBadge status={cat.isActive ? "active" : "hidden"} /></td>
                    <td className="text-end">
                      <div className="d-inline-flex gap-1">
                        <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => openEdit(cat)}>
                          <Pencil size={13} /> Edit
                        </button>
                        <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setDeleteTarget(cat)}>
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit Category" : "New Category"}>
        <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
          <div>
            <label className="form-label small fw-semibold">Name *</label>
            <input className="form-control form-control-sm" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="row g-2">
            <div className="col-sm-6">
              <label className="form-label small fw-semibold">Slug (optional)</label>
              <input
                className="form-control form-control-sm font-mono-code"
                placeholder="auto-generated-if-blank"
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
              />
            </div>
            <div className="col-sm-6">
              <label className="form-label small fw-semibold">Parent Category</label>
              <select
                className="form-select form-select-sm"
                value={form.parentId}
                onChange={(e) => setForm({ ...form, parentId: e.target.value })}
              >
                <option value="">None (Top-level)</option>
                {categories
                  .filter((c) => c.id !== editing?.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>
          <div>
            <label className="form-label small fw-semibold">Description</label>
            <textarea rows={2} className="form-control form-control-sm" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="row g-2">
            <div className="col-sm-8">
              <label className="form-label small fw-semibold">Image URL (optional)</label>
              <input type="url" className="form-control form-control-sm" placeholder="https://..." value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} />
            </div>
            <div className="col-sm-4">
              <label className="form-label small fw-semibold">Sort Order</label>
              <input type="number" min="0" className="form-control form-control-sm" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} />
            </div>
          </div>
          <div className="form-check form-switch">
            <input
              id="cat-active"
              type="checkbox"
              className="form-check-input"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            />
            <label htmlFor="cat-active" className="form-check-label small fw-semibold">
              Visible on storefront
            </label>
          </div>
          <div className="d-flex justify-content-end gap-2 pt-2 border-top">
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-ss-navy btn-sm" disabled={saving}>
              {saving ? "Saving..." : editing ? "Save Changes" : "Create Category"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title={Number(deleteTarget?.productCount || 0) > 0 ? "Archive Category?" : "Delete Category?"}
        description={
          deleteTarget
            ? Number(deleteTarget.productCount || 0) > 0
              ? `"${deleteTarget.name}" has ${deleteTarget.productCount} products. It will be safely archived (deactivated) instead of deleted.`
              : `Permanently delete "${deleteTarget.name}"?`
            : ""
        }
        confirmLabel={Number(deleteTarget?.productCount || 0) > 0 ? "Archive" : "Delete"}
      />
    </div>
  );
}
