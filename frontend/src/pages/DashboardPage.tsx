import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  DollarSign, TrendingUp, ShoppingCart, Package,
  Upload, RefreshCw, ArrowRight, Database,
} from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from "recharts";
import DashboardLayout from "../components/layout/DashboardLayout";
import KPICard from "../components/ui/KPICard";
import LoadingSpinner from "../components/ui/LoadingSpinner";
import ErrorMessage from "../components/ui/ErrorMessage";
import EmptyState from "../components/ui/EmptyState";
import api from "../services/api";
import type { KPISummary, RevenueTrendPoint, CategoryBreakdown, Dataset } from "../types";
import { formatCurrency, formatCurrencyShort, formatPercent, formatNumber, formatDate } from "../utils/format";

const PIE_COLORS = ["#c9a45c", "#6f93b8", "#6aa8a0", "#6fae8c", "#d9a441", "#c96a5f"];

export default function DashboardPage() {
  const [kpi, setKpi] = useState<KPISummary | null>(null);
  const [trend, setTrend] = useState<RevenueTrendPoint[]>([]);
  const [categories, setCategories] = useState<CategoryBreakdown[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Dataset selector
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [selectedDataset, setSelectedDataset] = useState<number | null>(null);
  const [showSelector, setShowSelector] = useState(false);

  const [searchParams] = useSearchParams();

  // Load list of completed datasets
  const loadDatasets = async () => {
    try {
      const { data } = await api.get<Dataset[]>("/uploads");
      const completed = data.filter((d) => d.status === "completed");
      setDatasets(completed);
    } catch {
      // non-fatal
    }
  };

  const load = async (datasetId?: number | null) => {
    setLoading(true);
    setError("");
    const params = datasetId ? `?dataset_id=${datasetId}` : "";
    try {
      const [kpiRes, trendRes, catRes] = await Promise.all([
        api.get(`/dashboard/summary${params}`),
        api.get(`/dashboard/revenue-trend${params}`),
        api.get(`/dashboard/category-breakdown${params}`),
      ]);
      setKpi(kpiRes.data);
      setTrend(trendRes.data);
      setCategories(catRes.data);
    } catch {
      setError("Failed to load dashboard data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDatasets();
    // Read dataset_id from URL if coming from History page
    const urlDatasetId = searchParams.get("dataset_id");
    const initId = urlDatasetId ? parseInt(urlDatasetId) : null;
    setSelectedDataset(initId);
    load(initId);
  }, []);

  const handleDatasetChange = (id: number | null) => {
    setSelectedDataset(id);
    setShowSelector(false);
    load(id);
  };

  const selectedName = selectedDataset
    ? datasets.find((d) => d.id === selectedDataset)?.original_filename ?? "Selected Dataset"
    : "All Datasets";

  const noData = !loading && !error && kpi?.total_orders === 0;

  return (
    <DashboardLayout>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-xl font-bold text-white">Overview</h1>
          <p className="text-sm text-slate-400">
            {selectedDataset
              ? `Viewing: ${selectedName}`
              : "All uploaded datasets combined"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* Dataset Selector */}
          <div className="relative">
            <button
              onClick={() => setShowSelector((p) => !p)}
              className="btn-secondary flex items-center gap-2 text-sm"
            >
              <Database className="w-4 h-4" />
              {selectedDataset ? "Switch Dataset" : "Select Dataset"}
            </button>
            {showSelector && (
              <div className="absolute right-0 mt-1 w-72 bg-navy-800 border border-navy-700 rounded-xl shadow-xl z-50 overflow-hidden">
                <div className="px-3 py-2 border-b border-navy-700">
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Choose Dataset</p>
                </div>
                {/* All datasets option */}
                <button
                  onClick={() => handleDatasetChange(null)}
                  className={`w-full text-left px-4 py-3 text-sm hover:bg-navy-700 transition-colors flex items-center justify-between ${
                    !selectedDataset ? "text-brand-blue" : "text-slate-200"
                  }`}
                >
                  <span>📊 All Datasets Combined</span>
                  {!selectedDataset && <span className="text-xs text-brand-blue">Active</span>}
                </button>
                {datasets.length === 0 && (
                  <p className="px-4 py-3 text-xs text-slate-500">No completed uploads yet</p>
                )}
                {datasets.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => handleDatasetChange(d.id)}
                    className={`w-full text-left px-4 py-2.5 text-sm hover:bg-navy-700 transition-colors border-t border-navy-700/50 ${
                      selectedDataset === d.id ? "text-brand-blue" : "text-slate-200"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="truncate max-w-[180px]">{d.original_filename}</span>
                      {selectedDataset === d.id && <span className="text-xs text-brand-blue ml-2">Active</span>}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {d.valid_rows.toLocaleString()} rows · {formatDate(d.created_at)}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>



          <button
            onClick={() => load(selectedDataset)}
            className="btn-secondary flex items-center gap-2 text-sm"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </div>
      </div>

      {/* Active filter badge */}
      {selectedDataset && (
        <div className="mb-4 inline-flex items-center gap-2 px-3 py-1.5 bg-brand-blue/10 border border-brand-blue/30 rounded-full text-xs text-brand-blue">
          <Database className="w-3 h-3" />
          Filtered to: <strong>{selectedName}</strong>
          <button
            onClick={() => handleDatasetChange(null)}
            className="ml-1 hover:text-white"
          >✕</button>
        </div>
      )}

      {loading && <LoadingSpinner text="Loading dashboard…" />}
      {error && <ErrorMessage message={error} retry={() => load(selectedDataset)} />}

      {noData && (
        <EmptyState
          icon={Upload}
          title="No data yet"
          description="Upload your first sales CSV or Excel file to see your analytics dashboard."
          action={
            <Link to="/upload" className="btn-primary flex items-center gap-2">
              <Upload className="w-4 h-4" /> Upload Sales Data
            </Link>
          }
        />
      )}

      {!loading && !error && kpi && kpi.total_orders > 0 && (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <KPICard
              title="Total Revenue"
              value={formatCurrency(kpi.total_revenue)}
              icon={DollarSign}
              trend={kpi.revenue_growth !== null ? `${formatPercent(kpi.revenue_growth)} vs prev` : undefined}
              trendUp={(kpi.revenue_growth ?? 0) >= 0}
              color="blue"
            />
            <KPICard
              title="Total Profit"
              value={formatCurrency(kpi.total_profit)}
              icon={TrendingUp}
              trend={kpi.profit_margin !== null ? `${kpi.profit_margin?.toFixed(1)}% margin` : undefined}
              trendUp={(kpi.profit_margin ?? 0) > 0}
              color="green"
            />
            <KPICard
              title="Total Orders"
              value={formatNumber(kpi.total_orders)}
              icon={ShoppingCart}
              color="cyan"
            />
            <KPICard
              title="Avg Order Value"
              value={formatCurrency(kpi.avg_order_value)}
              icon={Package}
              color="purple"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">
            {/* Revenue Trend */}
            <div className="card lg:col-span-2">
              <h2 className="text-sm font-semibold text-slate-200 mb-4">Revenue Trend</h2>
              {trend.length > 0 ? (
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={trend} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#c9a45c" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#c9a45c" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6f93b8" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#6f93b8" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1c2026" />
                    <XAxis dataKey="period" tick={{ fill: "#7a828e", fontSize: 11 }} />
                    <YAxis tick={{ fill: "#7a828e", fontSize: 11 }} tickFormatter={formatCurrencyShort} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#111418", border: "1px solid #1c2026", borderRadius: "8px" }}
                      itemStyle={{ color: "#e2e5ea" }}
                      cursor={{ stroke: "rgba(201,164,92,0.28)", strokeWidth: 1 }}
                      labelStyle={{ color: "#9aa1ac" }}
                      formatter={(v: unknown) => [formatCurrency(v as number), ""]}
                    />
                    <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#c9a45c" fill="url(#revGrad)" strokeWidth={2} />
                    <Area type="monotone" dataKey="profit" name="Profit" stroke="#6f93b8" fill="url(#profitGrad)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-slate-500 text-sm py-10 text-center">Not enough date data for trend chart</p>
              )}
            </div>

            {/* Category Breakdown */}
            <div className="card">
              <h2 className="text-sm font-semibold text-slate-200 mb-4">Sales by Category</h2>
              {categories.length > 0 ? (
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie
                      data={categories}
                      dataKey="revenue"
                      nameKey="category"
                      cx="50%"
                      cy="45%"
                      outerRadius={70}
                      innerRadius={40}
                    >
                      {categories.map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ backgroundColor: "#111418", border: "1px solid #1c2026", borderRadius: "8px" }}
                      labelStyle={{ color: "#9aa1ac" }}
                      itemStyle={{ color: "#e2e5ea" }}
                      formatter={(v: unknown) => [formatCurrency(v as number), "Revenue"]}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: "11px", color: "#9aa1ac" }}
                      formatter={(value) => value.length > 15 ? value.substring(0, 15) + "…" : value}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-slate-500 text-sm py-10 text-center">No category data</p>
              )}
            </div>
          </div>

          {/* Quick Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="card">
              <p className="text-xs text-slate-400 mb-1">Best-Selling Product</p>
              <p className="text-sm font-semibold text-white">{kpi.best_selling_product || "N/A"}</p>
            </div>
            <div className="card">
              <p className="text-xs text-slate-400 mb-1">Top Region</p>
              <p className="text-sm font-semibold text-white">{kpi.top_region || "N/A"}</p>
            </div>
            <div className="card">
              <p className="text-xs text-slate-400 mb-1">Total Units Sold</p>
              <p className="text-sm font-semibold text-white">{formatNumber(kpi.total_units_sold)}</p>
            </div>
          </div>

          {/* Quick links */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
            {[
              { to: "/analytics/sales", label: "Sales Analytics" },
              { to: "/analytics/products", label: "Products" },
              { to: "/ai/insights", label: "AI Insights" },
              { to: "/reports", label: "Download Report" },
            ].map(({ to, label }) => (
              <Link
                key={to}
                to={to}
                className="card flex items-center justify-between hover:border-brand-blue/40 transition-colors text-sm font-medium text-slate-300 hover:text-white"
              >
                {label}
                <ArrowRight className="w-4 h-4 text-slate-500" />
              </Link>
            ))}
          </div>
        </>
      )}
    </DashboardLayout>
  );
}
