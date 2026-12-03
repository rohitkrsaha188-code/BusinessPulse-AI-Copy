import { useEffect, useState } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell,
} from "recharts";
import { Package, RefreshCw, TrendingUp, TrendingDown } from "lucide-react";
import DashboardLayout from "../components/layout/DashboardLayout";
import LoadingSpinner from "../components/ui/LoadingSpinner";
import ErrorMessage from "../components/ui/ErrorMessage";
import EmptyState from "../components/ui/EmptyState";
import api from "../services/api";
import type { ProductPerformance } from "../types";
import { formatCurrency, formatCurrencyShort, formatNumber } from "../utils/format";

const COLORS = ["#c9a45c", "#6f93b8", "#6aa8a0", "#6fae8c", "#d9a441", "#c96a5f", "#b5747f", "#8f8ab0"];

export default function ProductsPage() {
  const [products, setProducts] = useState<ProductPerformance[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get<ProductPerformance[]>("/analytics/products?limit=20");
      setProducts(data);
    } catch {
      setError("Failed to load product analytics.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const top5 = products.slice(0, 5);
  const bottom5 = [...products].sort((a, b) => a.revenue - b.revenue).slice(0, 5);

  return (
    <DashboardLayout>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-white">Product Analytics</h1>
          <p className="text-sm text-slate-400">Revenue, units, and profit by product</p>
        </div>
        <button onClick={load} className="btn-secondary flex items-center gap-2 text-sm">
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {loading && <LoadingSpinner text="Loading product data…" />}
      {error && <ErrorMessage message={error} retry={load} />}
      {!loading && !error && products.length === 0 && (
        <EmptyState icon={Package} title="No product data" description="Upload sales data to see product analytics." />
      )}

      {!loading && !error && products.length > 0 && (
        <>
          {/* Top & Bottom performers */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-6">
            <div className="card">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="w-4 h-4 text-green-400" />
                <h2 className="text-sm font-semibold text-slate-200">Top 5 Products by Revenue</h2>
              </div>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={top5} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#1c2026" horizontal={false} />
                  <XAxis type="number" tick={{ fill: "#7a828e", fontSize: 10 }} tickFormatter={formatCurrencyShort} />
                  <YAxis type="category" dataKey="product_name" tick={{ fill: "#9aa1ac", fontSize: 9 }} width={110} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#111418", border: "1px solid #1c2026", borderRadius: "8px" }}
                    labelStyle={{ color: "#9aa1ac" }}
                    itemStyle={{ color: "#e2e5ea" }}
                    cursor={{ fill: "rgba(201,164,92,0.06)" }}
                    formatter={(v: unknown) => [formatCurrency(v as number), "Revenue"]}
                  />
                  <Bar dataKey="revenue" radius={[0, 4, 4, 0]}>
                    {top5.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="card">
              <div className="flex items-center gap-2 mb-4">
                <TrendingDown className="w-4 h-4 text-red-400" />
                <h2 className="text-sm font-semibold text-slate-200">Bottom 5 Products</h2>
              </div>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={bottom5} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#1c2026" horizontal={false} />
                  <XAxis type="number" tick={{ fill: "#7a828e", fontSize: 10 }} tickFormatter={formatCurrencyShort} />
                  <YAxis type="category" dataKey="product_name" tick={{ fill: "#9aa1ac", fontSize: 9 }} width={110} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#111418", border: "1px solid #1c2026", borderRadius: "8px" }}
                    labelStyle={{ color: "#9aa1ac" }}
                    itemStyle={{ color: "#e2e5ea" }}
                    cursor={{ fill: "rgba(201,164,92,0.06)" }}
                    formatter={(v: unknown) => [formatCurrency(v as number), "Revenue"]}
                  />
                  <Bar dataKey="revenue" radius={[0, 4, 4, 0]} fill="#c96a5f" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Full Product Table */}
          <div className="card overflow-x-auto">
            <h2 className="text-sm font-semibold text-slate-200 mb-4">All Products</h2>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-navy-700 text-xs text-slate-400">
                  <th className="text-left pb-2 px-1">#</th>
                  <th className="text-left pb-2 px-2">Product</th>
                  <th className="text-left pb-2 px-2">Category</th>
                  <th className="text-right pb-2 px-2">Revenue</th>
                  <th className="text-right pb-2 px-2">Units</th>
                  <th className="text-right pb-2 px-2">Profit</th>
                  <th className="text-right pb-2 px-2">Orders</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p, i) => (
                  <tr key={p.product_name} className="border-b border-navy-700/40 hover:bg-navy-700/20">
                    <td className="py-2.5 px-1 text-slate-500 text-xs">{i + 1}</td>
                    <td className="py-2.5 px-2 font-medium text-slate-200">{p.product_name}</td>
                    <td className="py-2.5 px-2 text-slate-400 text-xs">{p.category || "—"}</td>
                    <td className="py-2.5 px-2 text-right text-green-400 font-semibold">{formatCurrency(p.revenue)}</td>
                    <td className="py-2.5 px-2 text-right text-slate-300">{formatNumber(p.units_sold)}</td>
                    <td className="py-2.5 px-2 text-right">
                      {p.profit !== null ? (
                        <span className={p.profit >= 0 ? "text-green-400" : "text-red-400"}>
                          {formatCurrency(p.profit)}
                        </span>
                      ) : (
                        <span className="text-slate-500">N/A</span>
                      )}
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-400">{p.orders}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </DashboardLayout>
  );
}
