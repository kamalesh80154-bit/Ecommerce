import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { wishlistApi } from "../services/api";
import { getErrorMessage } from "../services/apiClient";
import { useAuth } from "./AuthContext";
import { useToast } from "./ToastContext";

const WishlistContext = createContext(null);

export function WishlistProvider({ children }) {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  const refreshWishlist = useCallback(async () => {
    if (!isAuthenticated) {
      setItems([]);
      return;
    }
    setLoading(true);
    try {
      const res = await wishlistApi.list();
      setItems(res.data);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setItems([]);
      return;
    }
    void refreshWishlist();
  }, [authLoading, user?.id, refreshWishlist]);

  const isInWishlist = useCallback(
    (productId, variantId) =>
      items.some((item) =>
        variantId
          ? item.productId === productId && item.variantId === variantId
          : item.productId === productId
      ),
    [items]
  );

  const toggleWishlist = useCallback(
    async (productId, variantId = null) => {
      if (!isAuthenticated) {
        toast.info("Sign in required", "Please sign in to save items to your wishlist.");
        return false;
      }
      const saved = isInWishlist(productId, variantId);
      try {
        if (saved) {
          await wishlistApi.remove(productId, variantId);
          setItems((prev) =>
            prev.filter((item) =>
              variantId
                ? !(item.productId === productId && item.variantId === variantId)
                : item.productId !== productId
            )
          );
          toast.info("Removed from wishlist");
          return false;
        } else {
          const res = await wishlistApi.add({ productId, variantId: variantId ?? null });
          setItems(res.data);
          toast.success("Added to wishlist");
          return true;
        }
      } catch (err) {
        toast.error("Wishlist update failed", getErrorMessage(err));
        return saved;
      }
    },
    [isAuthenticated, isInWishlist, toast]
  );

  const removeFromWishlist = useCallback(
    async (productId, variantId = null) => {
      try {
        await wishlistApi.remove(productId, variantId);
        setItems((prev) =>
          prev.filter((item) =>
            variantId
              ? !(item.productId === productId && item.variantId === variantId)
              : item.productId !== productId
          )
        );
        toast.info("Removed from wishlist");
      } catch (err) {
        toast.error("Could not remove item", getErrorMessage(err));
      }
    },
    [toast]
  );

  const value = useMemo(
    () => ({
      items,
      loading,
      count: items.length,
      refreshWishlist,
      isInWishlist,
      toggleWishlist,
      removeFromWishlist,
    }),
    [items, loading, refreshWishlist, isInWishlist, toggleWishlist, removeFromWishlist]
  );

  return (
    <WishlistContext.Provider value={value}>
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error("useWishlist must be used within WishlistProvider");
  return ctx;
}
