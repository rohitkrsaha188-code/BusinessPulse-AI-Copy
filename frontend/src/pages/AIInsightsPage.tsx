import { useState } from "react";
import { Lightbulb, Zap, Sparkles } from "lucide-react";
import DashboardLayout from "../components/layout/DashboardLayout";
import LoadingSpinner from "../components/ui/LoadingSpinner";
import ErrorMessage from "../components/ui/ErrorMessage";
import api from "../services/api";
import type { AIInsight } from "../types";
import { formatDate } from "../utils/format";

export default function AIInsightsPage() {
  const [insight, setInsight] = useState<AIInsight | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [type, setType] = useState<"analysis" | "recommendations">("analysis");

  const generate = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post<AIInsight>("/ai/analyze", { insight_type: type });
      setInsight(data);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        "Failed to generate insights. Ensure GEMINI_API_KEY is configured.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="mb-6">
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <Lightbulb className="w-5 h-5 text-brand-blue" />
          AI Insights
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Let Gemini AI analyse your sales data and generate actionable insights
        </p>
      </div>

      <div className="card mb-5">
        <label className="block text-xs font-medium text-slate-300 mb-2">What would you like AI to generate?</label>
        <div className="flex gap-3 mb-5">
          <button
            onClick={() => setType("analysis")}
            className={`flex-1 py-2.5 rounded-lg font-medium text-sm transition-colors ${
              type === "analysis"
                ? "bg-brand-blue text-navy-950"
                : "bg-navy-700 text-slate-400 hover:text-slate-200"
            }`}
          >
            <Sparkles className="w-4 h-4 inline mr-2" />
            Business Insights
          </button>
          <button
            onClick={() => setType("recommendations")}
            className={`flex-1 py-2.5 rounded-lg font-medium text-sm transition-colors ${
              type === "recommendations"
                ? "bg-brand-blue text-navy-950"
                : "bg-navy-700 text-slate-400 hover:text-slate-200"
            }`}
          >
            <Zap className="w-4 h-4 inline mr-2" />
            Recommendations
          </button>
        </div>
        <button onClick={generate} className="btn-primary w-full" disabled={loading}>
          {loading ? "Generating…" : "Generate AI Insights"}
        </button>
      </div>

      {loading && <LoadingSpinner text="Analysing your data with Gemini AI…" />}
      {error && <ErrorMessage message={error} retry={generate} />}

      {insight && !loading && (
        <div className="card">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-200 capitalize">{insight.insight_type}</h3>
              <p className="text-xs text-slate-500 mt-0.5">{formatDate(insight.created_at)}</p>
            </div>
            <span className="badge-purple">AI Generated</span>
          </div>
          <div className="prose prose-invert prose-sm max-w-none whitespace-pre-wrap text-slate-300 leading-relaxed">
            {insight.content}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
