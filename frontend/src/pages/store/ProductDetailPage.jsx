import { useCallback, useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Edit3,
  Heart,
  Lock,
  MapPin,
  Minus,
  Package,
  Plus,
  RotateCcw,
  ShoppingCart,
  Trash2,
  Truck,
  Zap,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ProductCard } from "../../components/store/ProductCard";
import {
  ConfirmDialog,
  EmptyState,
  PageLoader,
  Pagination,
  RatingStars,
  StarRatingInput,
} from "../../components/common/UI";
import { useAuth } from "../../context/AuthContext";
import { useCart } from "../../context/CartContext";
import { useToast } from "../../context/ToastContext";
import { useWishlist } from "../../context/WishlistContext";
import { productsApi, shippingApi } from "../../services/api";
import { getErrorMessage } from "../../services/apiClient";
import {
  buildImageSrcSet,
  discountPercent,
  formatDate,
  formatINRFromPaise,
  optimizeImageUrl,
  recordRecentlyViewed,
} from "../../utils/format";

export function ProductDetailPage() {
  const { idOrSlug } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated, isAdmin } = useAuth();
  const { addItem, updating } = useCart();
  const { isInWishlist, toggleWishlist } = useWishlist();
  const toast = useToast();

  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [zoomOrigin, setZoomOrigin] = useState(null);
  const [selectedVariantId, setSelectedVariantId] = useState(null);
  const [quantity, setQuantity] = useState(1);

  // PIN Delivery Estimator
  const [pinCode, setPinCode] = useState("");
  const [pinQuote, setPinQuote] = useState(null);
  const [pinErr, setPinErr] = useState("");
  const [checkingPin, setCheckingPin] = useState(false);

  // Reviews
  const [reviewsData, setReviewsData] = useState(null);
  const [reviewsPagination, setReviewsPagination] = useState(null);
  const [reviewSort, setReviewSort] = useState("newest");
  const [reviewPage, setReviewPage] = useState(1);
  const [ratingInput, setRatingInput] = useState(5);
  const [titleInput, setTitleInput] = useState("");
  const [commentInput, setCommentInput] = useState("");
  const [editingReview, setEditingReview] = useState(null);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [deletingReviewId, setDeletingReviewId] = useState(null);

  const loadReviews = useCallback(async (slug, pg, sortVal) => {
    try {
      const res = await productsApi.reviews(slug, { page: pg, limit: 6, sort: sortVal });
      setReviewsData(res.data);
      setReviewsPagination(res.pagination || null);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!idOrSlug) return;
    let active = true;
    setLoading(true);
    setError(null);
    setSelectedIdx(0);
    setQuantity(1);
    setEditingReview(null);
    setPinQuote(null);
    setPinErr("");

    Promise.all([
      productsApi.detail(idOrSlug),
      productsApi.related(idOrSlug, 4).catch(() => ({ data: [] })),
    ])
      .then(([pRes, rRes]) => {
        if (!active) return;
        const p = pRes.data;
        setProduct(p);
        setRelated(rRes.data);
        const firstInStock = p.variants?.find((v) => v.inStock) || p.variants?.[0];
        setSelectedVariantId(p.variants?.length ? firstInStock?.id ?? null : null);
        recordRecentlyViewed(p.slug);
        void loadReviews(p.slug, 1, "newest");
      })
      .catch((err) => active && setError(getErrorMessage(err, "Product not found")))
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, [idOrSlug, loadReviews]);

  useEffect(() => {
    if (product?.slug) void loadReviews(product.slug, reviewPage, reviewSort);
  }, [product?.slug, reviewPage, reviewSort, loadReviews]);

  if (loading) return <PageLoader />;
  if (error || !product) {
    return (
      <div className="container py-5">
        <EmptyState
          icon={<Package size={32} />}
          title="Product unavailable"
          description={error || "We could not find the requested product."}
          action={<Link to="/products" className="btn btn-ss-navy btn-sm">Back to Products</Link>}
        />
      </div>
    );
  }

  const activeVariant = product.variants?.find((v) => v.id === selectedVariantId) || null;
  const pricePaise = activeVariant ? activeVariant.pricePaise : product.pricePaise;
  const comparePaise = activeVariant ? activeVariant.compareAtPricePaise : product.compareAtPricePaise;
  const availableStock = activeVariant ? activeVariant.availableStock : product.availableStock;
  const inStock = activeVariant ? activeVariant.inStock : product.inStock;
  const pct = discountPercent(pricePaise, comparePaise);
  const savings = comparePaise && comparePaise > pricePaise ? comparePaise - pricePaise : 0;
  const rawActiveImg = product.images?.[selectedIdx]?.url || product.images?.[0]?.url;
  const activeImg = optimizeImageUrl(rawActiveImg, 720, 78);
  const activeImgSrcSet = buildImageSrcSet(rawActiveImg, [420, 720, 1080], 78);
  const wishlisted = isInWishlist(product.id, selectedVariantId);
  const myReview = reviewsData?.items?.find((r) => r.userId === user?.id);
  const taxPct = (product.taxRateBps / 100).toFixed(product.taxRateBps % 100 === 0 ? 0 : 1);

  const handleCheckPin = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(pinCode.trim())) {
      setPinErr("Enter a valid 6-digit Indian PIN code.");
      return;
    }
    setPinErr("");
    setCheckingPin(true);
    try {
      const res = await shippingApi.calculate({
        subtotalPaise: pricePaise * quantity,
        shippingMethod: "standard",
        postalCode: pinCode.trim(),
        country: "IN",
      });
      setPinQuote(res.data);
    } catch (err) {
      setPinErr(getErrorMessage(err));
    } finally {
      setCheckingPin(false);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      navigate("/login", { state: { from: `/products/${product.slug}` } });
      return;
    }
    setSubmittingReview(true);
    try {
      if (editingReview) {
        await productsApi.updateReview(editingReview.id, {
          rating: ratingInput,
          title: titleInput.trim() || null,
          comment: commentInput.trim() || null,
        });
        toast.success("Review updated");
        setEditingReview(null);
      } else {
        await productsApi.addReview(product.id, {
          rating: ratingInput,
          title: titleInput.trim() || null,
          comment: commentInput.trim() || null,
        });
        toast.success("Review published");
      }
      setTitleInput("");
      setCommentInput("");
      setRatingInput(5);
      await loadReviews(product.slug, 1, reviewSort);
      const refreshed = await productsApi.detail(product.slug);
      setProduct(refreshed.data);
    } catch (err) {
      toast.error("Could not submit review", getErrorMessage(err));
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="container-xl py-4 ss-pdp-mobile-pad ss-fade-in">
      <nav aria-label="breadcrumb" className="mb-3">
        <ol className="breadcrumb small mb-0">
          <li className="breadcrumb-item"><Link to="/">Home</Link></li>
          <li className="breadcrumb-item"><Link to="/products">Products</Link></li>
          {product.category && (
            <li className="breadcrumb-item">
              <Link to={`/category/${product.category.slug}`}>{product.category.name}</Link>
            </li>
          )}
          <li className="breadcrumb-item active text-truncate">{product.name}</li>
        </ol>
      </nav>

      {/* Main 3-Column Product Card */}
      <div className="ss-card p-3 p-md-4 mb-4">
        <div className="row g-4">
          {/* Gallery */}
          <div className="col-lg-4">
            <div
              className="position-relative border rounded-4 bg-light overflow-hidden d-flex align-items-center justify-content-center"
              style={{ aspectRatio: "1/1" }}
              onMouseMove={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setZoomOrigin({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
              }}
              onMouseLeave={() => setZoomOrigin(null)}
            >
              {activeImg ? (
                <img
                  src={activeImg}
                  srcSet={activeImgSrcSet}
                  sizes="(max-width: 992px) 92vw, 420px"
                  alt={product.name}
                  width={420}
                  height={420}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  className="img-fluid p-3"
                  style={{
                    maxHeight: "100%",
                    objectFit: "contain",
                    transition: "transform 0.15s ease",
                    transform: zoomOrigin ? "scale(1.8)" : "scale(1)",
                    transformOrigin: zoomOrigin ? `${zoomOrigin.x}% ${zoomOrigin.y}%` : "center",
                  }}
                />
              ) : (
                <Package size={64} className="text-secondary" />
              )}
              <button
                type="button"
                aria-label="Toggle wishlist"
                aria-pressed={wishlisted}
                onClick={() => toggleWishlist(product.id, selectedVariantId)}
                className={`ss-icon-circle position-absolute top-0 end-0 m-3 ${wishlisted ? "active" : ""}`}
              >
                <Heart size={16} fill={wishlisted ? "currentColor" : "none"} />
              </button>
            </div>
            {product.images?.length > 1 && (
              <div className="d-flex gap-2 mt-2 overflow-auto pb-1">
                {product.images.map((im, i) => (
                  <button
                    key={im.id}
                    type="button"
                    onClick={() => setSelectedIdx(i)}
                    className={`btn p-1 border rounded-3 ${i === selectedIdx ? "border-primary border-2" : ""}`}
                    style={{ width: 64, height: 64, flexShrink: 0 }}
                  >
                    <img
                      src={optimizeImageUrl(im.url, 128, 68) || ""}
                      alt={im.altText || product.name}
                      width={56}
                      height={56}
                      loading="lazy"
                      decoding="async"
                      className="w-100 h-100 object-fit-contain"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Details */}
          <div className="col-lg-5">
            {product.brand && (
              <Link to={`/products?brand=${encodeURIComponent(product.brand)}`} className="small fw-bold text-decoration-none">
                {product.brand}
              </Link>
            )}
            <h1 className="h4 fw-extrabold font-display mt-1 mb-2">{product.name}</h1>

            <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
              <a href="#reviews" className="text-decoration-none">
                <RatingStars rating={product.avgRating} reviewCount={product.reviewCount} pill />
              </a>
              <span className="font-mono-code text-secondary" style={{ fontSize: "0.72rem" }}>
                SKU: {activeVariant?.sku || product.sku}
              </span>
            </div>

            <div className="border-top border-bottom py-3 mb-3 tabular-nums">
              <div className="d-flex align-items-baseline gap-2">
                {pct > 0 && <span className="h5 text-danger fw-semibold mb-0">−{pct}%</span>}
                <span className="h2 fw-extrabold mb-0">{formatINRFromPaise(pricePaise)}</span>
              </div>
              {comparePaise && comparePaise > pricePaise && (
                <div className="small text-secondary mt-1">
                  MRP: <span className="text-decoration-line-through">{formatINRFromPaise(comparePaise)}</span>
                  <span className="ms-2 fw-bold" style={{ color: "#15803d" }}>
                    Save {formatINRFromPaise(savings, { whole: true })}
                  </span>
                </div>
              )}
              <div className="text-secondary mt-1" style={{ fontSize: "0.72rem" }}>
                Exclusive of {taxPct}% GST (exact invoice tax calculated at checkout)
              </div>
            </div>

            {product.variants?.length > 0 && (
              <div className="mb-3">
                <div className="small fw-bold text-secondary mb-2">
                  Option: <span className="text-dark">{activeVariant?.title || "Select"}</span>
                </div>
                <div className="d-flex flex-wrap gap-2">
                  {product.variants.map((v) => {
                    const sel = v.id === selectedVariantId;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          setSelectedVariantId(v.id);
                          setQuantity(1);
                        }}
                        className={`btn btn-sm text-start ${sel ? "btn-primary" : "btn-outline-secondary"}`}
                      >
                        <div className="fw-bold d-flex align-items-center gap-1">
                          {sel && <Check size={12} />} {v.title}
                        </div>
                        <div style={{ fontSize: "0.7rem" }} className="tabular-nums">
                          {formatINRFromPaise(v.pricePaise, { whole: true })} ·{" "}
                          {v.inStock ? `${v.availableStock} left` : "Out of stock"}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {product.shortDescription && (
              <div className="mb-3">
                <div className="small fw-bold text-uppercase mb-1">Highlights</div>
                <p className="small text-secondary mb-0">{product.shortDescription}</p>
              </div>
            )}

            {product.description && (
              <div className="mb-3">
                <div className="small fw-bold text-uppercase mb-1">Description</div>
                <p className="small text-secondary mb-0" style={{ whiteSpace: "pre-line" }}>
                  {product.description}
                </p>
              </div>
            )}

            {product.metadata && Object.keys(product.metadata).length > 0 && (
              <div>
                <div className="small fw-bold text-uppercase mb-2">Specifications</div>
                <table className="table table-sm table-striped small mb-0 border">
                  <tbody>
                    {Object.entries(product.metadata).map(([k, v]) => (
                      <tr key={k}>
                        <th className="text-capitalize text-secondary fw-semibold" style={{ width: "38%" }}>
                          {k.replace(/_/g, " ")}
                        </th>
                        <td>{String(v)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Buy Box */}
          <div className="col-lg-3">
            <div className="border rounded-4 p-3 bg-white sticky-top" style={{ top: 120 }}>
              <div className="h4 fw-extrabold tabular-nums mb-1">{formatINRFromPaise(pricePaise)}</div>
              <div className="mb-3">
                {inStock ? (
                  <span className={`badge rounded-pill ${availableStock <= 5 ? "ss-badge-warning" : "ss-badge-success"}`}>
                    {availableStock <= 5 ? `Only ${availableStock} left` : `In stock (${availableStock} available)`}
                  </span>
                ) : (
                  <span className="badge rounded-pill ss-badge-danger">Out of stock</span>
                )}
              </div>

              {inStock && (
                <div className="d-flex align-items-center justify-content-between border rounded-3 px-3 py-2 mb-3 bg-light">
                  <span className="small fw-bold">Quantity</span>
                  <div className="input-group input-group-sm" style={{ width: 96 }}>
                    <button
                      type="button"
                      className="btn btn-outline-secondary py-0"
                      disabled={quantity <= 1}
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    >
                      <Minus size={12} />
                    </button>
                    <span className="form-control text-center py-0 fw-bold tabular-nums">{quantity}</span>
                    <button
                      type="button"
                      className="btn btn-outline-secondary py-0"
                      disabled={quantity >= Math.min(availableStock, 100)}
                      onClick={() => setQuantity((q) => Math.min(availableStock, 100, q + 1))}
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                </div>
              )}

              <div className="d-grid gap-2 mb-3">
                <button
                  type="button"
                  disabled={!inStock || updating}
                  onClick={() => addItem(product.id, selectedVariantId, quantity)}
                  className="btn btn-ss-amber d-inline-flex align-items-center justify-content-center gap-2"
                >
                  <ShoppingCart size={16} /> Add to Cart
                </button>
                <button
                  type="button"
                  disabled={!inStock || updating}
                  onClick={async () => {
                    const ok = await addItem(product.id, selectedVariantId, quantity, { openDrawer: false });
                    if (ok) navigate("/checkout");
                  }}
                  className="btn btn-ss-buy d-inline-flex align-items-center justify-content-center gap-2"
                >
                  <Zap size={16} /> Buy Now
                </button>
              </div>

              <form onSubmit={handleCheckPin} className="border-top pt-3 mb-3">
                <label className="small fw-bold d-flex align-items-center gap-1 mb-2">
                  <MapPin size={14} className="text-primary" /> Check Delivery Estimate
                </label>
                <div className="input-group input-group-sm">
                  <input
                    type="text"
                    maxLength={6}
                    className="form-control"
                    placeholder="6-digit PIN"
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value.replace(/\D/g, ""))}
                  />
                  <button type="submit" className="btn btn-outline-secondary" disabled={checkingPin}>
                    {checkingPin ? "..." : "Check"}
                  </button>
                </div>
                {pinErr && <div className="text-danger mt-1" style={{ fontSize: "0.72rem" }}>{pinErr}</div>}
                {pinQuote && (
                  <div className="rounded p-2 mt-2 ss-badge-success" style={{ fontSize: "0.72rem" }}>
                    <Truck size={12} className="me-1" />
                    Standard: {pinQuote.estimatedDeliveryDays.min}–{pinQuote.estimatedDeliveryDays.max} days (
                    {pinQuote.isFreeShipping ? "FREE" : formatINRFromPaise(pinQuote.shippingPaise, { whole: true })})
                  </div>
                )}
              </form>

              <div className="border-top pt-3 d-flex flex-column gap-2 text-secondary" style={{ fontSize: "0.72rem" }}>
                <div className="d-flex gap-2">
                  <Lock size={14} className="text-success flex-shrink-0" />
                  <span>Secure checkout &amp; GST invoice included.</span>
                </div>
                <div className="d-flex gap-2">
                  <RotateCcw size={14} className="text-primary flex-shrink-0" />
                  <span>Cancel eligible orders before dispatch in My Orders.</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Reviews */}
      <section id="reviews" className="ss-card p-3 p-md-4 mb-4">
        <div className="row g-4">
          <div className="col-lg-4">
            <h2 className="h5 fw-extrabold font-display mb-2">Ratings &amp; Reviews</h2>
            <div className="d-flex align-items-center gap-3 mb-3">
              <span className="display-6 fw-extrabold tabular-nums">
                {(reviewsData?.summary?.averageRating ?? product.avgRating).toFixed(1)}
              </span>
              <div>
                <RatingStars rating={reviewsData?.summary?.averageRating ?? product.avgRating} />
                <div className="small text-secondary tabular-nums">
                  {reviewsData?.summary?.totalReviews ?? product.reviewCount} reviews
                </div>
              </div>
            </div>

            <div className="border rounded-3 bg-light p-3">
              <h3 className="h6 fw-bold mb-2">{editingReview ? "Edit Review" : "Write a Review"}</h3>
              {!isAuthenticated ? (
                <button
                  type="button"
                  className="btn btn-outline-primary btn-sm"
                  onClick={() => navigate("/login", { state: { from: `/products/${product.slug}` } })}
                >
                  Sign In to Review
                </button>
              ) : myReview && !editingReview ? (
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
                  onClick={() => {
                    setEditingReview(myReview);
                    setRatingInput(myReview.rating);
                    setTitleInput(myReview.title || "");
                    setCommentInput(myReview.comment || "");
                  }}
                >
                  <Edit3 size={13} /> Edit My Review
                </button>
              ) : (
                <form onSubmit={handleReviewSubmit} className="d-flex flex-column gap-2">
                  <StarRatingInput value={ratingInput} onChange={setRatingInput} />
                  <input
                    className="form-control form-control-sm"
                    placeholder="Title (optional)"
                    value={titleInput}
                    onChange={(e) => setTitleInput(e.target.value)}
                  />
                  <textarea
                    className="form-control form-control-sm"
                    rows={3}
                    placeholder="Share your experience..."
                    value={commentInput}
                    onChange={(e) => setCommentInput(e.target.value)}
                  />
                  <div className="d-flex gap-2">
                    <button type="submit" className="btn btn-ss-navy btn-sm flex-grow-1" disabled={submittingReview}>
                      {submittingReview ? "Saving..." : editingReview ? "Update" : "Submit"}
                    </button>
                    {editingReview && (
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm"
                        onClick={() => {
                          setEditingReview(null);
                          setTitleInput("");
                          setCommentInput("");
                          setRatingInput(5);
                        }}
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>
              )}
            </div>
          </div>

          <div className="col-lg-8">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <span className="small fw-semibold text-secondary tabular-nums">
                {reviewsPagination?.total ?? 0} published review(s)
              </span>
              <select
                className="form-select form-select-sm"
                style={{ width: 150 }}
                value={reviewSort}
                onChange={(e) => {
                  setReviewSort(e.target.value);
                  setReviewPage(1);
                }}
              >
                <option value="newest">Newest</option>
                <option value="highest">Highest rated</option>
                <option value="lowest">Lowest rated</option>
              </select>
            </div>

            {!reviewsData?.items?.length ? (
              <div className="border rounded-3 p-4 text-center small text-secondary bg-light">
                No reviews yet. Be the first to review this product.
              </div>
            ) : (
              <div className="d-flex flex-column gap-2">
                {reviewsData.items.map((rev) => {
                  const canManage = user && (user.id === rev.userId || isAdmin);
                  return (
                    <article key={rev.id} className="border rounded-3 p-3">
                      <div className="d-flex justify-content-between align-items-start gap-2">
                        <div>
                          <div className="d-flex align-items-center gap-2">
                            <RatingStars rating={rev.rating} pill />
                            {rev.title && <strong className="small">{rev.title}</strong>}
                          </div>
                          <div className="text-secondary mt-1 d-flex align-items-center gap-1" style={{ fontSize: "0.72rem" }}>
                            <strong className="text-dark">{rev.authorName}</strong>
                            {rev.isVerifiedPurchase && (
                              <span className="text-success d-inline-flex align-items-center gap-1">
                                <CheckCircle2 size={12} /> Verified
                              </span>
                            )}
                            <span>· {formatDate(rev.createdAt)}</span>
                          </div>
                        </div>
                        {canManage && (
                          <div className="d-flex gap-1">
                            {user.id === rev.userId && (
                              <button
                                type="button"
                                className="btn btn-sm btn-light p-1"
                                onClick={() => {
                                  setEditingReview(rev);
                                  setRatingInput(rev.rating);
                                  setTitleInput(rev.title || "");
                                  setCommentInput(rev.comment || "");
                                }}
                              >
                                <Edit3 size={13} />
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-sm btn-light text-danger p-1"
                              onClick={() => setDeletingReviewId(rev.id)}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        )}
                      </div>
                      {rev.comment && <p className="small text-secondary mb-0 mt-2">{rev.comment}</p>}
                    </article>
                  );
                })}
                {reviewsPagination && (
                  <Pagination
                    page={reviewsPagination.page}
                    totalPages={reviewsPagination.totalPages}
                    onPageChange={setReviewPage}
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="ss-card p-3 p-md-4">
          <h2 className="h5 fw-extrabold font-display mb-3">Related Products</h2>
          <div className="row row-cols-2 row-cols-md-4 g-3">
            {related.map((p) => (
              <div className="col" key={p.id}>
                <ProductCard product={p} onEdit={isAdmin ? () => navigate("/admin/products") : undefined} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Sticky Mobile CTA */}
      <div className="no-print position-fixed bottom-0 start-0 end-0 bg-white border-top p-2 d-flex gap-2 d-lg-none shadow" style={{ zIndex: 1030 }}>
        <button
          type="button"
          className="btn btn-ss-amber flex-grow-1"
          disabled={!inStock || updating}
          onClick={() => addItem(product.id, selectedVariantId, quantity)}
        >
          Add to Cart
        </button>
        <button
          type="button"
          className="btn btn-ss-buy flex-grow-1"
          disabled={!inStock || updating}
          onClick={async () => {
            const ok = await addItem(product.id, selectedVariantId, quantity, { openDrawer: false });
            if (ok) navigate("/checkout");
          }}
        >
          Buy Now
        </button>
      </div>

      <ConfirmDialog
        open={Boolean(deletingReviewId)}
        onClose={() => setDeletingReviewId(null)}
        onConfirm={async () => {
          try {
            await productsApi.deleteReview(deletingReviewId);
            toast.info("Review deleted");
            setDeletingReviewId(null);
            await loadReviews(product.slug, reviewPage, reviewSort);
            const refreshed = await productsApi.detail(product.slug);
            setProduct(refreshed.data);
          } catch (err) {
            toast.error("Delete failed", getErrorMessage(err));
          }
        }}
        title="Delete review?"
        description="This permanently removes your review and updates the product rating."
        confirmLabel="Delete Review"
      />
    </div>
  );
}
