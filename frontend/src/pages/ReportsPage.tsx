import { useState } from "react";
import { FileText, Download, Loader } from "lucide-react";
import DashboardLayout from "../components/layout/DashboardLayout";
import ErrorMessage from "../components/ui/ErrorMessage";
import api from "../services/api";

export default function ReportsPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const downloadPDF = async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (startDate) params.set("start_date", startDate);
      if (endDate) params.set("end_date", endDate);
      const response = await api.get(`/reports/pdf?${params.toString()}`, {
        responseType: "blob",
      });
      const url = URL.createObjectURL(new Blob([response.data], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "businesspulse_report.pdf";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        "Report generation failed. Ensure you have sales data uploaded.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-2xl">
        <div className="mb-6">
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-brand-blue" />
            Reports
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Generate a PDF business report with AI insights included
          </p>
        </div>

        <div className="card mb-5">
          <h2 className="text-sm font-semibold text-slate-200 mb-4">Report Options</h2>
          <div className="grid grid-cols-2 gap-4 mb-5">
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Start Date (optional)</label>
              <input
                type="date"
                className="input"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">End Date (optional)</label>
              <input
                type="date"
                className="input"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>

          <button
            onClick={downloadPDF}
            className="btn-primary w-full flex items-center justify-center gap-2"
            disabled={loading}
          >
            {loading ? (
              <><Loader className="w-4 h-4 animate-spin" /> Generating Report…</>
            ) : (
              <><Download className="w-4 h-4" /> Download PDF Report</>
            )}
          </button>
        </div>

        {error && <ErrorMessage message={error} retry={downloadPDF} />}

        <div className="card bg-navy-800/50">
          <h3 className="text-sm font-semibold text-slate-200 mb-3">Report Contents</h3>
          <ul className="space-y-2">
            {[
              "Executive KPI summary (revenue, profit, orders)",
              "Top products by revenue",
              "Sales by category breakdown",
              "AI-generated business insights",
              "Regional performance analysis",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2 text-sm text-slate-400">
                <span className="text-brand-blue mt-1">•</span>
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </DashboardLayout>
  );
}
