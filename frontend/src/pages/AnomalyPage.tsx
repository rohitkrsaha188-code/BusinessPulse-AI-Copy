import { useEffect, useState } from "react";
import { Activity, RefreshCw, TrendingDown, TrendingUp } from "lucide-react";
import DashboardLayout from "../components/layout/DashboardLayout";
import LoadingSpinner from "../components/ui/LoadingSpinner";
import ErrorMessage from "../components/ui/ErrorMessage";
import AIText from "../components/ui/AIText";
import api from "../services/api";
import type { AnomalyResponse } from "../types";
import { formatCurrency } from "../utils/format";

export default function AnomalyPage() {
  const [data, setData] = useState<AnomalyResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get<AnomalyResponse>("/ai/anomalies");
      setData(data);
    } catch {
      setError("Failed to run the anomaly check.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const anomalies = data?.anomalies ?? [];

  return (
    <DashboardLayout>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Activity className="w-5 h-5 text-brand-blue" />
            Anomaly Detector
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Unusual revenue movements, measured in Python and explained by Gemini
          </p>
        </div>
        <button onClick={load} disabled={loading} className="btn-secondary flex items-center gap-2 text-sm">
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Re-run check
        </button>
      </div>

      {loading && <LoadingSpinner text="Scanning your sales history..." />}
      {error && <ErrorMessage message={error} retry={load} />}

      {!loading && !error && data && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
            <div className="card">
              <p className="text-xs text-slate-400 mb-1">Baseline revenue</p>
              <p className="text-xl font-bold text-white">{formatCurrency(data.baseline_revenue)}</p>
              <p className="text-xs text-slate-500 mt-1">median per {data.granularity || "period"}</p>
            </div>
            <div className="card">
              <p className="text-xs text-slate-400 mb-1">Periods checked</p>
              <p className="text-xl font-bold text-white">{data.checked ?? data.points}</p>
              <p className="text-xs text-slate-500 mt-1">
                {data.period_start} to {data.period_end}
              </p>
            </div>
            <div className="card">
              <p className="text-xs text-slate-400 mb-1">Anomalies found</p>
              <p className="text-xl font-bold text-white">{anomalies.length}</p>
              <p className="text-xs text-slate-500 mt-1">beyond the threshold</p>
            </div>
            <div className="card">
              <p className="text-xs text-slate-400 mb-1">Detection method</p>
              <p className="text-sm font-medium text-slate-200 leading-snug">Rolling baseline</p>
              <p className="text-xs text-slate-500 mt-1">vs the prior 8 periods · 40% floor</p>
            </div>
          </div>

          <div className="card mb-5">
            <h2 className="text-sm font-semibold text-slate-200 mb-4">
              Flagged periods {anomalies.length > 0 && <span className="text-slate-500">· {anomalies.length}</span>}
            </h2>

            {anomalies.length === 0 ? (
              <p className="text-sm text-slate-400 py-6 text-center">
                {data.note || "No revenue swings crossed the anomaly threshold."}
              </p>
            ) : (
              <div className="space-y-2">
                {anomalies.map((a) => {
                  const drop = a.direction === "drop";
                  return (
                    <div
                      key={a.period}
                      className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-navy-700 bg-navy-900 px-4 py-3"
                    >
                      <span className="font-mono text-xs text-slate-400 w-24">{a.period}</span>
                      <span
                        className={`badge ${drop ? "badge-red" : "badge-green"} flex items-center gap-1`}
                      >
                        {drop ? <TrendingDown className="w-3 h-3" /> : <TrendingUp className="w-3 h-3" />}
                        {drop ? "Drop" : "Spike"} {a.deviation_pct > 0 ? "+" : ""}
                        {a.deviation_pct.toFixed(1)}%
                      </span>
                      <span className="text-sm text-slate-200">
                        {formatCurrency(a.revenue)}
                        <span className="text-slate-500"> vs {formatCurrency(a.expected)} expected</span>
                      </span>
                      <span className="ml-auto text-xs text-slate-500">
                        {a.orders} orders · score {a.score}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="card">
            <h2 className="text-sm font-semibold text-slate-200 mb-3 flex items-center gap-2">
              <Activity className="w-4 h-4 text-brand-blue" />
              What Gemini makes of it
            </h2>
            <AIText content={data.explanation} />
            <p className="text-xs text-slate-500 mt-4 pt-3 border-t border-navy-700">
              Numbers above are computed from your uploaded rows. Suggested causes are hypotheses
              to verify, not measurements.
            </p>
          </div>
        </>
      )}
    </DashboardLayout>
  );
}
