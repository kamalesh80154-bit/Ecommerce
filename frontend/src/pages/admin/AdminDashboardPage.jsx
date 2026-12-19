import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  IndianRupee,
  Package,
  Pencil,
  RefreshCw,
  ShoppingBag,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PageLoader, StatusBadge } from "../../components/common/UI";
import { adminApi } from "../../services/api";
import { getErrorMessage } from "../../services/apiClient";
import { formatDate, formatINRFromPaise, formatStatusLabel } from "../../utils/format";

export function AdminDashboardPage() {
  const [dashboard, setDashboard] = useState(null);
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [dashRes, salesRes] = await Promise.allSettled([
        adminApi.dashboard(),
        adminApi.salesReport({ groupBy: "day" }),
      ]);
      if (dashRes.status === "fulfilled") {
        setDashboard(dashRes.value.data);
      } else {
        setError(getErrorMessage(dashRes.reason));
      }
      if (salesRes.status === "fulfilled") {
        setSales(
          (salesRes.value.data?.timeline || []).map((t) => ({
            ...t,
            label: formatDate(t.period, { day: "numeric", month: "short" }),
          }))
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <PageLoader label="Loading store metrics..." />;

  if (error || !dashboard) {
    return (
      <div className="alert alert-danger d-flex flex-wrap align-items-center justify-content-between gap-2">
        <span>{error || "Unable to load admin dashboard metrics."}</span>
        <button type="button" className="btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1" onClick={load}>
          <RefreshCw size={14} /> Retry
        </button>
      </div>
    );
  }

  const { kpis, ordersByStatus = [], topProducts = [], recentOrders = [] } = dashboard;

  const kpiCards = [
    {
      label: "Paid Revenue",
      value: formatINRFromPaise(kpis.paidRevenuePaise, { whole: true }),
      icon: IndianRupee,
      bg: "#f0fdf4",
      color: "#15803d",
    },
    {
      label: "Total Orders",
      value: kpis.totalOrders,
      icon: ShoppingBag,
      bg: "#eff6ff",
      color: "#1d4ed8",
    },
    {
      label: "Open Orders",
      value: kpis.openOrders,
      icon: RefreshCw,
      bg: "#fef3c7",
      color: "#b45309",
    },
    {
      label: "Active Customers",
      value: kpis.activeCustomers,
      icon: Users,
      bg: "#f5f3ff",
      color: "#6d28d9",
    },
    {
      label: "Active Products",
      value: kpis.activeProducts,
      icon: Package,
      bg: "#ecfeff",
      color: "#0e7490",
    },
    {
      label: "Low Stock Alerts",
      value: kpis.lowStockItems,
      icon: AlertTriangle,
      bg: kpis.lowStockItems > 0 ? "#fef2f2" : "#f8fafc",
      color: kpis.lowStockItems > 0 ? "#b91c1c" : "#475569",
    },
  ];

  const statusChartData = ordersByStatus.map((s) => ({
    status: formatStatusLabel(s.status),
    count: Number(s.count || 0),
  }));

  return (
    <div className="d-flex flex-column gap-4 ss-fade-in">
      {/* Header + Quick Action Banner */}
      <div
        className="rounded-4 p-4 text-white d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3"
        style={{ background: "linear-gradient(135deg, #0e223d 0%, #19355c 60%, #1d4ed8 100%)" }}
      >
        <div>
          <span className="badge text-dark mb-2" style={{ backgroundColor: "#fbbf24", fontSize: "0.68rem" }}>
            Single-Vendor Store Control
          </span>
          <h1 className="h4 fw-extrabold font-display mb-1">Admin Dashboard</h1>
          <p className="small text-white-50 mb-0">
            Live metrics directly from your PostgreSQL backend. Edit product cards, manage orders, and track stock.
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2 flex-shrink-0">
          <Link to="/admin/products" className="btn btn-ss-amber btn-sm d-inline-flex align-items-center gap-1 px-3 py-2">
            <Pencil size={14} /> Edit Product Cards
          </Link>
          <Link to="/admin/orders" className="btn btn-light btn-sm fw-semibold d-inline-flex align-items-center gap-1 px-3 py-2">
            Manage Orders <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      {/* 6 KPI Cards */}
      <div className="row g-3">
        {kpiCards.map(({ label, value, icon: Icon, bg, color }) => (
          <div className="col-6 col-md-4 col-xl-2" key={label}>
            <div className="ss-card p-3 h-100 d-flex flex-column justify-content-between">
              <div className="d-flex align-items-center justify-content-between mb-2">
                <span className="text-secondary fw-semibold" style={{ fontSize: "0.72rem" }}>
                  {label}
                </span>
                <div
                  className="rounded-3 d-inline-flex align-items-center justify-content-center"
                  style={{ width: 32, height: 32, backgroundColor: bg, color }}
                >
                  <Icon size={16} />
                </div>
              </div>
              <div className="h4 fw-extrabold mb-0 tabular-nums font-display">{value}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="row g-3">
        <div className="col-12 col-xl-7">
          <section className="ss-card p-3 p-md-4 h-100">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <div>
                <h2 className="h6 fw-bold mb-0 font-display">Daily Sales Trend</h2>
                <span className="small text-secondary">Gross sales (non-cancelled orders)</span>
              </div>
              <Link to="/admin/reports" className="small fw-semibold text-decoration-none">
                Full reports →
              </Link>
            </div>
            {sales.length === 0 ? (
              <div className="text-center text-secondary small py-5">No completed sales recorded yet.</div>
            ) : (
              <div style={{ width: "100%", height: 260 }}>
                <ResponsiveContainer>
                  <AreaChart data={sales}>
                    <defs>
                      <linearGradient id="ssSalesGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#1d4ed8" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#1d4ed8" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748b" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#64748b" }} tickFormatter={(v) => `₹${v}`} />
                    <Tooltip
                      formatter={(val) => [`₹${Number(val).toLocaleString("en-IN")}`, "Gross Sales"]}
                      contentStyle={{ borderRadius: 10, borderColor: "#e2e8f0", fontSize: 12 }}
                    />
                    <Area
                      type="monotone"
                      dataKey="grossSales"
                      stroke="#1d4ed8"
                      strokeWidth={2}
                      fill="url(#ssSalesGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>
        </div>

        <div className="col-12 col-xl-5">
          <section className="ss-card p-3 p-md-4 h-100">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <div>
                <h2 className="h6 fw-bold mb-0 font-display">Orders by Status</h2>
                <span className="small text-secondary">Distribution across lifecycle</span>
              </div>
              <Link to="/admin/inventory" className="small fw-semibold text-decoration-none d-inline-flex align-items-center gap-1">
                <Boxes size={13} /> Stock
              </Link>
            </div>
            {statusChartData.length === 0 ? (
              <div className="text-center text-secondary small py-5">No orders placed yet.</div>
            ) : (
              <div style={{ width: "100%", height: 260 }}>
                <ResponsiveContainer>
                  <BarChart data={statusChartData} margin={{ bottom: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="status"
                      tick={{ fontSize: 10, fill: "#64748b" }}
                      interval={0}
                      angle={-20}
                      textAnchor="end"
                    />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} />
                    <Tooltip contentStyle={{ borderRadius: 10, borderColor: "#e2e8f0", fontSize: 12 }} />
                    <Bar dataKey="count" name="Orders" fill="#0e223d" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Recent Orders & Top Products */}
      <div className="row g-3">
        <div className="col-12 col-xl-8">
          <section className="ss-card p-3 p-md-4 h-100">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h2 className="h6 fw-bold mb-0 font-display">Recent Orders</h2>
              <Link to="/admin/orders" className="small fw-semibold text-decoration-none">
                View all →
              </Link>
            </div>
            {recentOrders.length === 0 ? (
              <p className="small text-secondary mb-0">No orders yet.</p>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0 small">
                  <thead className="table-light">
                    <tr>
                      <th>Order #</th>
                      <th>Customer</th>
                      <th>Status</th>
                      <th>Payment</th>
                      <th className="text-end">Total</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentOrders.map((ord) => (
                      <tr key={ord.id}>
                        <td className="font-mono-code fw-semibold">{ord.orderNumber}</td>
                        <td>
                          <div className="fw-medium">{ord.customerName}</div>
                          <div className="text-secondary" style={{ fontSize: "0.7rem" }}>
                            {ord.customerEmail || "—"}
                          </div>
                        </td>
                        <td><StatusBadge status={ord.status} /></td>
                        <td><StatusBadge status={ord.paymentStatus} /></td>
                        <td className="text-end fw-bold tabular-nums">{formatINRFromPaise(ord.totalPaise)}</td>
                        <td className="text-secondary">{formatDate(ord.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <div className="col-12 col-xl-4">
          <section className="ss-card p-3 p-md-4 h-100">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h2 className="h6 fw-bold mb-0 font-display">Top Selling Products</h2>
              <Link to="/admin/products" className="small fw-semibold text-decoration-none">
                Catalog →
              </Link>
            </div>
            {topProducts.length === 0 ? (
              <p className="small text-secondary mb-0">No product sales recorded yet.</p>
            ) : (
              <div className="list-group list-group-flush">
                {topProducts.map((p, idx) => (
                  <div
                    key={p.productId || idx}
                    className="list-group-item px-0 d-flex align-items-center justify-content-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="small fw-semibold text-truncate">{p.productName}</div>
                      <div className="text-secondary tabular-nums" style={{ fontSize: "0.72rem" }}>
                        {p.unitsSold} unit{p.unitsSold === 1 ? "" : "s"} sold
                      </div>
                    </div>
                    <strong className="small tabular-nums flex-shrink-0" style={{ color: "#15803d" }}>
                      {formatINRFromPaise(p.grossRevenuePaise, { whole: true })}
                    </strong>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
