import { useCallback, useEffect, useState } from "react";
import {
  Archive,
  Boxes,
  ImagePlus,
  LayoutGrid,
  List,
  Package,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  Pagination,
  StatusBadge,
  TableSkeleton,
} from "../../components/common/UI";
import { ProductCard } from "../../components/store/ProductCard";
import { useToast } from "../../context/ToastContext";
import { adminApi, productsApi } from "../../services/api";
import { getErrorMessage } from "../../services/apiClient";
import { formatINRFromPaise, resolveAssetUrl } from "../../utils/format";

function emptyCreateForm(defaultCategoryId = "") {
  return {
    name: "",
    sku: "",
    categoryId: defaultCategoryId,
    brand: "",
    priceRupees: "",
    compareAtRupees: "",
    shortDescription: "",
    description: "",
    initialStock: "20",
    lowStockThreshold: "5",
    taxRateBps: "1800",
    status: "active",
    isFeatured: false,
    isActive: true,
    imageUrl: "",
  };
}

function buildPreviewProduct(form, categoryName, imageOverride) {
  const pricePaise = Math.max(0, Math.round(Number(form.priceRupees || 0) * 100));
  const compareAtPricePaise = form.compareAtRupees
    ? Math.max(0, Math.round(Number(form.compareAtRupees) * 100))
    : null;
  const stockNum = Number(form.stock ?? form.initialStock ?? 0);

  return {
    id: "preview",
    slug: "preview",
    name: form.name || "Sample Product Title",
    brand: form.brand || categoryName || "ShopSphere",
    category: { name: categoryName || "Catalog" },
    pricePaise,
    compareAtPricePaise,
    primaryImage: imageOverride || form.imageUrl || null,
    isFeatured: Boolean(form.isFeatured),
    inStock: stockNum > 0 && form.status !== "archived" && form.isActive !== false,
    availableStock: stockNum,
    variantCount: form.variantCount || 0,
    avgRating: form.avgRating || 0,
    reviewCount: form.reviewCount || 0,
  };
}

export function AdminProductsPage() {
  const toast = useToast();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState("grid");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(() => emptyCreateForm(""));
  const [creating, setCreating] = useState(false);

  // Edit Card modal
  const [editOpen, setEditOpen] = useState(false);
  const [editDetail, setEditDetail] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [editLoading, setEditLoading] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [baseInventory, setBaseInventory] = useState(null);
  const [stockDraft, setStockDraft] = useState("");
  const [thresholdDraft, setThresholdDraft] = useState("5");
  const [savingStock, setSavingStock] = useState(false);

  // Media & variants inside Edit modal
  const [imageUrlDraft, setImageUrlDraft] = useState("");
  const [imageAltDraft, setImageAltDraft] = useState("");
  const [imagePrimaryDraft, setImagePrimaryDraft] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [variantForm, setVariantForm] = useState({
    sku: "",
    title: "",
    priceRupees: "",
    compareAtRupees: "",
    initialStock: "10",
  });
  const [savingVariant, setSavingVariant] = useState(false);

  // Delete / Archive confirm
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadCategories = useCallback(async () => {
    try {
      const res = await adminApi.categories({ limit: 100 });
      setCategories(res.data || []);
    } catch {
      // non-fatal
    }
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.products({
        page,
        limit: 12,
        search: search.trim() || undefined,
        status: statusFilter,
      });
      setProducts(res.data || []);
      setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      toast.error("Failed to load products", getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, toast]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const hydrateEditProduct = useCallback(async (productId) => {
    const [detailRes, invRes] = await Promise.allSettled([
      productsApi.detail(productId),
      adminApi.inventory({ limit: 50, search: "" }),
    ]);

    if (detailRes.status !== "fulfilled") {
      throw detailRes.reason;
    }

    const p = detailRes.value.data;
    setEditDetail(p);

    let invRow = null;
    if (invRes.status === "fulfilled") {
      const items = invRes.value.data || [];
      invRow = items.find((i) => i.productId === p.id && !i.variantId) || null;
    }
    if (!invRow) {
      try {
        const scoped = await adminApi.inventory({ limit: 20, search: p.sku });
        invRow = (scoped.data || []).find((i) => i.productId === p.id && !i.variantId) || null;
      } catch {
        // leave null
      }
    }

    setBaseInventory(invRow);
    setStockDraft(invRow ? String(invRow.quantityOnHand) : String(p.availableStock ?? 0));
    setThresholdDraft(invRow ? String(invRow.lowStockThreshold) : "5");

    setEditForm({
      name: p.name || "",
      sku: p.sku || "",
      categoryId: p.category?.id || "",
      brand: p.brand || "",
      priceRupees: String((p.pricePaise || 0) / 100),
      compareAtRupees: p.compareAtPricePaise ? String(p.compareAtPricePaise / 100) : "",
      shortDescription: p.shortDescription || "",
      description: p.description || "",
      taxRateBps: String(p.taxRateBps ?? 1800),
      status: p.status || "active",
      isFeatured: Boolean(p.isFeatured),
      isActive: Boolean(p.isActive),
      variantCount: (p.variants || []).length,
      avgRating: p.avgRating || 0,
      reviewCount: p.reviewCount || 0,
    });
  }, []);

  const openEditModal = async (product) => {
    setEditOpen(true);
    setEditLoading(true);
    setEditDetail(null);
    setEditForm(null);
    setBaseInventory(null);
    try {
      await hydrateEditProduct(product.id);
    } catch (err) {
      toast.error("Failed to load product card", getErrorMessage(err));
      setEditOpen(false);
    } finally {
      setEditLoading(false);
    }
  };

  const handleToggleFeatured = async (product) => {
    try {
      await productsApi.update(product.id, { isFeatured: !product.isFeatured });
      toast.success(
        !product.isFeatured ? "Marked as Featured" : "Removed from Featured",
        product.name
      );
      void loadProducts();
    } catch (err) {
      toast.error("Update failed", getErrorMessage(err));
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!createForm.categoryId) {
      toast.error("Select a category");
      return;
    }
    setCreating(true);
    try {
      const payload = {
        categoryId: createForm.categoryId,
        name: createForm.name.trim(),
        sku: createForm.sku.trim(),
        brand: createForm.brand.trim() || null,
        pricePaise: Math.round(Number(createForm.priceRupees) * 100),
        compareAtPricePaise: createForm.compareAtRupees
          ? Math.round(Number(createForm.compareAtRupees) * 100)
          : null,
        shortDescription: createForm.shortDescription.trim() || null,
        description: createForm.description.trim() || null,
        initialStock: Number(createForm.initialStock || 0),
        lowStockThreshold: Number(createForm.lowStockThreshold || 5),
        taxRateBps: Number(createForm.taxRateBps || 1800),
        status: createForm.status,
        isFeatured: createForm.isFeatured,
        isActive: createForm.isActive,
      };
      if (createForm.imageUrl.trim()) {
        payload.images = [{ url: createForm.imageUrl.trim(), isPrimary: true, sortOrder: 0 }];
      }
      await productsApi.create(payload);
      toast.success("Product card created!");
      setCreateOpen(false);
      setCreateForm(emptyCreateForm(categories[0]?.id || ""));
      setPage(1);
      void loadProducts();
    } catch (err) {
      toast.error("Create failed", getErrorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editDetail || !editForm) return;
    setSavingEdit(true);
    try {
      await productsApi.update(editDetail.id, {
        categoryId: editForm.categoryId,
        name: editForm.name.trim(),
        sku: editForm.sku.trim(),
        brand: editForm.brand.trim() || null,
        pricePaise: Math.round(Number(editForm.priceRupees) * 100),
        compareAtPricePaise: editForm.compareAtRupees
          ? Math.round(Number(editForm.compareAtRupees) * 100)
          : null,
        shortDescription: editForm.shortDescription.trim() || null,
        description: editForm.description.trim() || null,
        taxRateBps: Number(editForm.taxRateBps || 1800),
        status: editForm.status,
        isFeatured: editForm.isFeatured,
        isActive: editForm.isActive,
      });
      toast.success("Product card updated!");
      await hydrateEditProduct(editDetail.id);
      void loadProducts();
    } catch (err) {
      toast.error("Save failed", getErrorMessage(err));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSaveStock = async () => {
    if (!baseInventory || !editDetail) return;
    setSavingStock(true);
    try {
      await adminApi.adjustInventory(baseInventory.id, {
        quantityOnHand: Math.max(0, Number(stockDraft || 0)),
        lowStockThreshold: Math.max(0, Number(thresholdDraft || 0)),
        reason: "admin_card_editor",
      });
      toast.success("Stock updated!");
      await hydrateEditProduct(editDetail.id);
      void loadProducts();
    } catch (err) {
      toast.error("Stock update failed", getErrorMessage(err));
    } finally {
      setSavingStock(false);
    }
  };

  const handleUploadFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !editDetail) return;
    setUploadingImg(true);
    try {
      await productsApi.uploadImageFile(editDetail.id, file, {
        altText: imageAltDraft.trim() || editDetail.name,
        isPrimary: (editDetail.images || []).length === 0 || imagePrimaryDraft,
      });
      toast.success("Image uploaded");
      setImageAltDraft("");
      await hydrateEditProduct(editDetail.id);
      void loadProducts();
    } catch (err) {
      toast.error("Upload failed", getErrorMessage(err));
    } finally {
      setUploadingImg(false);
      e.target.value = "";
    }
  };

  const handleAddImageUrl = async () => {
    if (!editDetail || !imageUrlDraft.trim()) return;
    setUploadingImg(true);
    try {
      await productsApi.addImageUrl(editDetail.id, {
        url: imageUrlDraft.trim(),
        altText: imageAltDraft.trim() || editDetail.name,
        isPrimary: (editDetail.images || []).length === 0 || imagePrimaryDraft,
      });
      toast.success("Image added");
      setImageUrlDraft("");
      setImageAltDraft("");
      await hydrateEditProduct(editDetail.id);
      void loadProducts();
    } catch (err) {
      toast.error("Could not add image", getErrorMessage(err));
    } finally {
      setUploadingImg(false);
    }
  };

  const handleDeleteImage = async (imageId) => {
    if (!editDetail) return;
    try {
      await productsApi.deleteImage(editDetail.id, imageId);
      toast.success("Image removed");
      await hydrateEditProduct(editDetail.id);
      void loadProducts();
    } catch (err) {
      toast.error("Failed to remove image", getErrorMessage(err));
    }
  };

  const handleAddVariant = async (e) => {
    e.preventDefault();
    if (!editDetail) return;
    setSavingVariant(true);
    try {
      await productsApi.createVariant(editDetail.id, {
        sku: variantForm.sku.trim(),
        title: variantForm.title.trim(),
        pricePaise: Math.round(Number(variantForm.priceRupees) * 100),
        compareAtPricePaise: variantForm.compareAtRupees
          ? Math.round(Number(variantForm.compareAtRupees) * 100)
          : null,
        initialStock: Number(variantForm.initialStock || 0),
        isActive: true,
      });
      toast.success("Variant added");
      setVariantForm({ sku: "", title: "", priceRupees: "", compareAtRupees: "", initialStock: "10" });
      await hydrateEditProduct(editDetail.id);
      void loadProducts();
    } catch (err) {
      toast.error("Variant creation failed", getErrorMessage(err));
    } finally {
      setSavingVariant(false);
    }
  };

  const handleDeleteVariant = async (variantId) => {
    if (!editDetail) return;
    try {
      await productsApi.deleteVariant(editDetail.id, variantId);
      toast.success("Variant deleted");
      await hydrateEditProduct(editDetail.id);
      void loadProducts();
    } catch (err) {
      toast.error("Delete failed", getErrorMessage(err));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await productsApi.remove(deleteTarget.product.id, deleteTarget.archive);
      toast.success(deleteTarget.archive ? "Product archived" : "Product deleted");
      setDeleteTarget(null);
      void loadProducts();
    } catch (err) {
      toast.error("Action failed", getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const primaryEditImg =
    resolveAssetUrl(
      editDetail?.images?.find((img) => img.isPrimary)?.url ||
        editDetail?.images?.[0]?.url ||
        editDetail?.primaryImage
    ) || null;

  const editCatName = categories.find((c) => c.id === editForm?.categoryId)?.name || editDetail?.category?.name;
  const createCatName = categories.find((c) => c.id === createForm.categoryId)?.name;

  return (
    <div className="d-flex flex-column gap-3 ss-fade-in">
      {/* Header */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div>
          <h1 className="h4 fw-extrabold font-display mb-1">Product Card Manager</h1>
          <p className="small text-secondary mb-0">
            Click <strong>Edit Card</strong> on any product to visually edit pricing, badges, imagery, stock, and variants with a live storefront preview.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-ss-amber d-inline-flex align-items-center gap-1"
          onClick={() => {
            setCreateForm(emptyCreateForm(categories[0]?.id || ""));
            setCreateOpen(true);
          }}
        >
          <Plus size={16} /> Add Product Card
        </button>
      </div>

      {/* Filters & View Mode */}
      <div className="ss-card p-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div className="d-flex flex-wrap align-items-center gap-2 flex-grow-1">
          <div className="input-group input-group-sm" style={{ maxWidth: 280 }}>
            <span className="input-group-text bg-white">
              <Search size={14} className="text-secondary" />
            </span>
            <input
              type="search"
              className="form-control"
              placeholder="Search name or SKU..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <select
            className="form-select form-select-sm"
            style={{ width: 150 }}
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        <div className="btn-group btn-group-sm" role="group" aria-label="View mode">
          <button
            type="button"
            className={`btn ${viewMode === "grid" ? "btn-ss-navy" : "btn-outline-secondary"}`}
            onClick={() => setViewMode("grid")}
          >
            <LayoutGrid size={14} className="me-1" /> Cards
          </button>
          <button
            type="button"
            className={`btn ${viewMode === "table" ? "btn-ss-navy" : "btn-outline-secondary"}`}
            onClick={() => setViewMode("table")}
          >
            <List size={14} className="me-1" /> Table
          </button>
        </div>
      </div>

      {/* Products List */}
      {loading ? (
        <TableSkeleton rows={6} />
      ) : products.length === 0 ? (
        <EmptyState
          icon={<Package size={28} />}
          title="No products found"
          description="Try clearing filters or add your first product card."
          action={
            <button
              type="button"
              className="btn btn-ss-navy btn-sm"
              onClick={() => {
                setCreateForm(emptyCreateForm(categories[0]?.id || ""));
                setCreateOpen(true);
              }}
            >
              Add Product
            </button>
          }
        />
      ) : viewMode === "grid" ? (
        <div className="row g-3">
          {products.map((product) => (
            <div className="col-6 col-md-4 col-xl-3 d-flex flex-column gap-2" key={product.id}>
              <div className="flex-grow-1">
                <ProductCard
                  product={product}
                  previewOnly
                  onEdit={(p) => void openEditModal(p)}
                />
              </div>
              <div className="ss-card px-2 py-2 d-flex align-items-center justify-content-between gap-1">
                <div className="d-flex align-items-center gap-1 min-w-0">
                  <StatusBadge status={product.status} />
                  <button
                    type="button"
                    className={`btn btn-sm py-0 px-2 border-0 ${product.isFeatured ? "text-primary fw-bold" : "text-secondary"}`}
                    title="Toggle Featured badge"
                    onClick={() => void handleToggleFeatured(product)}
                  >
                    <Sparkles size={13} />
                  </button>
                </div>
                <div className="d-flex align-items-center gap-1">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary py-0 px-2"
                    aria-label={`Edit ${product.name}`}
                    onClick={() => void openEditModal(product)}
                  >
                    <Pencil size={12} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger py-0 px-2"
                    aria-label={`Delete ${product.name}`}
                    onClick={() => setDeleteTarget({ product, archive: product.status !== "draft" })}
                  >
                    {product.status !== "draft" ? <Archive size={12} /> : <Trash2 size={12} />}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="ss-card overflow-hidden">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0 small">
              <thead className="table-light">
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Category</th>
                  <th className="text-end">Price</th>
                  <th className="text-end">Stock</th>
                  <th>Status</th>
                  <th>Featured</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div className="d-flex align-items-center gap-2">
                        <div
                          className="rounded border bg-light flex-shrink-0 d-flex align-items-center justify-content-center"
                          style={{ width: 42, height: 42 }}
                        >
                          {resolveAssetUrl(p.primaryImage) ? (
                            <img src={resolveAssetUrl(p.primaryImage)} alt="" className="w-100 h-100 object-fit-contain p-1" />
                          ) : (
                            <Package size={16} className="text-secondary" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="fw-semibold text-truncate" style={{ maxWidth: 220 }}>
                            {p.name}
                          </div>
                          <div className="text-secondary" style={{ fontSize: "0.7rem" }}>
                            {p.brand || "—"}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="font-mono-code">{p.sku}</td>
                    <td>{p.category?.name || "—"}</td>
                    <td className="text-end tabular-nums">
                      <div className="fw-bold">{formatINRFromPaise(p.pricePaise, { whole: true })}</div>
                      {p.compareAtPricePaise > p.pricePaise && (
                        <div className="text-secondary text-decoration-line-through" style={{ fontSize: "0.7rem" }}>
                          {formatINRFromPaise(p.compareAtPricePaise, { whole: true })}
                        </div>
                      )}
                    </td>
                    <td className="text-end tabular-nums">
                      <span className={p.availableStock <= 5 ? "text-danger fw-bold" : "fw-semibold"}>
                        {p.availableStock}
                      </span>
                    </td>
                    <td><StatusBadge status={p.status} /></td>
                    <td>
                      <button
                        type="button"
                        className={`btn btn-sm py-0 px-2 ${p.isFeatured ? "btn-primary" : "btn-outline-secondary"}`}
                        onClick={() => void handleToggleFeatured(p)}
                      >
                        <Sparkles size={12} /> {p.isFeatured ? "Yes" : "No"}
                      </button>
                    </td>
                    <td className="text-end">
                      <div className="d-inline-flex gap-1">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary"
                          onClick={() => void openEditModal(p)}
                        >
                          <Pencil size={13} /> Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => setDeleteTarget({ product: p, archive: p.status !== "draft" })}
                        >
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

      <Pagination
        page={pagination.page}
        totalPages={pagination.totalPages}
        total={pagination.total}
        onPageChange={(next) => setPage(next)}
      />

      {/* Create Product Modal w/ Live Card Preview */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add New Product Card"
        subtitle="Preview how the card will appear on the storefront as you fill in details."
        size="xl"
      >
        <form onSubmit={handleCreate}>
          <div className="row g-4">
            <div className="col-lg-8">
              <div className="row g-3">
                <div className="col-sm-8">
                  <label className="form-label small fw-semibold">Product Name *</label>
                  <input
                    className="form-control form-control-sm"
                    required
                    value={createForm.name}
                    onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                  />
                </div>
                <div className="col-sm-4">
                  <label className="form-label small fw-semibold">SKU *</label>
                  <input
                    className="form-control form-control-sm font-mono-code"
                    required
                    value={createForm.sku}
                    onChange={(e) => setCreateForm({ ...createForm, sku: e.target.value })}
                  />
                </div>
                <div className="col-sm-6">
                  <label className="form-label small fw-semibold">Category *</label>
                  <select
                    className="form-select form-select-sm"
                    required
                    value={createForm.categoryId}
                    onChange={(e) => setCreateForm({ ...createForm, categoryId: e.target.value })}
                  >
                    <option value="">Select category</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-sm-6">
                  <label className="form-label small fw-semibold">Brand</label>
                  <input
                    className="form-control form-control-sm"
                    value={createForm.brand}
                    onChange={(e) => setCreateForm({ ...createForm, brand: e.target.value })}
                  />
                </div>
                <div className="col-sm-4">
                  <label className="form-label small fw-semibold">Selling Price (₹) *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="form-control form-control-sm"
                    required
                    value={createForm.priceRupees}
                    onChange={(e) => setCreateForm({ ...createForm, priceRupees: e.target.value })}
                  />
                </div>
                <div className="col-sm-4">
                  <label className="form-label small fw-semibold">MRP / Compare-At (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="form-control form-control-sm"
                    value={createForm.compareAtRupees}
                    onChange={(e) => setCreateForm({ ...createForm, compareAtRupees: e.target.value })}
                  />
                </div>
                <div className="col-sm-4">
                  <label className="form-label small fw-semibold">Initial Stock</label>
                  <input
                    type="number"
                    min="0"
                    className="form-control form-control-sm"
                    value={createForm.initialStock}
                    onChange={(e) => setCreateForm({ ...createForm, initialStock: e.target.value })}
                  />
                </div>
                <div className="col-sm-4">
                  <label className="form-label small fw-semibold">Low-Stock Alert</label>
                  <input
                    type="number"
                    min="0"
                    className="form-control form-control-sm"
                    value={createForm.lowStockThreshold}
                    onChange={(e) => setCreateForm({ ...createForm, lowStockThreshold: e.target.value })}
                  />
                </div>
                <div className="col-sm-4">
                  <label className="form-label small fw-semibold">GST Rate (bps)</label>
                  <input
                    type="number"
                    min="0"
                    max="5000"
                    className="form-control form-control-sm"
                    value={createForm.taxRateBps}
                    onChange={(e) => setCreateForm({ ...createForm, taxRateBps: e.target.value })}
                  />
                </div>
                <div className="col-sm-4">
                  <label className="form-label small fw-semibold">Status</label>
                  <select
                    className="form-select form-select-sm"
                    value={createForm.status}
                    onChange={(e) => setCreateForm({ ...createForm, status: e.target.value })}
                  >
                    <option value="active">Active</option>
                    <option value="draft">Draft</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
                <div className="col-12">
                  <label className="form-label small fw-semibold">Primary Image URL (optional)</label>
                  <input
                    type="url"
                    className="form-control form-control-sm"
                    placeholder="https://..."
                    value={createForm.imageUrl}
                    onChange={(e) => setCreateForm({ ...createForm, imageUrl: e.target.value })}
                  />
                </div>
                <div className="col-12">
                  <label className="form-label small fw-semibold">Short Description</label>
                  <input
                    className="form-control form-control-sm"
                    value={createForm.shortDescription}
                    onChange={(e) => setCreateForm({ ...createForm, shortDescription: e.target.value })}
                  />
                </div>
                <div className="col-12">
                  <label className="form-label small fw-semibold">Full Description</label>
                  <textarea
                    rows={3}
                    className="form-control form-control-sm"
                    value={createForm.description}
                    onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                  />
                </div>
                <div className="col-12 d-flex flex-wrap gap-4">
                  <div className="form-check form-switch">
                    <input
                      id="create-featured"
                      type="checkbox"
                      className="form-check-input"
                      checked={createForm.isFeatured}
                      onChange={(e) => setCreateForm({ ...createForm, isFeatured: e.target.checked })}
                    />
                    <label htmlFor="create-featured" className="form-check-label small fw-semibold">
                      Featured Badge
                    </label>
                  </div>
                  <div className="form-check form-switch">
                    <input
                      id="create-active"
                      type="checkbox"
                      className="form-check-input"
                      checked={createForm.isActive}
                      onChange={(e) => setCreateForm({ ...createForm, isActive: e.target.checked })}
                    />
                    <label htmlFor="create-active" className="form-check-label small fw-semibold">
                      Available for Sale
                    </label>
                  </div>
                </div>
              </div>
            </div>

            <div className="col-lg-4">
              <div className="bg-light rounded-4 p-3 border h-100">
                <div className="small fw-bold text-uppercase text-secondary mb-2" style={{ letterSpacing: "0.05em" }}>
                  Live Card Preview
                </div>
                <div style={{ maxWidth: 280 }} className="mx-auto">
                  <ProductCard
                    product={buildPreviewProduct(createForm, createCatName)}
                    previewOnly
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="d-flex justify-content-end gap-2 mt-4 pt-3 border-top">
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setCreateOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-ss-navy btn-sm" disabled={creating}>
              {creating ? "Creating..." : "Create Product Card"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Split-Screen Live Visual Card Editor Modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit Product Card"
        subtitle={editDetail ? `SKU: ${editDetail.sku} — changes update the live storefront card preview immediately.` : "Loading..."}
        size="xl"
      >
        {editLoading || !editForm || !editDetail ? (
          <TableSkeleton rows={5} />
        ) : (
          <div className="row g-4">
            <div className="col-lg-8 d-flex flex-column gap-4">
              {/* Core Fields */}
              <form onSubmit={handleSaveEdit}>
                <h3 className="h6 fw-bold font-display mb-3">Card Content &amp; Pricing</h3>
                <div className="row g-3">
                  <div className="col-sm-8">
                    <label className="form-label small fw-semibold">Title *</label>
                    <input
                      className="form-control form-control-sm"
                      required
                      value={editForm.name}
                      onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    />
                  </div>
                  <div className="col-sm-4">
                    <label className="form-label small fw-semibold">SKU *</label>
                    <input
                      className="form-control form-control-sm font-mono-code"
                      required
                      value={editForm.sku}
                      onChange={(e) => setEditForm({ ...editForm, sku: e.target.value })}
                    />
                  </div>
                  <div className="col-sm-6">
                    <label className="form-label small fw-semibold">Category *</label>
                    <select
                      className="form-select form-select-sm"
                      required
                      value={editForm.categoryId}
                      onChange={(e) => setEditForm({ ...editForm, categoryId: e.target.value })}
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-sm-6">
                    <label className="form-label small fw-semibold">Brand</label>
                    <input
                      className="form-control form-control-sm"
                      value={editForm.brand}
                      onChange={(e) => setEditForm({ ...editForm, brand: e.target.value })}
                    />
                  </div>
                  <div className="col-sm-4">
                    <label className="form-label small fw-semibold">Selling Price (₹) *</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="form-control form-control-sm"
                      required
                      value={editForm.priceRupees}
                      onChange={(e) => setEditForm({ ...editForm, priceRupees: e.target.value })}
                    />
                  </div>
                  <div className="col-sm-4">
                    <label className="form-label small fw-semibold">MRP / Compare-At (₹)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="form-control form-control-sm"
                      value={editForm.compareAtRupees}
                      onChange={(e) => setEditForm({ ...editForm, compareAtRupees: e.target.value })}
                    />
                  </div>
                  <div className="col-sm-4">
                    <label className="form-label small fw-semibold">Status</label>
                    <select
                      className="form-select form-select-sm"
                      value={editForm.status}
                      onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                    >
                      <option value="active">Active</option>
                      <option value="draft">Draft</option>
                      <option value="archived">Archived</option>
                    </select>
                  </div>
                  <div className="col-12">
                    <label className="form-label small fw-semibold">Short Description</label>
                    <input
                      className="form-control form-control-sm"
                      value={editForm.shortDescription}
                      onChange={(e) => setEditForm({ ...editForm, shortDescription: e.target.value })}
                    />
                  </div>
                  <div className="col-12">
                    <label className="form-label small fw-semibold">Full Description</label>
                    <textarea
                      rows={3}
                      className="form-control form-control-sm"
                      value={editForm.description}
                      onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                    />
                  </div>
                  <div className="col-12 d-flex flex-wrap align-items-center justify-content-between gap-2">
                    <div className="d-flex flex-wrap gap-4">
                      <div className="form-check form-switch">
                        <input
                          id="edit-featured"
                          type="checkbox"
                          className="form-check-input"
                          checked={editForm.isFeatured}
                          onChange={(e) => setEditForm({ ...editForm, isFeatured: e.target.checked })}
                        />
                        <label htmlFor="edit-featured" className="form-check-label small fw-semibold">
                          Featured Badge
                        </label>
                      </div>
                      <div className="form-check form-switch">
                        <input
                          id="edit-active"
                          type="checkbox"
                          className="form-check-input"
                          checked={editForm.isActive}
                          onChange={(e) => setEditForm({ ...editForm, isActive: e.target.checked })}
                        />
                        <label htmlFor="edit-active" className="form-check-label small fw-semibold">
                          Available for Sale
                        </label>
                      </div>
                    </div>
                    <button type="submit" className="btn btn-ss-navy btn-sm" disabled={savingEdit}>
                      {savingEdit ? "Saving..." : "Save Card Changes"}
                    </button>
                  </div>
                </div>
              </form>

              {/* Inline Stock Adjustment */}
              <div className="border-top pt-3">
                <h3 className="h6 fw-bold font-display mb-2 d-flex align-items-center gap-2">
                  <Boxes size={16} className="text-primary" /> Quick Base Stock Adjustment
                </h3>
                {baseInventory ? (
                  <div className="row g-2 align-items-end">
                    <div className="col-6 col-sm-3">
                      <label className="form-label small mb-1">On Hand</label>
                      <input
                        type="number"
                        min="0"
                        className="form-control form-control-sm"
                        value={stockDraft}
                        onChange={(e) => setStockDraft(e.target.value)}
                      />
                    </div>
                    <div className="col-6 col-sm-3">
                      <label className="form-label small mb-1">Low Threshold</label>
                      <input
                        type="number"
                        min="0"
                        className="form-control form-control-sm"
                        value={thresholdDraft}
                        onChange={(e) => setThresholdDraft(e.target.value)}
                      />
                    </div>
                    <div className="col-6 col-sm-3 small text-secondary pb-1 tabular-nums">
                      Reserved: <strong>{baseInventory.quantityReserved}</strong>
                    </div>
                    <div className="col-6 col-sm-3">
                      <button
                        type="button"
                        className="btn btn-outline-primary btn-sm w-100"
                        disabled={savingStock}
                        onClick={handleSaveStock}
                      >
                        {savingStock ? "Updating..." : "Update Stock"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="small text-secondary mb-0">
                    Manage variant inventory from the <span className="fw-semibold">Inventory</span> page.
                  </p>
                )}
              </div>

              {/* Images */}
              <div className="border-top pt-3">
                <h3 className="h6 fw-bold font-display mb-2 d-flex align-items-center gap-2">
                  <ImagePlus size={16} className="text-primary" /> Product Images
                </h3>
                <div className="d-flex flex-wrap gap-2 mb-3">
                  {(editDetail.images || []).length === 0 ? (
                    <span className="small text-secondary">No images uploaded yet.</span>
                  ) : (
                    editDetail.images.map((img) => (
                      <div
                        key={img.id}
                        className="position-relative border rounded-3 bg-light p-1"
                        style={{ width: 78, height: 78 }}
                      >
                        <img
                          src={resolveAssetUrl(img.url)}
                          alt={img.altText || ""}
                          className="w-100 h-100 object-fit-contain"
                        />
                        {img.isPrimary && (
                          <span
                            className="badge bg-primary position-absolute bottom-0 start-0 m-1"
                            style={{ fontSize: "0.55rem" }}
                          >
                            Primary
                          </span>
                        )}
                        <button
                          type="button"
                          aria-label="Remove image"
                          onClick={() => void handleDeleteImage(img.id)}
                          className="btn btn-danger btn-sm position-absolute top-0 end-0 p-0 rounded-circle d-inline-flex align-items-center justify-content-center"
                          style={{ width: 20, height: 20 }}
                        >
                          <Trash2 size={10} />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                <div className="row g-2 align-items-end">
                  <div className="col-sm-5">
                    <label className="form-label small mb-1">Add Image by URL</label>
                    <input
                      type="url"
                      className="form-control form-control-sm"
                      placeholder="https://..."
                      value={imageUrlDraft}
                      onChange={(e) => setImageUrlDraft(e.target.value)}
                    />
                  </div>
                  <div className="col-sm-3">
                    <label className="form-label small mb-1">Alt Text</label>
                    <input
                      className="form-control form-control-sm"
                      value={imageAltDraft}
                      onChange={(e) => setImageAltDraft(e.target.value)}
                    />
                  </div>
                  <div className="col-sm-4 d-flex gap-2">
                    <button
                      type="button"
                      className="btn btn-outline-primary btn-sm flex-grow-1"
                      disabled={uploadingImg || !imageUrlDraft.trim()}
                      onClick={handleAddImageUrl}
                    >
                      Add URL
                    </button>
                    <label className="btn btn-ss-navy btn-sm mb-0 d-inline-flex align-items-center gap-1" style={{ cursor: "pointer" }}>
                      <Upload size={13} /> File
                      <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={handleUploadFile} disabled={uploadingImg} />
                    </label>
                  </div>
                  <div className="col-12">
                    <div className="form-check">
                      <input
                        id="img-primary-flag"
                        type="checkbox"
                        className="form-check-input"
                        checked={imagePrimaryDraft}
                        onChange={(e) => setImagePrimaryDraft(e.target.checked)}
                      />
                      <label htmlFor="img-primary-flag" className="form-check-label small text-secondary">
                        Mark uploaded image as primary card image
                      </label>
                    </div>
                  </div>
                </div>
              </div>

              {/* Variants */}
              <div className="border-top pt-3">
                <h3 className="h6 fw-bold font-display mb-2">Variants ({(editDetail.variants || []).length})</h3>
                {(editDetail.variants || []).length > 0 && (
                  <div className="table-responsive mb-3">
                    <table className="table table-sm align-middle small mb-0">
                      <thead className="table-light">
                        <tr>
                          <th>Title</th>
                          <th>SKU</th>
                          <th className="text-end">Price</th>
                          <th className="text-end">Stock</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {editDetail.variants.map((v) => (
                          <tr key={v.id}>
                            <td className="fw-semibold">{v.title}</td>
                            <td className="font-mono-code">{v.sku}</td>
                            <td className="text-end tabular-nums">{formatINRFromPaise(v.pricePaise, { whole: true })}</td>
                            <td className="text-end tabular-nums">{v.availableStock ?? 0}</td>
                            <td className="text-end">
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger py-0 px-2"
                                onClick={() => void handleDeleteVariant(v.id)}
                              >
                                <Trash2 size={12} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <form onSubmit={handleAddVariant} className="row g-2 align-items-end">
                  <div className="col-6 col-sm-3">
                    <label className="form-label small mb-1">Variant Title *</label>
                    <input
                      className="form-control form-control-sm"
                      placeholder="e.g. Black / 128GB"
                      required
                      value={variantForm.title}
                      onChange={(e) => setVariantForm({ ...variantForm, title: e.target.value })}
                    />
                  </div>
                  <div className="col-6 col-sm-3">
                    <label className="form-label small mb-1">SKU *</label>
                    <input
                      className="form-control form-control-sm font-mono-code"
                      required
                      value={variantForm.sku}
                      onChange={(e) => setVariantForm({ ...variantForm, sku: e.target.value })}
                    />
                  </div>
                  <div className="col-4 col-sm-2">
                    <label className="form-label small mb-1">Price (₹) *</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="form-control form-control-sm"
                      required
                      value={variantForm.priceRupees}
                      onChange={(e) => setVariantForm({ ...variantForm, priceRupees: e.target.value })}
                    />
                  </div>
                  <div className="col-4 col-sm-2">
                    <label className="form-label small mb-1">Stock</label>
                    <input
                      type="number"
                      min="0"
                      className="form-control form-control-sm"
                      value={variantForm.initialStock}
                      onChange={(e) => setVariantForm({ ...variantForm, initialStock: e.target.value })}
                    />
                  </div>
                  <div className="col-4 col-sm-2">
                    <button type="submit" className="btn btn-outline-primary btn-sm w-100" disabled={savingVariant}>
                      {savingVariant ? "..." : "Add"}
                    </button>
                  </div>
                </form>
              </div>
            </div>

            {/* Live Storefront Card Preview */}
            <div className="col-lg-4">
              <div className="bg-light rounded-4 p-3 border position-sticky top-0">
                <div className="small fw-bold text-uppercase text-secondary mb-2" style={{ letterSpacing: "0.05em" }}>
                  Live Card Preview
                </div>
                <div style={{ maxWidth: 280 }} className="mx-auto">
                  <ProductCard
                    product={buildPreviewProduct(
                      { ...editForm, stock: Number(stockDraft || editDetail.availableStock || 0) },
                      editCatName,
                      primaryEditImg
                    )}
                    previewOnly
                  />
                </div>
                <p className="text-secondary text-center mb-0 mt-3" style={{ fontSize: "0.72rem" }}>
                  Reflects discount badge, featured pill, savings text, low-stock meter, and price live.
                </p>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete / Archive Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title={deleteTarget?.archive ? "Archive Product Card?" : "Delete Product Card?"}
        description={
          deleteTarget
            ? deleteTarget.archive
              ? `Archive "${deleteTarget.product.name}"? It will be hidden from the storefront while preserving historical order records.`
              : `Permanently delete draft product "${deleteTarget.product.name}"?`
            : ""
        }
        confirmLabel={deleteTarget?.archive ? "Archive" : "Delete"}
      />
    </div>
  );
}
