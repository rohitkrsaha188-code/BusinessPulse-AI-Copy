import { useEffect, useState } from "react";
import { FileText, Loader2, Sparkles } from "lucide-react";
import DashboardLayout from "../components/layout/DashboardLayout";
import LoadingSpinner from "../components/ui/LoadingSpinner";
import ErrorMessage from "../components/ui/ErrorMessage";
import AIText from "../components/ui/AIText";
import api from "../services/api";
import type { BusinessReport } from "../types";
import { formatCurrency, formatDate, formatNumber } from "../utils/format";

function ChangeChip({ value }: { value: number | null }) {
  if (value === null || value === undefined) {
    return <span className="text-xs text-slate-500">no prior period</span>;
  }
  const up = value >= 0;
  return (
    <span className={`text-xs font-medium ${up ? "text-[#6fae8c]" : "text-[#c96a5f]"}`}>
      {up ? "+" : ""}
      {value.toFixed(1)}% vs previous
    </span>
  );
}

export default function ReportStudioPage() {
  const [period, setPeriod] = useState<"weekly" | "monthly">("weekly");
  const [report, setReport] = useState<BusinessReport | null>(null);
  const [reports, setReports] = useState<BusinessReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [historyLoading, setHistoryLoading] = useState(true);

  const loadHistory = async () => {
    try {
      const { data } = await api.get<BusinessReport[]>("/ai/reports");
      setReports(data);
    } catch {
      /* history is secondary; the generate action reports its own errors */
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => { loadHistory(); }, []);

  const generate = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post<BusinessReport>("/ai/report", { period });
      setReport(data);
      await loadHistory();
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(detail || "The report could not be generated. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const openSaved = async (id: number) => {
    setError("");
    try {
      const { data } = await api.get<BusinessReport>(`/ai/reports/${id}`);
      setReport(data);
    } catch {
      setError("That report could not be loaded.");
    }
  };

  const metrics = report?.metrics;
  const current = metrics?.current;
  const change = metrics?.change;

  return (
    <DashboardLayout>
      <div className="mb-6">
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <FileText className="w-5 h-5 text-brand-blue" />
          Report Studio
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Weekly or monthly business reports, with the figures computed from your data
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <div className="card">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex rounded-lg border border-navy-700 bg-navy-900 p-1">
                {(["weekly", "monthly"] as const).map((p) => (
                  <button
                    key={p}
                    onClick={() => setPeriod(p)}
                    className={`px-4 py-1.5 text-sm rounded-md font-medium transition-colors capitalize ${
                      period === p ? "bg-brand-blue text-navy-950" : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <button onClick={generate} disabled={loading} className="btn-primary flex items-center gap-2">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                {loading ? "Generating..." : `Generate ${period} report`}
              </button>
              {loading && (
                <span className="text-xs text-slate-500">
                  Reading your latest period, then asking Gemini to write it up.
                </span>
              )}
            </div>
          </div>

          {error && <ErrorMessage message={error} retry={generate} />}
          {loading && <LoadingSpinner text="Generating your report..." />}

          {!loading && !report && !error && (
            <div className="card">
              <div className="text-center py-14 text-slate-500 text-sm">
                <FileText className="w-12 h-12 mx-auto mb-3 text-slate-600" />
                <p>Generate a report to see this period's figures and the written analysis.</p>
                <p className="text-xs mt-2 text-slate-600">
                  Reports are saved to your account and listed on the right.
                </p>
              </div>
            </div>
          )}

          {report && !loading && (
            <>
              <div className="card">
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
                  <h2 className="text-sm font-semibold text-slate-200">{report.title}</h2>
                  <span className="badge badge-blue capitalize">{report.report_type}</span>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <p className="text-xs text-slate-400">Revenue</p>
                    <p className="text-lg font-bold text-white">{formatCurrency(current?.revenue)}</p>
                    <ChangeChip value={change?.revenue_pct ?? null} />
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Profit</p>
                    <p className="text-lg font-bold text-white">{formatCurrency(current?.profit)}</p>
                    <ChangeChip value={change?.profit_pct ?? null} />
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Orders</p>
                    <p className="text-lg font-bold text-white">{formatNumber(current?.orders)}</p>
                    <ChangeChip value={change?.orders_pct ?? null} />
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Avg order value</p>
                    <p className="text-lg font-bold text-white">{formatCurrency(current?.avg_order_value)}</p>
                    <ChangeChip value={change?.avg_order_value_pct ?? null} />
                  </div>
                </div>

                <p className="text-xs text-slate-500 mt-4">
                  Compared with {metrics?.previous_period_start} to {metrics?.previous_period_end}
                </p>
              </div>

              <div className="card">
                <h2 className="text-sm font-semibold text-slate-200 mb-3 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-brand-blue" />
                  Analysis
                </h2>
                <AIText content={report.content} />
                <p className="text-xs text-slate-500 mt-4 pt-3 border-t border-navy-700">
                  Figures are calculated in Python from your uploaded rows. Gemini wrote the
                  narrative from those figures only.
                </p>
              </div>
            </>
          )}
        </div>

        <div className="lg:col-span-1">
          <div className="card">
            <h2 className="text-sm font-semibold text-slate-200 mb-3">Saved reports</h2>
            {historyLoading && <LoadingSpinner size="sm" />}
            {!historyLoading && reports.length === 0 && (
              <p className="text-xs text-slate-500 py-4">No reports yet.</p>
            )}
            <div className="space-y-2">
              {reports.map((r) => (
                <button
                  key={r.id}
                  onClick={() => openSaved(r.id)}
                  className={`w-full text-left rounded-lg border px-3 py-2.5 transition-colors ${
                    report?.id === r.id
                      ? "border-brand-blue/40 bg-brand-blue/5"
                      : "border-navy-700 bg-navy-900 hover:border-navy-600"
                  }`}
                >
                  <p className="text-xs font-medium text-slate-200 capitalize">
                    {r.report_type} · {r.period_start} to {r.period_end}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">saved {formatDate(r.created_at)}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}