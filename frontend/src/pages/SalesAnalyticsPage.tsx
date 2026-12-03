import { useEffect, useState } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, AreaChart, Area, Cell,
} from "recharts";
import { TrendingUp, RefreshCw } from "lucide-react";
import DashboardLayout from "../components/layout/DashboardLayout";
import KPICard from "../components/ui/KPICard";
import LoadingSpinner from "../components/ui/LoadingSpinner";
import ErrorMessage from "../components/ui/ErrorMessage";
import EmptyState from "../components/ui/EmptyState";
import api from "../services/api";
import type { KPISummary, CategoryBreakdown, RegionPerformance, RevenueTrendPoint } from "../types";
import { formatCurrency, formatCurrencyShort, formatNumber } from "../utils/format";
import { DollarSign, ShoppingCart, Percent } from "lucide-react";

const COLORS = ["#c9a45c", "#6f93b8", "#6aa8a0", "#6fae8c", "#d9a441", "#c96a5f"];

export default function SalesAnalyticsPage() {
  const [data, setData] = useState<{ kpi: KPISummary; categories: CategoryBreakdown[]; regions: RegionPerformance[] } | null>(null);
  const [trend, setTrend] = useState<RevenueTrendPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [granularity, setGranularity] = useState<"monthly" | "weekly" | "daily">("monthly");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [salesRes, trendRes] = await Promise.all([
        api.get("/analytics/sales"),
        api.get(`/dashboard/revenue-trend?granularity=${granularity}`),
      ]);
      setData(salesRes.data);
      setTrend(trendRes.data);
    } catch {
      setError("Failed to load sales analytics.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [granularity]);

  return (
    <DashboardLayout>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-white">Sales Analytics</h1>
          <p className="text-sm text-slate-400">Revenue, profit, and category performance</p>
        </div>
        <button onClick={load} className="btn-secondary flex items-center gap-2 text-sm">
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {loading && <LoadingSpinner text="Calculating analytics…" />}
      {error && <ErrorMessage message={error} retry={load} />}

      {!loading && !error && data?.kpi.total_orders === 0 && (
        <EmptyState
          icon={TrendingUp}
          title="No sales data"
          description="Upload a sales file to see detailed analytics."
        />
      )}

      {!loading && !error && data && data.kpi.total_orders > 0 && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <KPICard title="Total Revenue" value={formatCurrency(data.kpi.total_revenue)} icon={DollarSign} color="blue" />
            <KPICard title="Total Profit" value={formatCurrency(data.kpi.total_profit)} icon={TrendingUp} color="green" />
            <KPICard title="Orders" value={formatNumber(data.kpi.total_orders)} icon={ShoppingCart} color="cyan" />
            <KPICard
              title="Profit Margin"
              value={data.kpi.profit_margin !== null ? `${data.kpi.profit_margin.toFixed(1)}%` : "N/A"}
              icon={Percent}
              color="purple"
            />
          </div>

          {/* Revenue Trend */}
          <div className="card mb-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-slate-200">Revenue & Profit Trend</h2>
              <div className="flex gap-1">
                {(["monthly", "weekly", "daily"] as const).map((g) => (
                  <button
                    key={g}
                    onClick={() => setGranularity(g)}
                    className={`text-xs px-3 py-1 rounded-lg transition-colors capitalize ${
                      granularity === g ? "bg-brand-blue text-navy-950" : "bg-navy-700 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={trend}>
                <defs>
                  <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#c9a45c" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#c9a45c" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="prf" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6f93b8" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#6f93b8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1c2026" />
                <XAxis dataKey="period" tick={{ fill: "#7a828e", fontSize: 11 }} />
                <YAxis tick={{ fill: "#7a828e", fontSize: 11 }} tickFormatter={formatCurrencyShort} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#111418", border: "1px solid #1c2026", borderRadius: "8px" }}
                  labelStyle={{ color: "#9aa1ac" }}
                  itemStyle={{ color: "#e2e5ea" }}
                  cursor={{ stroke: "rgba(201,164,92,0.28)", strokeWidth: 1 }}
                  formatter={(v: unknown) => [formatCurrency(v as number), ""]}
                />
                <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#c9a45c" fill="url(#rev)" strokeWidth={2} />
                <Area type="monotone" dataKey="profit" name="Profit" stroke="#6f93b8" fill="url(#prf)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-5">
            {/* Category Bar Chart */}
            <div className="card">
              <h2 className="text-sm font-semibold text-slate-200 mb-4">Revenue by Category</h2>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={data.categories} layout="vertical" margin={{ left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1c2026" horizontal={false} />
                  <XAxis type="number" tick={{ fill: "#7a828e", fontSize: 10 }} tickFormatter={formatCurrencyShort} />
                  <YAxis type="category" dataKey="category" tick={{ fill: "#9aa1ac", fontSize: 10 }} width={100} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#111418", border: "1px solid #1c2026", borderRadius: "8px" }}
                    labelStyle={{ color: "#9aa1ac" }}
                    itemStyle={{ color: "#e2e5ea" }}
                    cursor={{ fill: "rgba(201,164,92,0.06)" }}
                    formatter={(v: unknown) => [formatCurrency(v as number), "Revenue"]}
                  />
                  <Bar dataKey="revenue" radius={[0, 4, 4, 0]}>
                    {data.categories.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Region Table */}
            <div className="card">
              <h2 className="text-sm font-semibold text-slate-200 mb-4">Region Performance</h2>
              <div className="space-y-2">
                {data.regions.map((r, i) => (
                  <div key={r.region} className="flex items-center gap-3">
                    <span className="text-xs text-slate-500 w-5">{i + 1}</span>
                    <div className="flex-1">
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-slate-200">{r.region}</span>
                        <span className="text-slate-400">{formatCurrency(r.revenue)}</span>
                      </div>
                      <div className="h-1.5 bg-navy-700 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${((r.revenue / (data.regions[0]?.revenue || 1)) * 100).toFixed(1)}%`,
                            backgroundColor: COLORS[i % COLORS.length],
                          }}
                        />
                      </div>
                    </div>
                    <span className="text-xs text-slate-500 w-14 text-right">{r.orders} orders</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </DashboardLayout>
  );
}
