import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminRoute, ProtectedRoute } from "../components/common/RouteGuards";
import { ProductCard } from "../components/store/ProductCard";
import { AuthProvider } from "../context/AuthContext";
import { CartProvider } from "../context/CartContext";
import { ToastProvider } from "../context/ToastContext";
import { WishlistProvider } from "../context/WishlistContext";
import { LoginPage } from "../pages/auth/AuthPages";
import { authApi, cartApi, wishlistApi } from "../services/api";
import { ApiError } from "../services/apiClient";

vi.mock("../services/api", () => ({
  authApi: {
    me: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
  },
  cartApi: {
    get: vi.fn(),
    addItem: vi.fn(),
    updateItem: vi.fn(),
    removeItem: vi.fn(),
    clear: vi.fn(),
    applyCoupon: vi.fn(),
    removeCoupon: vi.fn(),
  },
  wishlistApi: {
    list: vi.fn(),
    add: vi.fn(),
    remove: vi.fn(),
  },
}));

function renderWithProviders(ui, { initialEntries = ["/"] } = {}) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <WishlistProvider>{ui}</WishlistProvider>
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>
  );
}

describe("ProductCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authApi.me.mockRejectedValue(new ApiError("Unauth", { status: 401 }));
    cartApi.get.mockResolvedValue({ data: { items: [], itemCount: 0, totalPaise: 0 } });
    wishlistApi.list.mockResolvedValue({ data: [] });
  });

  it("renders savings badge, rating pill, Edit Card callback, and no canvas elements", async () => {
    const onEdit = vi.fn();
    const product = {
      id: "prod-1",
      slug: "wireless-mouse",
      name: "Wireless Ergonomic Mouse",
      brand: "KeyPro",
      pricePaise: 150000,
      compareAtPricePaise: 200000,
      primaryImage: null,
      inStock: true,
      availableStock: 5,
      variantCount: 0,
      avgRating: 4.5,
      reviewCount: 12,
      isFeatured: true,
    };

    const { container } = renderWithProviders(
      <ProductCard product={product} onEdit={onEdit} />
    );

    expect(screen.getByText("Wireless Ergonomic Mouse")).toBeInTheDocument();
    expect(screen.getByText("−25%")).toBeInTheDocument();
    expect(screen.getByText(/Save .*500.*25% off/i)).toBeInTheDocument();
    expect(screen.getByText("4.5")).toBeInTheDocument();
    expect(screen.getByText("Only 5 left!")).toBeInTheDocument();
    expect(container.querySelector("canvas")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: /edit card/i }));
    expect(onEdit).toHaveBeenCalledWith(product);
  });
});

describe("RouteGuards (Strict Single-Vendor ONE ADMIN policy)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cartApi.get.mockResolvedValue({ data: { items: [], itemCount: 0, totalPaise: 0 } });
    wishlistApi.list.mockResolvedValue({ data: [] });
  });

  it("redirects unauthenticated visitors from ProtectedRoute to /login", async () => {
    authApi.me.mockRejectedValue(new ApiError("Unauthorized", { status: 401 }));

    renderWithProviders(
      <Routes>
        <Route path="/login" element={<div>Login View</div>} />
        <Route element={<ProtectedRoute />}>
          <Route path="/account" element={<div>Account View</div>} />
        </Route>
      </Routes>,
      { initialEntries: ["/account"] }
    );

    expect(await screen.findByText("Login View")).toBeInTheDocument();
  });

  it("blocks customer role from AdminRoute and redirects to /account", async () => {
    authApi.me.mockResolvedValue({
      data: { id: "u-cust", fullName: "Customer User", email: "c@example.com", role: "customer" },
    });

    renderWithProviders(
      <Routes>
        <Route path="/account" element={<div>Customer Account</div>} />
        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<div>Admin Secret Console</div>} />
        </Route>
      </Routes>,
      { initialEntries: ["/admin"] }
    );

    expect(await screen.findByText("Customer Account")).toBeInTheDocument();
    expect(screen.queryByText("Admin Secret Console")).not.toBeInTheDocument();
  });

  it("blocks staff role from AdminRoute (strict ONE ADMIN policy)", async () => {
    authApi.me.mockResolvedValue({
      data: { id: "u-staff", fullName: "Staff User", email: "s@example.com", role: "staff" },
    });

    renderWithProviders(
      <Routes>
        <Route path="/account" element={<div>Customer Account</div>} />
        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<div>Admin Secret Console</div>} />
        </Route>
      </Routes>,
      { initialEntries: ["/admin"] }
    );

    expect(await screen.findByText("Customer Account")).toBeInTheDocument();
    expect(screen.queryByText("Admin Secret Console")).not.toBeInTheDocument();
  });

  it("allows admin role into AdminRoute", async () => {
    authApi.me.mockResolvedValue({
      data: { id: "u-admin", fullName: "Store Admin", email: "admin@example.com", role: "admin" },
    });

    renderWithProviders(
      <Routes>
        <Route path="/account" element={<div>Customer Account</div>} />
        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<div>Admin Secret Console</div>} />
        </Route>
      </Routes>,
      { initialEntries: ["/admin"] }
    );

    expect(await screen.findByText("Admin Secret Console")).toBeInTheDocument();
  });
});

describe("LoginPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authApi.me.mockRejectedValue(new ApiError("Unauthorized", { status: 401 }));
    cartApi.get.mockResolvedValue({ data: { items: [], itemCount: 0, totalPaise: 0 } });
    wishlistApi.list.mockResolvedValue({ data: [] });
  });

  it("renders server error message when login fails", async () => {
    authApi.login.mockRejectedValue(
      new ApiError("Invalid email or password", { status: 401, code: "INVALID_CREDENTIALS" })
    );

    renderWithProviders(
      <Routes>
        <Route path="/login" element={<LoginPage />} />
      </Routes>,
      { initialEntries: ["/login"] }
    );

    await userEvent.type(screen.getByPlaceholderText("Enter your email"), "wrong@example.com");
    await userEvent.type(screen.getByPlaceholderText("Enter your password"), "wrongpass");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByText("Invalid email or password")).toBeInTheDocument();
    });
  });
});
