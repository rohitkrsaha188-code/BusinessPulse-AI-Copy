import { useEffect, useState } from "react";
import { History, Trash2, Eye, BarChart2, TrendingUp } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import DashboardLayout from "../components/layout/DashboardLayout";
import LoadingSpinner from "../components/ui/LoadingSpinner";
import ErrorMessage from "../components/ui/ErrorMessage";
import EmptyState from "../components/ui/EmptyState";
import api from "../services/api";
import type { Dataset, RevenueTrendPoint } from "../types";
import { formatDate, formatFileSize, formatCurrency, formatCurrencyShort } from "../utils/format";

interface DatasetKPI {
  total_revenue: number | null;
  total_profit: number | null;
  total_orders: number;
  profit_margin: number | null;
}

export default function HistoryPage() {
  const navigate = useNavigate();
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState<number | null>(null);

  // Expanded dataset mini-chart
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [miniTrend, setMiniTrend] = useState<RevenueTrendPoint[]>([]);
  const [miniKpi, setMiniKpi] = useState<DatasetKPI | null>(null);
  const [miniLoading, setMiniLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get<Dataset[]>("/uploads");
      setDatasets(data);
    } catch {
      setError("Failed to load upload history.");
    } finally {
      setLoading(false);
    }
  };

  const loadMiniChart = async (datasetId: number) => {
    if (expandedId === datasetId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(datasetId);
    setMiniLoading(true);
    try {
      const [trendRes, kpiRes] = await Promise.all([
        api.get(`/dashboard/revenue-trend?dataset_id=${datasetId}`),
        api.get(`/dashboard/summary?dataset_id=${datasetId}`),
      ]);
      setMiniTrend(trendRes.data);
      setMiniKpi(kpiRes.data);
    } catch {
      setMiniTrend([]);
      setMiniKpi(null);
    } finally {
      setMiniLoading(false);
    }
  };

  const remove = async (id: number) => {
    if (!confirm("Delete this dataset? This cannot be undone.")) return;
    setDeleting(id);
    try {
      await api.delete(`/uploads/${id}`);
      setDatasets((prev) => prev.filter((d) => d.id !== id));
      if (expandedId === id) setExpandedId(null);
    } catch {
      alert("Delete failed.");
    } finally {
      setDeleting(null);
    }
  };

  useEffect(() => { load(); }, []);

  const statusBadge = (status: string) => {
    const cls: Record<string, string> = {
      completed: "badge-green",
      failed: "badge-red",
      processing: "badge-yellow",
      pending: "badge-blue",
    };
    return <span className={cls[status] || "badge"}>{status}</span>;
  };

  return (
    <DashboardLayout>
      <div className="mb-6">
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <History className="w-5 h-5 text-brand-blue" />
          Upload History
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Click <BarChart2 className="w-3.5 h-3.5 inline" /> on any completed dataset to view its graph without changing the main dashboard
        </p>
      </div>

      {loading && <LoadingSpinner text="Loading history…" />}
      {error && <ErrorMessage message={error} retry={load} />}
      {!loading && !error && datasets.length === 0 && (
        <EmptyState
          icon={History}
          title="No uploads yet"
          description="Your upload history will appear here after you upload your first file."
          action={<Link to="/upload" className="btn-primary">Upload Sales Data</Link>}
        />
      )}

      {!loading && !error && datasets.length > 0 && (
        <div className="space-y-3">
          {datasets.map((d) => (
            <div key={d.id} className="card p-0 overflow-hidden">
              {/* Row */}
              <div className="flex items-center gap-3 px-4 py-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-slate-200 text-sm truncate max-w-xs">
                      {d.original_filename}
                    </span>
                    <span className="uppercase text-xs text-slate-500 bg-navy-700 px-1.5 py-0.5 rounded">
                      {d.file_type}
                    </span>
                    {statusBadge(d.status)}
                  </div>
                  <div className="flex gap-3 mt-1 text-xs text-slate-500">
                    <span className="text-green-400">{d.valid_rows.toLocaleString()} valid rows</span>
                    {d.invalid_rows > 0 && <span className="text-yellow-400">{d.invalid_rows} skipped</span>}
                    <span>{formatFileSize(d.file_size)}</span>
                    <span>{formatDate(d.created_at)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1 flex-shrink-0">
                  {/* View graph button - only for completed */}
                  {d.status === "completed" && (
                    <button
                      onClick={() => loadMiniChart(d.id)}
                      className={`p-1.5 rounded hover:bg-navy-700 transition-colors ${
                        expandedId === d.id ? "text-brand-blue bg-navy-700" : "text-slate-400 hover:text-brand-blue"
                      }`}
                      title="View this dataset's graph"
                    >
                      <BarChart2 className="w-4 h-4" />
                    </button>
                  )}
                  {/* View dashboard filtered to this dataset */}
                  {d.status === "completed" && (
                    <button
                      onClick={() => navigate(`/dashboard?dataset_id=${d.id}`)}
                      className="p-1.5 text-slate-400 hover:text-green-400 rounded hover:bg-navy-700 transition-colors"
                      title="Open full dashboard for this dataset"
                    >
                      <TrendingUp className="w-4 h-4" />
                    </button>
                  )}
                  <Link
                    to={`/upload/${d.id}/preview`}
                    className="p-1.5 text-slate-400 hover:text-brand-blue rounded hover:bg-navy-700 transition-colors"
                    title="Preview data"
                  >
                    <Eye className="w-4 h-4" />
                  </Link>
                  <button
                    onClick={() => remove(d.id)}
                    disabled={deleting === d.id}
                    className="p-1.5 text-slate-400 hover:text-red-400 rounded hover:bg-navy-700 disabled:opacity-50 transition-colors"
                    title="Delete dataset"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Expanded mini chart */}
              {expandedId === d.id && (
                <div className="border-t border-navy-700 bg-navy-900/50 px-4 py-4">
                  {miniLoading ? (
                    <LoadingSpinner size="sm" text="Loading chart…" />
                  ) : (
                    <>
                      {/* Mini KPIs */}
                      {miniKpi && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                          <div className="bg-navy-800 rounded-lg p-3">
                            <p className="text-xs text-slate-400 mb-0.5">Revenue</p>
                            <p className="text-sm font-bold text-white">{formatCurrency(miniKpi.total_revenue)}</p>
                          </div>
                          <div className="bg-navy-800 rounded-lg p-3">
                            <p className="text-xs text-slate-400 mb-0.5">Profit</p>
                            <p className="text-sm font-bold text-green-400">{formatCurrency(miniKpi.total_profit)}</p>
                          </div>
                          <div className="bg-navy-800 rounded-lg p-3">
                            <p className="text-xs text-slate-400 mb-0.5">Orders</p>
                            <p className="text-sm font-bold text-white">{miniKpi.total_orders.toLocaleString()}</p>
                          </div>
                          <div className="bg-navy-800 rounded-lg p-3">
                            <p className="text-xs text-slate-400 mb-0.5">Margin</p>
                            <p className="text-sm font-bold text-blue-400">
                              {miniKpi.profit_margin !== null ? `${miniKpi.profit_margin.toFixed(1)}%` : "N/A"}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Revenue trend chart */}
                      {miniTrend.length > 0 ? (
                        <>
                          <p className="text-xs text-slate-400 mb-2 font-medium">Revenue Trend for this Dataset</p>
                          <ResponsiveContainer width="100%" height={160}>
                            <AreaChart data={miniTrend} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                              <defs>
                                <linearGradient id={`grad-${d.id}`} x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="5%" stopColor="#c9a45c" stopOpacity={0.3} />
                                  <stop offset="95%" stopColor="#c9a45c" stopOpacity={0} />
                                </linearGradient>
                              </defs>
                              <CartesianGrid strokeDasharray="3 3" stroke="#1c2026" />
                              <XAxis dataKey="period" tick={{ fill: "#7a828e", fontSize: 10 }} />
                              <YAxis tick={{ fill: "#7a828e", fontSize: 10 }} tickFormatter={formatCurrencyShort} />
                              <Tooltip
                                contentStyle={{ backgroundColor: "#111418", border: "1px solid #1c2026", borderRadius: "8px" }}
                                itemStyle={{ color: "#e2e5ea" }}
                                formatter={(v: unknown) => [formatCurrency(v as number), ""]}
                              />
                              <Area
                                type="monotone"
                                dataKey="revenue"
                                name="Revenue"
                                stroke="#c9a45c"
                                fill={`url(#grad-${d.id})`}
                                strokeWidth={2}
                              />
                            </AreaChart>
                          </ResponsiveContainer>
                        </>
                      ) : (
                        <p className="text-xs text-slate-500 text-center py-4">
                          No trend data — this dataset may not have date information.
                        </p>
                      )}

                      <div className="flex justify-end mt-3">
                        <button
                          onClick={() => navigate(`/dashboard?dataset_id=${d.id}`)}
                          className="btn-primary text-xs flex items-center gap-1.5"
                        >
                          <TrendingUp className="w-3.5 h-3.5" />
                          Open Full Dashboard for this Dataset
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}
