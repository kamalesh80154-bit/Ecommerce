import { useEffect, useState } from "react";
import { ArrowRight, Check, Heart, Minus, Package, Plus, ShoppingCart, Truck, Zap } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../../context/CartContext";
import { useWishlist } from "../../context/WishlistContext";
import { productsApi } from "../../services/api";
import { buildImageSrcSet, discountPercent, formatINRFromPaise, optimizeImageUrl } from "../../utils/format";
import { Modal, RatingStars, StatusBadge } from "../common/UI";

export function QuickViewModal({ slugOrId, onClose }) {
  const navigate = useNavigate();
  const { addItem, updating } = useCart();
  const { isInWishlist, toggleWishlist } = useWishlist();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState(null);
  const [selectedImg, setSelectedImg] = useState(0);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    if (!slugOrId) {
      setProduct(null);
      return;
    }
    let active = true;
    setLoading(true);
    setSelectedImg(0);
    setQty(1);
    productsApi
      .detail(slugOrId)
      .then((res) => {
        if (!active) return;
        setProduct(res.data);
        const firstStock = res.data.variants?.find((v) => v.inStock) || res.data.variants?.[0];
        setSelectedVariantId(res.data.variants?.length ? firstStock?.id ?? null : null);
      })
      .catch(() => {
        if (active) setProduct(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slugOrId]);

  const activeVariant = product?.variants?.find((v) => v.id === selectedVariantId) || null;
  const pricePaise = activeVariant?.pricePaise ?? product?.pricePaise ?? 0;
  const comparePaise = activeVariant ? activeVariant.compareAtPricePaise : product?.compareAtPricePaise;
  const stock = activeVariant ? activeVariant.availableStock : product?.availableStock ?? 0;
  const inStock = activeVariant ? activeVariant.inStock : product?.inStock ?? false;
  const pct = discountPercent(pricePaise, comparePaise);
  const savings = comparePaise && comparePaise > pricePaise ? comparePaise - pricePaise : 0;
  const rawImgUrl = product?.images?.[selectedImg]?.url || product?.images?.[0]?.url;
  const imgUrl = optimizeImageUrl(rawImgUrl, 520, 75);
  const imgSrcSet = buildImageSrcSet(rawImgUrl, [320, 520, 720], 75);
  const wishlisted = product ? isInWishlist(product.id, selectedVariantId) : false;

  return (
    <Modal
      open={Boolean(slugOrId)}
      onClose={onClose}
      title={loading ? "Loading product…" : product?.name || "Quick View"}
      size="lg"
    >
      {loading || !product ? (
        <div className="row g-4">
          <div className="col-sm-6">
            <div className="ss-skeleton" style={{ aspectRatio: "1/1", width: "100%" }} />
          </div>
          <div className="col-sm-6 d-flex flex-column gap-3">
            <div className="ss-skeleton" style={{ height: 18, width: "40%" }} />
            <div className="ss-skeleton" style={{ height: 28, width: "80%" }} />
            <div className="ss-skeleton" style={{ height: 64, width: "100%" }} />
          </div>
        </div>
      ) : (
        <div className="row g-4">
          <div className="col-sm-6">
            <div className="position-relative border rounded-3 bg-light p-3 d-flex align-items-center justify-content-center" style={{ aspectRatio: "1/1" }}>
              {imgUrl ? (
                <img
                  src={imgUrl}
                  srcSet={imgSrcSet}
                  sizes="(max-width: 576px) 90vw, 360px"
                  alt={product.name}
                  width={360}
                  height={360}
                  decoding="async"
                  className="img-fluid"
                  style={{ maxHeight: "100%", objectFit: "contain" }}
                />
              ) : (
                <Package size={56} className="text-secondary" />
              )}
              {pct > 0 && (
                <span className="badge bg-danger position-absolute top-0 start-0 m-2">−{pct}% OFF</span>
              )}
            </div>
            {product.images?.length > 1 && (
              <div className="d-flex gap-2 mt-2 overflow-auto pb-1">
                {product.images.map((im, i) => (
                  <button
                    key={im.id}
                    type="button"
                    onClick={() => setSelectedImg(i)}
                    className={`btn p-1 border rounded ${i === selectedImg ? "border-primary border-2" : "border-secondary-subtle"}`}
                    style={{ width: 58, height: 58 }}
                  >
                    <img
                      src={optimizeImageUrl(im.url, 128, 68) || ""}
                      alt={im.altText || product.name}
                      width={52}
                      height={52}
                      loading="lazy"
                      decoding="async"
                      className="w-100 h-100 object-fit-contain"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="col-sm-6 d-flex flex-column gap-2">
            <div className="d-flex align-items-center justify-content-between">
              <span className="small fw-bold text-primary text-uppercase">
                {product.brand || product.category?.name || "ShopSphere"}
              </span>
              <StatusBadge status={inStock ? "active" : "archived"} />
            </div>

            <RatingStars rating={product.avgRating} reviewCount={product.reviewCount} pill />

            <div className="border-top border-bottom py-2 my-1 tabular-nums">
              <div className="d-flex align-items-baseline gap-2">
                <span className="h4 fw-bold mb-0">{formatINRFromPaise(pricePaise)}</span>
                {comparePaise && comparePaise > pricePaise && (
                  <span className="small text-secondary text-decoration-line-through">
                    {formatINRFromPaise(comparePaise)}
                  </span>
                )}
              </div>
              {savings > 0 && (
                <div className="small fw-bold" style={{ color: "#15803d" }}>
                  Save {formatINRFromPaise(savings, { whole: true })} ({pct}% off)
                </div>
              )}
              <div className="small text-secondary d-flex align-items-center gap-1 mt-1">
                <Truck size={13} style={{ color: "#15803d" }} />
                {pricePaise >= 99900 ? "Eligible for FREE standard shipping" : "Free shipping over ₹999"}
              </div>
            </div>

            {product.shortDescription && <p className="small text-secondary mb-2">{product.shortDescription}</p>}

            {product.variants?.length > 0 && (
              <div className="mb-2">
                <div className="small fw-bold text-secondary mb-1">Select Option</div>
                <div className="d-flex flex-wrap gap-2">
                  {product.variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setSelectedVariantId(v.id);
                        setQty(1);
                      }}
                      className={`btn btn-sm ${
                        v.id === selectedVariantId ? "btn-primary" : "btn-outline-secondary"
                      }`}
                    >
                      {v.id === selectedVariantId && <Check size={12} className="me-1" />}
                      {v.title}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-auto d-flex flex-column gap-2 pt-2">
              <div className="d-flex align-items-center gap-2">
                <div className="input-group input-group-sm" style={{ width: 108 }}>
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    disabled={qty <= 1 || !inStock}
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                  >
                    <Minus size={12} />
                  </button>
                  <span className="form-control text-center fw-bold tabular-nums">{qty}</span>
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    disabled={!inStock || qty >= stock}
                    onClick={() => setQty((q) => Math.min(stock, q + 1))}
                  >
                    <Plus size={12} />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!inStock || updating}
                  onClick={async () => {
                    const ok = await addItem(product.id, selectedVariantId, qty);
                    if (ok) onClose();
                  }}
                  className="btn btn-ss-amber btn-sm flex-grow-1 d-inline-flex align-items-center justify-content-center gap-1"
                >
                  <ShoppingCart size={14} /> Add to Cart
                </button>

                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id, selectedVariantId)}
                  aria-label="Toggle wishlist"
                  className={`btn btn-sm ${wishlisted ? "btn-danger" : "btn-outline-secondary"}`}
                >
                  <Heart size={14} fill={wishlisted ? "currentColor" : "none"} />
                </button>
              </div>

              <div className="d-flex gap-2">
                <button
                  type="button"
                  disabled={!inStock || updating}
                  onClick={async () => {
                    const ok = await addItem(product.id, selectedVariantId, qty, { openDrawer: false });
                    if (ok) {
                      onClose();
                      navigate("/checkout");
                    }
                  }}
                  className="btn btn-ss-buy btn-sm flex-grow-1 d-inline-flex align-items-center justify-content-center gap-1"
                >
                  <Zap size={13} /> Buy Now
                </button>
                <Link
                  to={`/products/${product.slug}`}
                  onClick={onClose}
                  className="btn btn-outline-secondary btn-sm flex-grow-1 d-inline-flex align-items-center justify-content-center gap-1"
                >
                  Full Details <ArrowRight size={13} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
