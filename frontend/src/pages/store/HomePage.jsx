import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Flame,
  Headphones,
  Laptop,
  Package,
  RefreshCw,
  ShoppingBag,
  WifiOff,
  Zap,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { ProductCard } from "../../components/store/ProductCard";
import { ProductCardSkeleton } from "../../components/common/UI";
import { useAuth } from "../../context/AuthContext";
import { categoriesApi, productsApi } from "../../services/api";
import {
  buildImageSrcSet,
  discountPercent,
  getRecentlyViewed,
  optimizeImageUrl,
} from "../../utils/format";

const QuickViewModal = lazy(() =>
  import("../../components/store/QuickViewModal").then((m) => ({ default: m.QuickViewModal }))
);

export function HomePage() {
  const { isAdmin } = useAuth();
  const navigate = useNavigate();

  const [categories, setCategories] = useState([]);
  const [featured, setFeatured] = useState([]);
  const [latest, setLatest] = useState([]);
  const [topRated, setTopRated] = useState([]);
  const [allCatalog, setAllCatalog] = useState([]);
  const [recentlyViewed, setRecentlyViewed] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [slideIdx, setSlideIdx] = useState(0);
  const [quickViewSlug, setQuickViewSlug] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // Fetch categories + primary catalog slice in just 2 requests instead of 5 redundant calls.
      const [catRes, allRes] = await Promise.all([
        categoriesApi.list({ limit: 50 }),
        productsApi.list({ limit: 50, sort: "featured" }),
      ]);
      const catalog = allRes.data || [];
      const total = allRes.pagination?.total ?? catalog.length;
      setCategories((catRes.data || []).slice(0, 12));
      setAllCatalog(catalog);

      if (total <= catalog.length) {
        setFeatured(catalog.filter((p) => p.isFeatured && p.inStock).slice(0, 8));
        setLatest(
          [...catalog]
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
            .slice(0, 8)
        );
        setTopRated(
          [...catalog]
            .sort((a, b) => b.avgRating - a.avgRating || b.reviewCount - a.reviewCount)
            .slice(0, 8)
        );
      } else {
        // Large catalog (>50 items): fetch exact server-sorted slices
        const [featRes, newRes, topRes] = await Promise.all([
          productsApi.featured(8),
          productsApi.list({ limit: 8, sort: "newest" }),
          productsApi.list({ limit: 8, sort: "rating_desc" }),
        ]);
        setFeatured(featRes.data || []);
        setLatest(newRes.data || []);
        setTopRated(topRes.data || []);
      }
    } catch (err) {
      setError(err?.message || "Failed to connect to backend API");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void loadData();
    const recentSlugs = getRecentlyViewed().slice(0, 4);
    if (recentSlugs.length > 0) {
      Promise.allSettled(recentSlugs.map((s) => productsApi.detail(s))).then((results) => {
        if (!active) return;
        setRecentlyViewed(results.filter((r) => r.status === "fulfilled").map((r) => r.value.data));
      });
    }
    return () => {
      active = false;
    };
  }, [loadData]);

  const deals = useMemo(
    () =>
      allCatalog
        .filter((p) => p.compareAtPricePaise && p.compareAtPricePaise > p.pricePaise && p.inStock)
        .sort(
          (a, b) =>
            discountPercent(b.pricePaise, b.compareAtPricePaise) -
            discountPercent(a.pricePaise, a.compareAtPricePaise)
        ),
    [allCatalog]
  );

  const catImgMap = useMemo(() => {
    const map = new Map();
    for (const p of allCatalog) {
      if (p.category?.slug && p.primaryImage && !map.has(p.category.slug)) {
        map.set(p.category.slug, p.primaryImage);
      }
    }
    return map;
  }, [allCatalog]);

  const slides = useMemo(() => {
    const topDeal = deals[0];
    const firstCat = categories[0];
    return [
      {
        id: "deals",
        tag: "TODAY'S DEALS",
        title: topDeal
          ? `Up to ${discountPercent(topDeal.pricePaise, topDeal.compareAtPricePaise)}% Off Everyday Essentials`
          : "Shop Verified Deals in INR",
        subtitle:
          "Direct store pricing, live inventory availability, and free standard shipping on orders ₹999+.",
        cta: "Shop Deals",
        to: "/products?sort=price_asc",
        bg: "linear-gradient(115deg, #0e223d 0%, #19355c 55%, #1d4ed8 100%)",
        image: optimizeImageUrl(topDeal?.primaryImage || featured[0]?.primaryImage, 440, 75),
        imageSrcSet: buildImageSrcSet(topDeal?.primaryImage || featured[0]?.primaryImage, [240, 440], 75),
      },
      {
        id: "featured",
        tag: "FEATURED COLLECTION",
        title: "Editor's Top Picks",
        subtitle: "Audio, ergonomic desk setups, organic cotton essentials, and weatherproof travel gear.",
        cta: "Explore Featured",
        to: "/products?featured=true",
        bg: "linear-gradient(115deg, #0f172a 0%, #1e293b 50%, #0f766e 100%)",
        image: optimizeImageUrl(featured[1]?.primaryImage || featured[0]?.primaryImage, 440, 75),
        imageSrcSet: buildImageSrcSet(featured[1]?.primaryImage || featured[0]?.primaryImage, [240, 440], 75),
      },
      {
        id: "latest",
        tag: firstCat ? firstCat.name.toUpperCase() : "NEW ARRIVALS",
        title: firstCat ? `Upgrade Your ${firstCat.name}` : "Just Arrived",
        subtitle: firstCat?.description || "Freshly stocked items with transparent GST invoices.",
        cta: firstCat ? `Shop ${firstCat.name}` : "Browse Latest",
        to: firstCat ? `/category/${firstCat.slug}` : "/products?sort=newest",
        bg: "linear-gradient(115deg, #451a03 0%, #9a3412 55%, #ea580c 100%)",
        image: optimizeImageUrl(
          (firstCat && catImgMap.get(firstCat.slug)) || latest[0]?.primaryImage,
          440,
          75
        ),
        imageSrcSet: buildImageSrcSet(
          (firstCat && catImgMap.get(firstCat.slug)) || latest[0]?.primaryImage,
          [240, 440],
          75
        ),
      },
    ];
  }, [deals, categories, featured, latest, catImgMap]);

  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => {
      if (!document.hidden) setSlideIdx((i) => (i + 1) % slides.length);
    }, 6500);
    return () => window.clearInterval(t);
  }, [slides.length]);

  const activeSlide = slides[slideIdx];
  const handleAdminEdit = useCallback(() => navigate("/admin/products"), [navigate]);
  const adminEditHandler = isAdmin ? handleAdminEdit : undefined;
  const handleCloseQuickView = useCallback(() => setQuickViewSlug(null), []);

  return (
    <div className="container-xl py-3 py-md-4 ss-fade-in">
      {/* Category Quick Strip */}
      <section className="ss-card p-3 mb-3 mb-md-4" aria-label="Product categories">
        <div className="ss-dept-strip d-flex align-items-center justify-content-between gap-3">
          {loading
            ? Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="text-center flex-shrink-0" style={{ width: 84 }}>
                  <div className="ss-skeleton rounded-circle mx-auto mb-2" style={{ width: 58, height: 58 }} />
                  <div className="ss-skeleton mx-auto" style={{ height: 10, width: 64 }} />
                </div>
              ))
            : categories.map((cat) => {
                const rawImg = cat.imageUrl || catImgMap.get(cat.slug);
                const img = optimizeImageUrl(rawImg, 120, 70);
                return (
                  <Link
                    key={cat.id}
                    to={`/category/${cat.slug}`}
                    className="text-decoration-none text-dark text-center flex-shrink-0"
                    style={{ width: 88 }}
                  >
                    <div
                      className="rounded-circle border bg-light mx-auto mb-1 d-flex align-items-center justify-content-center overflow-hidden"
                      style={{ width: 60, height: 60 }}
                    >
                      {img ? (
                        <img
                          src={img}
                          srcSet={buildImageSrcSet(rawImg, [60, 120], 70)}
                          sizes="60px"
                          alt={cat.name}
                          width={58}
                          height={58}
                          loading="eager"
                          decoding="async"
                          className="w-100 h-100 object-fit-cover"
                        />
                      ) : (
                        <Package size={22} className="text-secondary" />
                      )}
                    </div>
                    <div className="fw-semibold ss-line-clamp-2 lh-sm" style={{ fontSize: "0.72rem" }}>
                      {cat.name}
                    </div>
                  </Link>
                );
              })}
        </div>
      </section>

      {/* Promotional Hero Banner Carousel */}
      <section className="position-relative mb-4" aria-label="Featured promotions">
        <div
          className="ss-hero-slide p-4 p-md-5 shadow-sm row g-4 align-items-center mx-0"
          style={{ background: activeSlide.bg }}
        >
          <div className="col-md-7">
            <span
              className="badge fw-bold text-uppercase mb-3 d-inline-flex align-items-center gap-1"
              style={{ backgroundColor: "#f59e0b", color: "#0e223d", fontSize: "0.68rem" }}
            >
              <Zap size={12} /> {activeSlide.tag}
            </span>
            <h1 className="font-display fw-extrabold display-6 lh-sm mb-2">{activeSlide.title}</h1>
            <p className="text-white-50 mb-4" style={{ maxWidth: 520, fontSize: "0.92rem" }}>
              {activeSlide.subtitle}
            </p>
            <div className="d-flex flex-wrap gap-2">
              <Link to={activeSlide.to} className="btn btn-ss-amber d-inline-flex align-items-center gap-2 px-4">
                {activeSlide.cta} <ArrowRight size={16} />
              </Link>
              <Link to="/products" className="btn btn-outline-light px-4">
                Browse All
              </Link>
            </div>
          </div>

          <div className="col-md-5 d-none d-md-flex justify-content-center">
            <div
              className="bg-white rounded-4 p-3 shadow-lg d-flex align-items-center justify-content-center"
              style={{ width: 240, height: 240 }}
            >
              {activeSlide.image ? (
                <img
                  src={activeSlide.image}
                  srcSet={activeSlide.imageSrcSet}
                  sizes="220px"
                  alt={activeSlide.title}
                  width={216}
                  height={216}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  className="img-fluid"
                  style={{ maxHeight: "100%", objectFit: "contain" }}
                />
              ) : (
                <Package size={64} className="text-secondary" />
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          aria-label="Previous slide"
          onClick={() => setSlideIdx((i) => (i - 1 + slides.length) % slides.length)}
          className="btn btn-light rounded-circle shadow position-absolute top-50 start-0 translate-middle-y ms-2 p-2"
        >
          <ChevronLeft size={18} />
        </button>
        <button
          type="button"
          aria-label="Next slide"
          onClick={() => setSlideIdx((i) => (i + 1) % slides.length)}
          className="btn btn-light rounded-circle shadow position-absolute top-50 end-0 translate-middle-y me-2 p-2"
        >
          <ChevronRight size={18} />
        </button>

        <div className="position-absolute bottom-0 start-50 translate-middle-x mb-3 d-flex gap-2">
          {slides.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              aria-label={`Slide ${idx + 1}`}
              onClick={() => setSlideIdx(idx)}
              className="btn p-0 border-0 rounded-pill"
              style={{
                height: 8,
                width: idx === slideIdx ? 24 : 8,
                backgroundColor: idx === slideIdx ? "#f59e0b" : "rgba(255,255,255,0.55)",
                transition: "all 0.2s",
              }}
            />
          ))}
        </div>
      </section>

      {/* Honest Backend Connection Banner */}
      {error && (
        <div className="alert alert-warning d-flex flex-wrap align-items-start justify-content-between gap-3 rounded-4 border-warning mb-4">
          <div className="d-flex align-items-start gap-2">
            <WifiOff size={20} className="mt-1 flex-shrink-0" />
            <div>
              <div className="fw-bold">Backend API is not connected yet</div>
              <div className="small">{error}</div>
              <div className="font-mono-code mt-1" style={{ fontSize: "0.72rem" }}>
                Update <strong>DB_PASSWORD</strong> in <strong>backend/backend/.env</strong>, then run{" "}
                <code>npm run migrate; npm run seed; npm run dev</code>.
              </div>
            </div>
          </div>
          <button type="button" onClick={loadData} className="btn btn-ss-navy btn-sm d-inline-flex align-items-center gap-1">
            <RefreshCw size={14} /> Retry
          </button>
        </div>
      )}

      {/* Today's Deals */}
      <section className="ss-card p-3 p-md-4 mb-4">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
          <div className="d-flex align-items-center gap-2">
            <span
              className="rounded-3 d-inline-flex align-items-center justify-content-center"
              style={{ width: 34, height: 34, backgroundColor: "#fef2f2", color: "#dc2626" }}
            >
              <Flame size={18} />
            </span>
            <div>
              <h2 className="h5 fw-extrabold font-display mb-0">Today&apos;s Deals</h2>
              <div className="text-secondary" style={{ fontSize: "0.72rem" }}>
                Real markdown prices vs catalog MRP
              </div>
            </div>
          </div>
          <Link to="/products?sort=price_asc" className="btn btn-primary btn-sm fw-bold">
            View All →
          </Link>
        </div>

        <div className="row row-cols-2 row-cols-md-3 row-cols-lg-4 g-3">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => (
                <div className="col" key={i}><ProductCardSkeleton /></div>
              ))
            : (deals.length > 0 ? deals : featured).slice(0, 4).map((p, idx) => (
                <div className="col" key={p.id}>
                  <ProductCard
                    product={p}
                    priority={idx < 4}
                    onQuickView={setQuickViewSlug}
                    onEdit={adminEditHandler}
                  />
                </div>
              ))}
        </div>
      </section>

      {/* 3-Column Promo Banners */}
      <section className="row g-3 mb-4">
        <div className="col-md-4">
          <Link
            to="/category/audio-wearables"
            className="d-flex align-items-center justify-content-between p-4 rounded-4 text-white text-decoration-none h-100"
            style={{ background: "linear-gradient(135deg, #0e223d, #1e3a8a)" }}
          >
            <div>
              <div className="text-warning fw-bold text-uppercase" style={{ fontSize: "0.68rem" }}>Audio Tech</div>
              <div className="h5 fw-extrabold font-display mb-1">Audio &amp; Wearables</div>
              <div className="small text-white-50">Headphones, earbuds &amp; smartwatches</div>
            </div>
            <Headphones size={44} className="opacity-25 flex-shrink-0" />
          </Link>
        </div>
        <div className="col-md-4">
          <Link
            to="/category/electronics-workspaces"
            className="d-flex align-items-center justify-content-between p-4 rounded-4 text-white text-decoration-none h-100"
            style={{ background: "linear-gradient(135deg, #134e4a, #0f766e)" }}
          >
            <div>
              <div className="fw-bold text-uppercase" style={{ fontSize: "0.68rem", color: "#99f6e4" }}>Desk Setup</div>
              <div className="h5 fw-extrabold font-display mb-1">Workspaces</div>
              <div className="small text-white-50">Keyboards, hubs &amp; 2K webcams</div>
            </div>
            <Laptop size={44} className="opacity-25 flex-shrink-0" />
          </Link>
        </div>
        <div className="col-md-4">
          <Link
            to="/products?maxPrice=2000&sort=price_asc"
            className="d-flex align-items-center justify-content-between p-4 rounded-4 text-white text-decoration-none h-100"
            style={{ background: "linear-gradient(135deg, #9a3412, #ea580c)" }}
          >
            <div>
              <div className="text-warning fw-bold text-uppercase" style={{ fontSize: "0.68rem" }}>Value Picks</div>
              <div className="h5 fw-extrabold font-display mb-1">Under ₹2,000</div>
              <div className="small text-white-50">Everyday home, travel &amp; fitness</div>
            </div>
            <ShoppingBag size={44} className="opacity-25 flex-shrink-0" />
          </Link>
        </div>
      </section>

      {/* Featured Products */}
      <section className="ss-card ss-cv-auto p-3 p-md-4 mb-4">
        <div className="d-flex align-items-center justify-content-between mb-3">
          <div>
            <h2 className="h5 fw-extrabold font-display mb-0">Featured Products</h2>
            <div className="text-secondary" style={{ fontSize: "0.72rem" }}>Handpicked essentials from our store</div>
          </div>
          <Link to="/products?featured=true" className="small fw-bold text-decoration-none">See all →</Link>
        </div>
        <div className="row row-cols-2 row-cols-md-3 row-cols-lg-4 g-3">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => (
                <div className="col" key={i}><ProductCardSkeleton /></div>
              ))
            : featured.slice(0, 4).map((p) => (
                <div className="col" key={p.id}>
                  <ProductCard product={p} onQuickView={setQuickViewSlug} onEdit={adminEditHandler} />
                </div>
              ))}
        </div>
      </section>

      {/* Latest Products */}
      <section className="ss-card ss-cv-auto p-3 p-md-4 mb-4">
        <div className="d-flex align-items-center justify-content-between mb-3">
          <div>
            <h2 className="h5 fw-extrabold font-display mb-0">Latest Products</h2>
            <div className="text-secondary" style={{ fontSize: "0.72rem" }}>Newest arrivals in stock</div>
          </div>
          <Link to="/products?sort=newest" className="small fw-bold text-decoration-none">View newest →</Link>
        </div>
        <div className="row row-cols-2 row-cols-md-3 row-cols-lg-4 g-3">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => (
                <div className="col" key={i}><ProductCardSkeleton /></div>
              ))
            : latest.slice(0, 8).map((p) => (
                <div className="col" key={p.id}>
                  <ProductCard product={p} onQuickView={setQuickViewSlug} onEdit={adminEditHandler} />
                </div>
              ))}
        </div>
      </section>

      {/* Best Selling / Top Rated */}
      {topRated.length > 0 && (
        <section className="ss-card ss-cv-auto p-3 p-md-4 mb-4">
          <div className="d-flex align-items-center justify-content-between mb-3">
            <div>
              <h2 className="h5 fw-extrabold font-display mb-0">Top Rated Favorites</h2>
              <div className="text-secondary" style={{ fontSize: "0.72rem" }}>Highest-rated by verified shoppers</div>
            </div>
            <Link to="/products?sort=rating_desc" className="small fw-bold text-decoration-none">Explore →</Link>
          </div>
          <div className="row row-cols-2 row-cols-md-3 row-cols-lg-4 g-3">
            {topRated.slice(0, 4).map((p) => (
              <div className="col" key={p.id}>
                <ProductCard product={p} onQuickView={setQuickViewSlug} onEdit={adminEditHandler} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Recently Viewed */}
      {recentlyViewed.length > 0 && (
        <section className="ss-card ss-cv-auto p-3 p-md-4">
          <h2 className="h5 fw-extrabold font-display mb-3">Recently Viewed</h2>
          <div className="row row-cols-2 row-cols-md-3 row-cols-lg-4 g-3">
            {recentlyViewed.map((p) => (
              <div className="col" key={p.id}>
                <ProductCard
                  product={{
                    ...p,
                    primaryImage: p.images?.[0]?.url || null,
                    variantCount: p.variants?.length || 0,
                  }}
                  onQuickView={setQuickViewSlug}
                  onEdit={adminEditHandler}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {quickViewSlug && (
        <Suspense fallback={null}>
          <QuickViewModal slugOrId={quickViewSlug} onClose={handleCloseQuickView} />
        </Suspense>
      )}
    </div>
  );
}
