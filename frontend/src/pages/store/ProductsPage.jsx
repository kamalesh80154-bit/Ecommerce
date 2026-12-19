import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ProductCard } from "../../components/store/ProductCard";
import { EmptyState, Pagination, ProductCardSkeleton } from "../../components/common/UI";
import { useAuth } from "../../context/AuthContext";
import { categoriesApi, productsApi } from "../../services/api";

const QuickViewModal = lazy(() =>
  import("../../components/store/QuickViewModal").then((m) => ({ default: m.QuickViewModal }))
);

export function ProductsPage() {
  const { slug: routeCategorySlug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAdmin } = useAuth();
  const navigate = useNavigate();

  const [categories, setCategories] = useState([]);
  const [activeCategory, setActiveCategory] = useState(null);
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [knownBrands, setKnownBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [quickViewSlug, setQuickViewSlug] = useState(null);

  const page = Number(searchParams.get("page")) || 1;
  const search = searchParams.get("search") || "";
  const category = routeCategorySlug || searchParams.get("category") || "";
  const brand = searchParams.get("brand") || "";
  const minPrice = searchParams.get("minPrice") || "";
  const maxPrice = searchParams.get("maxPrice") || "";
  const inStock = searchParams.get("inStock") || "";
  const featured = searchParams.get("featured") || "";
  const sort = searchParams.get("sort") || "newest";

  const [searchDraft, setSearchDraft] = useState(search);
  const [minDraft, setMinDraft] = useState(minPrice);
  const [maxDraft, setMaxDraft] = useState(maxPrice);

  useEffect(() => setSearchDraft(search), [search]);
  useEffect(() => setMinDraft(minPrice), [minPrice]);
  useEffect(() => setMaxDraft(maxPrice), [maxPrice]);

  useEffect(() => {
    let active = true;
    categoriesApi.list({ limit: 50 }).then((r) => active && setCategories(r.data)).catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (loading || knownBrands.length > 0) return;
    if (pagination && products.length >= pagination.total && products.length > 0) {
      setKnownBrands(Array.from(new Set(products.map((p) => p.brand).filter(Boolean))).sort());
      return;
    }
    let active = true;
    productsApi
      .list({ limit: 50, sort: "featured" })
      .then((r) => {
        if (!active) return;
        setKnownBrands(Array.from(new Set((r.data || []).map((p) => p.brand).filter(Boolean))).sort());
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [loading, knownBrands.length, pagination, products]);

  const handleAdminEdit = useCallback(() => navigate("/admin/products"), [navigate]);
  const adminEditHandler = isAdmin ? handleAdminEdit : undefined;
  const handleCloseQuickView = useCallback(() => setQuickViewSlug(null), []);

  useEffect(() => {
    if (!routeCategorySlug) {
      setActiveCategory(null);
      return;
    }
    const found = categories.find((c) => c.slug === routeCategorySlug || c.id === routeCategorySlug);
    if (found) {
      setActiveCategory(found);
      return;
    }
    categoriesApi
      .detail(routeCategorySlug)
      .then((r) => setActiveCategory(r.data))
      .catch(() => setActiveCategory(null));
  }, [routeCategorySlug, categories]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    productsApi
      .list(
        {
          page,
          limit: 12,
          sort,
          search: search || undefined,
          category: category || undefined,
          brand: brand || undefined,
          minPrice: minPrice ? Number(minPrice) : undefined,
          maxPrice: maxPrice ? Number(maxPrice) : undefined,
          inStock: inStock === "true" ? true : inStock === "false" ? false : undefined,
          featured: featured === "true" ? true : undefined,
        },
        controller.signal
      )
      .then((res) => {
        setProducts(res.data);
        setPagination(res.pagination || null);
      })
      .catch((err) => {
        if (err?.code === "ERR_CANCELED") return;
        setError(err?.message || "Could not load products");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [page, search, category, brand, minPrice, maxPrice, inStock, featured, sort]);

  const updateParams = (updates, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    if (resetPage) next.delete("page");
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    setSearchParams(next);
  };

  const clearAll = () => {
    setSearchDraft("");
    setMinDraft("");
    setMaxDraft("");
    setSearchParams({});
  };

  const activeCount = useMemo(
    () =>
      [search, !routeCategorySlug ? category : "", brand, minPrice || maxPrice, inStock, featured].filter(
        Boolean
      ).length,
    [search, routeCategorySlug, category, brand, minPrice, maxPrice, inStock, featured]
  );

  const FilterControls = (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex justify-content-between align-items-center border-bottom pb-2">
        <span className="small fw-bold text-uppercase">Filters</span>
        {activeCount > 0 && (
          <button type="button" className="btn btn-link btn-sm p-0 text-decoration-none fw-bold" onClick={clearAll}>
            Clear All
          </button>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          updateParams({ search: searchDraft.trim() || null });
        }}
      >
        <div className="input-group input-group-sm">
          <input
            type="search"
            className="form-control"
            placeholder="Keyword or SKU..."
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
          />
          <button type="submit" className="btn btn-outline-secondary" aria-label="Apply search">
            <Search size={14} />
          </button>
        </div>
      </form>

      <div>
        <div className="small fw-bold text-uppercase mb-2">Category</div>
        <div className="list-group list-group-flush">
          <Link
            to="/products"
            className={`list-group-item list-group-item-action py-1 px-2 border-0 rounded small ${
              !category ? "active fw-semibold" : ""
            }`}
          >
            All Products
          </Link>
          {categories.map((cat) => {
            const isAct = category === cat.slug || category === cat.id;
            return (
              <Link
                key={cat.id}
                to={`/category/${cat.slug}`}
                className={`list-group-item list-group-item-action py-1 px-2 border-0 rounded small d-flex justify-content-between ${
                  isAct ? "active fw-semibold" : ""
                }`}
              >
                <span className="text-truncate">{cat.name}</span>
                {typeof cat.productCount === "number" && (
                  <span className="tabular-nums opacity-75">{cat.productCount}</span>
                )}
              </Link>
            );
          })}
        </div>
      </div>

      <div>
        <div className="small fw-bold text-uppercase mb-2">Price Range (₹)</div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateParams({ minPrice: minDraft || null, maxPrice: maxDraft || null });
          }}
        >
          <div className="row g-2 mb-2">
            <div className="col-6">
              <input
                type="number"
                min="0"
                className="form-control form-control-sm"
                placeholder="Min"
                value={minDraft}
                onChange={(e) => setMinDraft(e.target.value)}
              />
            </div>
            <div className="col-6">
              <input
                type="number"
                min="0"
                className="form-control form-control-sm"
                placeholder="Max"
                value={maxDraft}
                onChange={(e) => setMaxDraft(e.target.value)}
              />
            </div>
          </div>
          <button type="submit" className="btn btn-outline-primary btn-sm w-100">
            Apply Price
          </button>
        </form>
      </div>

      {knownBrands.length > 0 && (
        <div>
          <div className="small fw-bold text-uppercase mb-2">Brand</div>
          <select
            className="form-select form-select-sm"
            aria-label="Filter by brand"
            value={brand}
            onChange={(e) => updateParams({ brand: e.target.value || null })}
          >
            <option value="">All Brands</option>
            {knownBrands.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
        </div>
      )}

      <div className="border-top pt-3 d-flex flex-column gap-2">
        <div className="form-check">
          <input
            id="fltInStock"
            type="checkbox"
            className="form-check-input"
            checked={inStock === "true"}
            onChange={(e) => updateParams({ inStock: e.target.checked ? "true" : null })}
          />
          <label htmlFor="fltInStock" className="form-check-label small">In stock only</label>
        </div>
        <div className="form-check">
          <input
            id="fltFeatured"
            type="checkbox"
            className="form-check-input"
            checked={featured === "true"}
            onChange={(e) => updateParams({ featured: e.target.checked ? "true" : null })}
          />
          <label htmlFor="fltFeatured" className="form-check-label small">Featured only</label>
        </div>
      </div>
    </div>
  );

  return (
    <div className="container-xl py-4 ss-fade-in">
      <nav aria-label="breadcrumb" className="mb-3">
        <ol className="breadcrumb small mb-0">
          <li className="breadcrumb-item"><Link to="/">Home</Link></li>
          <li className={`breadcrumb-item ${!activeCategory ? "active" : ""}`}>
            {activeCategory ? <Link to="/products">Products</Link> : "Products"}
          </li>
          {activeCategory && <li className="breadcrumb-item active">{activeCategory.name}</li>}
        </ol>
      </nav>

      <div className="row g-3 g-lg-4">
        <aside className="col-lg-3 d-none d-lg-block">
          <div className="ss-card p-3 sticky-top" style={{ top: 120 }}>
            {FilterControls}
          </div>
        </aside>

        <div className="col-lg-9">
          <div className="ss-card p-3 mb-3">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
              <div>
                <h1 className="h5 fw-extrabold font-display mb-0">
                  {activeCategory
                    ? activeCategory.name
                    : search
                      ? `Results for "${search}"`
                      : featured === "true"
                        ? "Featured Products"
                        : "All Products"}
                </h1>
                {pagination && !loading && (
                  <div className="small text-secondary tabular-nums">
                    Showing {products.length} of {pagination.total} items
                  </div>
                )}
              </div>

              <div className="d-flex align-items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(true)}
                  className="btn btn-outline-secondary btn-sm d-lg-none d-inline-flex align-items-center gap-1"
                >
                  <SlidersHorizontal size={14} /> Filters
                  {activeCount > 0 && <span className="badge bg-primary">{activeCount}</span>}
                </button>

                <select
                  className="form-select form-select-sm fw-semibold"
                  style={{ width: 185 }}
                  aria-label="Sort products"
                  value={sort}
                  onChange={(e) => updateParams({ sort: e.target.value })}
                >
                  <option value="newest">Sort: Newest</option>
                  <option value="featured">Sort: Featured</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="rating_desc">Rating: High to Low</option>
                  <option value="name_asc">Name: A to Z</option>
                </select>
              </div>
            </div>
          </div>

          {error ? (
            <div className="alert alert-danger rounded-4">{error}</div>
          ) : loading ? (
            <div className="row row-cols-2 row-cols-md-3 g-3" style={{ minHeight: 820 }}>
              {Array.from({ length: 12 }).map((_, i) => (
                <div className="col" key={i}><ProductCardSkeleton /></div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <EmptyState
              icon={<Search size={28} />}
              title="No matching products found"
              description="Try clearing a filter or searching with another term."
              action={<button type="button" className="btn btn-ss-navy btn-sm" onClick={clearAll}>Reset Filters</button>}
            />
          ) : (
            <>
              <div className="row row-cols-2 row-cols-md-3 g-3" style={{ minHeight: 820 }}>
                {products.map((p, idx) => (
                  <div className="col" key={p.id}>
                    <ProductCard
                      product={p}
                      priority={idx < 3}
                      onQuickView={setQuickViewSlug}
                      onEdit={adminEditHandler}
                    />
                  </div>
                ))}
              </div>
              {pagination && (
                <div className="ss-card p-3 mt-3">
                  <Pagination
                    page={pagination.page}
                    totalPages={pagination.totalPages}
                    total={pagination.total}
                    onPageChange={(next) => {
                      updateParams({ page: String(next) }, false);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                  />
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {mobileFiltersOpen && (
        <div
          className="ss-drawer-backdrop d-lg-none"
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileFiltersOpen(false);
          }}
        >
          <aside className="ss-drawer-panel bg-white" style={{ maxWidth: 320 }}>
            <div className="bg-ss-navy text-white px-4 py-3 d-flex justify-content-between align-items-center">
              <strong className="small">Filter Products</strong>
              <button type="button" className="btn btn-sm p-0 text-white border-0" onClick={() => setMobileFiltersOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="flex-grow-1 overflow-auto p-3">{FilterControls}</div>
          </aside>
        </div>
      )}

      {quickViewSlug && (
        <Suspense fallback={null}>
          <QuickViewModal slugOrId={quickViewSlug} onClose={handleCloseQuickView} />
        </Suspense>
      )}
    </div>
  );
}
