import { lazy, Suspense } from "react";
import { Outlet } from "react-router-dom";
import { useCart } from "../../context/CartContext";
import { Footer } from "./Footer";
import { Navbar } from "./Navbar";

const CartDrawer = lazy(() =>
  import("./CartDrawer").then((m) => ({ default: m.CartDrawer }))
);

export function StoreLayout() {
  const { drawerOpen } = useCart();

  return (
    <div className="d-flex flex-column min-vh-100">
      <div className="no-print">
        <Navbar />
      </div>
      <main className="flex-grow-1" style={{ minHeight: "100vh" }}>
        <Outlet />
      </main>
      <div className="no-print">
        <Footer />
      </div>
      {drawerOpen && (
        <Suspense fallback={null}>
          <CartDrawer />
        </Suspense>
      )}
    </div>
  );
}
