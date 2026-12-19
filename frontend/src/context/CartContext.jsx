import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { cartApi } from "../services/api";
import { getErrorMessage } from "../services/apiClient";
import { useAuth } from "./AuthContext";
import { useToast } from "./ToastContext";

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const toast = useToast();
  const [cart, setCart] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [shippingMethod, setShippingMethod] = useState("standard");

  const refreshCart = useCallback(
    async (method) => {
      try {
        const res = await cartApi.get(method ?? shippingMethod);
        setCart(res.data);
        return res.data;
      } catch {
        return null;
      } finally {
        setLoading(false);
      }
    },
    [shippingMethod]
  );

  useEffect(() => {
    if (authLoading) return;
    setLoading(true);
    void refreshCart(shippingMethod);
  }, [authLoading, user?.id, shippingMethod, refreshCart]);

  const addItem = useCallback(
    async (productId, variantId = null, quantity = 1, options = {}) => {
      setUpdating(true);
      try {
        const res = await cartApi.addItem({ productId, variantId: variantId ?? null, quantity });
        setCart(res.data);
        toast.success("Added to cart");
        if (options.openDrawer !== false) setDrawerOpen(true);
        return true;
      } catch (err) {
        toast.error("Could not add item", getErrorMessage(err));
        return false;
      } finally {
        setUpdating(false);
      }
    },
    [toast]
  );

  const updateItemQuantity = useCallback(
    async (itemId, quantity) => {
      setUpdating(true);
      try {
        const res = await cartApi.updateItem(itemId, quantity);
        setCart(res.data);
        return true;
      } catch (err) {
        toast.error("Could not update quantity", getErrorMessage(err));
        return false;
      } finally {
        setUpdating(false);
      }
    },
    [toast]
  );

  const removeItem = useCallback(
    async (itemId) => {
      setUpdating(true);
      try {
        const res = await cartApi.removeItem(itemId);
        setCart(res.data);
        toast.info("Item removed from cart");
        return true;
      } catch (err) {
        toast.error("Could not remove item", getErrorMessage(err));
        return false;
      } finally {
        setUpdating(false);
      }
    },
    [toast]
  );

  const clearCart = useCallback(async () => {
    setUpdating(true);
    try {
      const res = await cartApi.clear();
      setCart(res.data);
      toast.info("Cart cleared");
      return true;
    } catch (err) {
      toast.error("Could not clear cart", getErrorMessage(err));
      return false;
    } finally {
      setUpdating(false);
    }
  }, [toast]);

  const applyCoupon = useCallback(
    async (code) => {
      setUpdating(true);
      try {
        const res = await cartApi.applyCoupon(code.trim().toUpperCase());
        setCart(res.data);
        toast.success(`Coupon ${code.trim().toUpperCase()} applied`);
        return true;
      } catch (err) {
        toast.error("Coupon could not be applied", getErrorMessage(err));
        return false;
      } finally {
        setUpdating(false);
      }
    },
    [toast]
  );

  const removeCoupon = useCallback(async () => {
    setUpdating(true);
    try {
      const res = await cartApi.removeCoupon();
      setCart(res.data);
      toast.info("Coupon removed");
      return true;
    } catch (err) {
      toast.error("Could not remove coupon", getErrorMessage(err));
      return false;
    } finally {
      setUpdating(false);
    }
  }, [toast]);

  const value = useMemo(
    () => ({
      cart,
      loading,
      updating,
      itemCount: cart?.itemCount ?? 0,
      drawerOpen,
      setDrawerOpen,
      shippingMethod,
      setShippingMethod,
      refreshCart,
      addItem,
      updateItemQuantity,
      removeItem,
      clearCart,
      applyCoupon,
      removeCoupon,
    }),
    [
      cart,
      loading,
      updating,
      drawerOpen,
      shippingMethod,
      refreshCart,
      addItem,
      updateItemQuantity,
      removeItem,
      clearCart,
      applyCoupon,
      removeCoupon,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
