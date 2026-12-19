import { useState } from "react";
import { Heart, Package, ShoppingCart, Trash2 } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { EmptyState, PageLoader, StatusBadge } from "../../components/common/UI";
import { useAuth } from "../../context/AuthContext";
import { useCart } from "../../context/CartContext";
import { useToast } from "../../context/ToastContext";
import { useWishlist } from "../../context/WishlistContext";
import { formatINRFromPaise, resolveAssetUrl } from "../../utils/format";

export function WishlistPage() {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const { items, loading, removeFromWishlist } = useWishlist();
  const { addItem } = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const [movingId, setMovingId] = useState(null);

  if (authLoading || (isAuthenticated && loading)) return <PageLoader />;
  if (!isAuthenticated) {
    return (
      <div className="container py-5">
        <EmptyState
          icon={<Heart size={30} />}
          title="Sign in to view your wishlist"
          description="Save your favorite products and access them across devices."
          action={<button type="button" className="btn btn-ss-navy btn-sm" onClick={() => navigate("/login", { state: { from: "/wishlist" } })}>Sign In</button>}
        />
      </div>
    );
  }

  return (
    <div className="container-xl py-4 ss-fade-in">
      <div className="mb-3">
        <h1 className="h3 fw-extrabold font-display mb-0">My Wishlist</h1>
        <div className="small text-secondary tabular-nums">{items.length} saved item(s)</div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<Heart size={30} />}
          title="Your wishlist is empty"
          description="Tap the heart icon on any product card to save it here."
          action={<Link to="/products" className="btn btn-ss-amber btn-sm">Browse Products</Link>}
        />
      ) : (
        <div className="row row-cols-2 row-cols-md-3 row-cols-lg-4 g-3">
          {items.map((item) => {
            const img = resolveAssetUrl(item.imageUrl);
            return (
              <div className="col" key={item.id}>
                <article className="ss-product-card d-flex flex-column h-100">
                  <Link to={`/products/${item.productSlug}`} className="ss-img-wrap">
                    {img ? <img src={img} alt={item.productName} /> : <div className="d-flex h-100 align-items-center justify-content-center"><Package size={40} className="text-secondary" /></div>}
                    <button
                      type="button"
                      className="ss-icon-circle text-danger position-absolute top-0 end-0 m-2"
                      aria-label="Remove from wishlist"
                      onClick={(e) => {
                        e.preventDefault();
                        void removeFromWishlist(item.productId, item.variantId);
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </Link>
                  <div className="p-3 d-flex flex-column flex-grow-1">
                    <Link to={`/products/${item.productSlug}`} className="small fw-bold text-dark text-decoration-none ss-line-clamp-2">
                      {item.productName}
                    </Link>
                    {item.variantTitle && <div className="text-secondary" style={{ fontSize: "0.72rem" }}>{item.variantTitle}</div>}
                    <div className="d-flex justify-content-between align-items-center mt-2">
                      <strong className="tabular-nums">{formatINRFromPaise(item.pricePaise, { whole: true })}</strong>
                      <StatusBadge status={item.inStock ? "active" : "archived"} />
                    </div>
                    <button
                      type="button"
                      disabled={!item.inStock || movingId === item.id}
                      onClick={async () => {
                        setMovingId(item.id);
                        const ok = await addItem(item.productId, item.variantId, 1, { openDrawer: false });
                        if (ok) {
                          await removeFromWishlist(item.productId, item.variantId);
                          toast.success("Moved to cart");
                        }
                        setMovingId(null);
                      }}
                      className="btn btn-ss-amber btn-sm w-100 mt-auto pt-2 d-inline-flex align-items-center justify-content-center gap-1"
                    >
                      <ShoppingCart size={13} /> Move to Cart
                    </button>
                  </div>
                </article>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
