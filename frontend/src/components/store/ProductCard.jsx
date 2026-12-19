import { memo } from "react";
import { Eye, Flame, Heart, Package, Pencil, ShoppingCart, Sparkles, Truck } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../../context/CartContext";
import { useWishlist } from "../../context/WishlistContext";
import {
  buildImageSrcSet,
  discountPercent,
  formatINRFromPaise,
  optimizeImageUrl,
} from "../../utils/format";
import { RatingStars } from "../common/UI";

export const ProductCard = memo(function ProductCard({
  product,
  previewOnly = false,
  priority = false,
  onQuickView,
  onEdit,
}) {
  const navigate = useNavigate();
  const { addItem, updating } = useCart();
  const { isInWishlist, toggleWishlist } = useWishlist();

  const wishlisted = previewOnly ? false : isInWishlist(product.id);
  const discount = discountPercent(product.pricePaise, product.compareAtPricePaise);
  const savings =
    product.compareAtPricePaise && product.compareAtPricePaise > product.pricePaise
      ? product.compareAtPricePaise - product.pricePaise
      : 0;
  const imgUrl = optimizeImageUrl(product.primaryImage, 400, 70);
  const imgSrcSet = buildImageSrcSet(product.primaryImage, [260, 400, 600], 70);
  const hasVariants = (product.variantCount || 0) > 0;
  const isLowStock = product.inStock && product.availableStock > 0 && product.availableStock <= 8;
  const isHotDeal = discount >= 25;

  const handleQuickAdd = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (previewOnly || !product.inStock) return;
    if (hasVariants) {
      navigate(`/products/${product.slug}`);
      return;
    }
    await addItem(product.id, null, 1);
  };

  const handleWishlist = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (previewOnly) return;
    await toggleWishlist(product.id);
  };

  const media = (
    <div className="ss-img-wrap">
      {imgUrl ? (
        <img
          src={imgUrl}
          srcSet={imgSrcSet}
          sizes="(max-width: 576px) 50vw, (max-width: 992px) 33vw, 260px"
          alt={product.name}
          width={300}
          height={300}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
        />
      ) : (
        <div className="d-flex h-100 w-100 align-items-center justify-content-center text-secondary">
          <Package size={44} strokeWidth={1.3} />
        </div>
      )}

      <div className="position-absolute top-0 start-0 p-2 d-flex flex-column align-items-start gap-1">
        {discount > 0 && (
          <span
            className="badge d-inline-flex align-items-center gap-1 text-white"
            style={{ backgroundColor: isHotDeal ? "#dc2626" : "#ea580c", fontSize: "0.65rem" }}
          >
            {isHotDeal && <Flame size={10} />}−{discount}%
          </span>
        )}
        {!product.inStock ? (
          <span className="badge bg-dark" style={{ fontSize: "0.62rem" }}>
            Out of stock
          </span>
        ) : product.isFeatured ? (
          <span
            className="badge d-inline-flex align-items-center gap-1 text-white"
            style={{ backgroundColor: "#1d4ed8", fontSize: "0.62rem" }}
          >
            <Sparkles size={10} /> Featured
          </span>
        ) : null}
      </div>

      {!previewOnly && (
        <div className="ss-quick-actions">
          <button
            type="button"
            className={`ss-icon-circle ${wishlisted ? "active" : ""}`}
            aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
            aria-pressed={wishlisted}
            onClick={handleWishlist}
          >
            <Heart size={14} fill={wishlisted ? "currentColor" : "none"} />
          </button>
          {onQuickView && (
            <button
              type="button"
              className="ss-icon-circle d-none d-sm-inline-flex"
              aria-label={`Quick view ${product.name}`}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onQuickView(product.slug || product.id);
              }}
            >
              <Eye size={14} />
            </button>
          )}
        </div>
      )}

      {onEdit && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onEdit(product);
          }}
          className="btn btn-sm btn-ss-navy position-absolute bottom-0 start-0 m-2 py-1 px-2 d-inline-flex align-items-center gap-1"
          style={{ fontSize: "0.66rem" }}
        >
          <Pencil size={11} /> Edit Card
        </button>
      )}
    </div>
  );

  return (
    <article className="ss-product-card d-flex flex-column h-100">
      {previewOnly ? media : <Link to={`/products/${product.slug}`} className="text-decoration-none">{media}</Link>}

      <div className="p-2 p-sm-3 d-flex flex-column flex-grow-1">
        <div className="d-flex align-items-center justify-content-between gap-1">
          <span
            className="text-uppercase fw-bold text-secondary text-truncate"
            style={{ fontSize: "0.65rem", letterSpacing: "0.04em" }}
          >
            {product.brand || product.category?.name || "ShopSphere"}
          </span>
          {isHotDeal && (
            <span className="badge ss-badge-danger" style={{ fontSize: "0.58rem" }}>
              DEAL
            </span>
          )}
        </div>

        {previewOnly ? (
          <h3 className="fw-semibold text-dark ss-line-clamp-2 mt-1 mb-0" style={{ fontSize: "0.86rem" }}>
            {product.name || "Product title"}
          </h3>
        ) : (
          <Link
            to={`/products/${product.slug}`}
            className="fw-semibold text-dark text-decoration-none ss-line-clamp-2 mt-1"
            style={{ fontSize: "0.86rem" }}
          >
            {product.name}
          </Link>
        )}

        <div className="mt-1">
          {product.reviewCount > 0 ? (
            <RatingStars rating={product.avgRating} reviewCount={product.reviewCount} pill />
          ) : (
            <span className="badge ss-badge-info" style={{ fontSize: "0.62rem" }}>
              New Arrival
            </span>
          )}
        </div>

        <div className="mt-2 tabular-nums">
          <div className="d-flex flex-wrap align-items-baseline gap-1">
            <span className="fw-extrabold fs-6 text-dark">
              {formatINRFromPaise(product.pricePaise, { whole: true })}
            </span>
            {product.compareAtPricePaise && product.compareAtPricePaise > product.pricePaise && (
              <span className="text-secondary text-decoration-line-through" style={{ fontSize: "0.72rem" }}>
                {formatINRFromPaise(product.compareAtPricePaise, { whole: true })}
              </span>
            )}
          </div>
          {savings > 0 && (
            <div className="fw-bold" style={{ fontSize: "0.68rem", color: "#15803d" }}>
              Save {formatINRFromPaise(savings, { whole: true })} ({discount}% off)
            </div>
          )}
        </div>

        {isLowStock && (
          <div className="mt-2">
            <div className="fw-bold" style={{ fontSize: "0.65rem", color: "#b45309" }}>
              Only {product.availableStock} left!
            </div>
            <div className="progress mt-1" style={{ height: 4, backgroundColor: "#fef3c7" }}>
              <div
                className="progress-bar"
                style={{
                  width: `${Math.max(12, Math.min(100, (product.availableStock / 10) * 100))}%`,
                  backgroundColor: "#ea580c",
                }}
              />
            </div>
          </div>
        )}

        <div className="mt-auto pt-2" style={{ fontSize: "0.68rem" }}>
          {product.pricePaise >= 99900 ? (
            <span className="d-inline-flex align-items-center gap-1 fw-medium" style={{ color: "#15803d" }}>
              <Truck size={12} /> Free delivery
            </span>
          ) : (
            <span className="text-secondary">Free shipping ₹999+</span>
          )}
        </div>

        <button
          type="button"
          disabled={(!previewOnly && !product.inStock) || (!previewOnly && updating)}
          onClick={handleQuickAdd}
          className={`btn btn-sm w-100 mt-2 d-inline-flex align-items-center justify-content-center gap-1 rounded-3 ${
            !product.inStock
              ? "btn-secondary"
              : hasVariants
                ? "btn-outline-dark fw-semibold"
                : "btn-ss-amber"
          }`}
        >
          {!product.inStock ? (
            "Out of Stock"
          ) : hasVariants ? (
            "Select Options"
          ) : (
            <>
              <ShoppingCart size={13} /> Add to Cart
            </>
          )}
        </button>
      </div>
    </article>
  );
});
