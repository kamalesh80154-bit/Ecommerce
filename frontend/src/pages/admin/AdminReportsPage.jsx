import { useCallback, useEffect, useState } from "react";
import { Download, IndianRupee, RefreshCw, RotateCcw, TrendingUp } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PageLoader } from "../../components/common/UI";
import { useToast } from "../../context/ToastContext";
import { adminApi } from "../../services/api";
import { getErrorMessage } from "../../services/apiClient";
import { formatDate, formatINRFromPaise } from "../../utils/format";

export function AdminReportsPage() {
  const toast = useToast();
  const [groupBy, setGroupBy] = useState("day");
  const [sales, setSales] = useState({ timeline: [], byCategory: [] });
  const [revenue, setRevenue] = useState({ summary: { grossCapturedPaise: 0, totalRefundedPaise: 0, netRevenuePaise: 0 }, timeline: [] });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [salesRes, revRes] = await Promise.all([
        adminApi.salesReport({ groupBy }),
        adminApi.revenueReport({ groupBy }),
      ]);
      setSales(salesRes.data || { timeline: [], byCategory: [] });
      setRevenue(revRes.data || { summary: { grossCapturedPaise: 0, totalRefundedPaise: 0, netRevenuePaise: 0 }, timeline: [] });
    } catch (err) {
      toast.error("Failed to generate reports", getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [groupBy, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleExportCsv = () => {
    const header = ["Period", "Orders", "Gross Sales (INR)", "Total Discount (INR)"];
    const rows = (sales.timeline || []).map((t) => [
      formatDate(t.period, groupBy === "month" ? { month: "short", year: "numeric" } : { day: "2-digit", month: "short", year: "numeric" }),
      t.orderCount,
      (Number(t.grossSalesPaise || 0) / 100).toFixed(2),
      (Number(t.totalDiscountPaise || 0) / 100).toFixed(2),
    ]);
    const csv = [header, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `shopsphere-sales-${groupBy}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("CSV exported");
  };

  if (loading) return <PageLoader label="Generating reports..." />;

  const salesChartData = (sales.timeline || []).map((t) => ({
    label: formatDate(t.period, groupBy === "month" ? { month: "short", year: "2-digit" } : { day: "numeric", month: "short" }),
    grossSales: Number(t.grossSales || 0),
    orderCount: t.orderCount,
  }));

  const categoryChartData = (sales.byCategory || []).map((c) => ({
    name: c.categoryName,
    revenue: Number(c.revenue || 0),
    units: c.unitsSold,
  }));

  const summary = revenue.summary || {};

  return (
    <div className="d-flex flex-column gap-4 ss-fade-in">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div>
          <h1 className="h4 fw-extrabold font-display mb-1">Sales &amp; Revenue Reports</h1>
          <p className="small text-secondary mb-0">
            Real-time financial breakdowns aggregated by PostgreSQL.
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <div className="btn-group btn-group-sm" role="group" aria-label="Group report by">
            <button type="button" className={`btn ${groupBy === "day" ? "btn-ss-navy" : "btn-outline-secondary"}`} onClick={() => setGroupBy("day")}>
              Daily
            </button>
            <button type="button" className={`btn ${groupBy === "month" ? "btn-ss-navy" : "btn-outline-secondary"}`} onClick={() => setGroupBy("month")}>
              Monthly
            </button>
          </div>
          <button type="button" className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1" onClick={load}>
            <RefreshCw size={13} /> Refresh
          </button>
          <button type="button" className="btn btn-sm btn-ss-amber d-inline-flex align-items-center gap-1" onClick={handleExportCsv}>
            <Download size={13} /> Export CSV
          </button>
        </div>
      </div>

      {/* Revenue Summary KPIs */}
      <div className="row g-3">
        <div className="col-md-4">
          <div className="ss-card p-3 p-md-4 h-100">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <span className="small fw-semibold text-secondary">Gross Captured</span>
              <IndianRupee size={18} className="text-primary" />
            </div>
            <div className="h3 fw-extrabold tabular-nums font-display mb-0">
              {formatINRFromPaise(summary.grossCapturedPaise, { whole: true })}
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="ss-card p-3 p-md-4 h-100">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <span className="small fw-semibold text-secondary">Total Refunded</span>
              <RotateCcw size={18} className="text-danger" />
            </div>
            <div className="h3 fw-extrabold tabular-nums font-display text-danger mb-0">
              {formatINRFromPaise(summary.totalRefundedPaise, { whole: true })}
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="ss-card p-3 p-md-4 h-100">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <span className="small fw-semibold text-secondary">Net Revenue</span>
              <TrendingUp size={18} style={{ color: "#15803d" }} />
            </div>
            <div className="h3 fw-extrabold tabular-nums font-display mb-0" style={{ color: "#15803d" }}>
              {formatINRFromPaise(summary.netRevenuePaise, { whole: true })}
            </div>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="row g-3">
        <div className="col-12 col-xl-7">
          <section className="ss-card p-3 p-md-4 h-100">
            <h2 className="h6 fw-bold font-display mb-3">Sales Timeline ({groupBy === "month" ? "Monthly" : "Daily"})</h2>
            {salesChartData.length === 0 ? (
              <div className="text-center text-secondary small py-5">No sales data yet.</div>
            ) : (
              <div style={{ width: "100%", height: 290 }}>
                <ResponsiveContainer>
                  <BarChart data={salesChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748b" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#64748b" }} tickFormatter={(v) => `₹${v}`} />
                    <Tooltip
                      formatter={(val, name) => [name === "grossSales" ? `₹${Number(val).toLocaleString("en-IN")}` : val, name === "grossSales" ? "Gross Sales" : "Orders"]}
                      contentStyle={{ borderRadius: 10, borderColor: "#e2e8f0", fontSize: 12 }}
                    />
                    <Bar dataKey="grossSales" fill="#1d4ed8" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>
        </div>

        <div className="col-12 col-xl-5">
          <section className="ss-card p-3 p-md-4 h-100">
            <h2 className="h6 fw-bold font-display mb-3">Revenue by Category</h2>
            {categoryChartData.length === 0 ? (
              <div className="text-center text-secondary small py-5">No category sales yet.</div>
            ) : (
              <div style={{ width: "100%", height: 290 }}>
                <ResponsiveContainer>
                  <BarChart data={categoryChartData} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis type="number" tick={{ fontSize: 11, fill: "#64748b" }} tickFormatter={(v) => `₹${v}`} />
                    <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11, fill: "#334155" }} />
                    <Tooltip
                      formatter={(val) => [`₹${Number(val).toLocaleString("en-IN")}`, "Revenue"]}
                      contentStyle={{ borderRadius: 10, borderColor: "#e2e8f0", fontSize: 12 }}
                    />
                    <Bar dataKey="revenue" fill="#0e223d" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
