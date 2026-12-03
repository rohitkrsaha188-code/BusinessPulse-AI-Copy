import { useState, useRef, type DragEvent, type ChangeEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  Upload, FileSpreadsheet, CheckCircle, XCircle,
  AlertTriangle, Download, ArrowRight, Brain, Loader,
} from "lucide-react";
import DashboardLayout from "../components/layout/DashboardLayout";
import LoadingSpinner from "../components/ui/LoadingSpinner";
import api from "../services/api";
import type { Dataset } from "../types";
import { formatFileSize } from "../utils/format";

const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

interface ColumnAnalysis {
  columns: string[];
  total_rows: number;
  sample_rows: Record<string, unknown>[];
  python_mapping: Record<string, string>;
  gemini_mapping: Record<string, string>;
  combined_mapping: Record<string, string>;
  gemini_used: boolean;
  revenue_found: boolean;
  missing_required: string[];
}

const FIELD_LABELS: Record<string, string> = {
  revenue: "Revenue / Sales",
  order_date: "Date",
  product_name: "Product",
  customer_name: "Customer Name",
  category: "Category",
  quantity: "Quantity",
  unit_price: "Unit Price",
  cost: "Cost / Expenses",
  profit: "Profit",
  region: "Region",
  order_id: "Order ID",
  payment_method: "Payment Method",
};

export default function UploadPage() {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<ColumnAnalysis | null>(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<Dataset | null>(null);
  const [error, setError] = useState("");

  const handleFile = async (f: File) => {
    const ext = f.name.split(".").pop()?.toLowerCase();
    if (!["csv", "xlsx", "xls"].includes(ext || "")) {
      setError("Only .csv, .xlsx, and .xls files are supported");
      return;
    }
    if (f.size > 50 * 1024 * 1024) {
      setError("File exceeds the 50MB size limit");
      return;
    }
    setError("");
    setResult(null);
    setAnalysis(null);
    setFile(f);

    // Auto-analyze immediately
    setAnalyzing(true);
    try {
      const form = new FormData();
      form.append("file", f);
      const { data } = await api.post<ColumnAnalysis>("/uploads/analyze-columns", form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setAnalysis(data);
    } catch {
      // Non-fatal — still allow upload attempt
      setAnalysis(null);
    } finally {
      setAnalyzing(false);
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  };

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) handleFile(f);
  };

  const upload = async () => {
    if (!file) return;
    setUploading(true);
    setError("");
    const form = new FormData();
    form.append("file", file);
    try {
      const { data } = await api.post<Dataset>("/uploads", form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setResult(data);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        "Upload failed. Please check your file and try again.";
      setError(msg);
    } finally {
      setUploading(false);
    }
  };

  const reset = () => {
    setFile(null);
    setResult(null);
    setAnalysis(null);
    setError("");
    if (inputRef.current) inputRef.current.value = "";
  };

  const detectedFields = analysis ? Object.keys(analysis.combined_mapping) : [];

  return (
    <DashboardLayout>
      <div className="max-w-2xl mx-auto">
        <div className="mb-6">
          <h1 className="text-xl font-bold text-white">Upload Business Data</h1>
          <p className="text-sm text-slate-400 mt-1">
            Upload any CSV or Excel file — our AI automatically understands your data format
          </p>
        </div>

        {/* Sample Data Banner */}
        <div className="card border-brand-blue/30 bg-brand-blue/5 mb-5 flex items-start gap-3">
          <FileSpreadsheet className="w-5 h-5 text-brand-blue flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-medium text-slate-200">Need sample data?</p>
            <p className="text-xs text-slate-400 mt-0.5">
              Download our demo dataset with 800 synthetic sales records to explore the platform.
            </p>
            <div className="flex gap-3 mt-3">
              <a
                href={`${BASE_URL}/sample/sample_sales.csv`}
                download
                className="inline-flex items-center gap-1.5 text-xs text-brand-blue hover:underline font-medium"
              >
                <Download className="w-3.5 h-3.5" /> Download CSV
              </a>
              <a
                href={`${BASE_URL}/sample/sample_sales.xlsx`}
                download
                className="inline-flex items-center gap-1.5 text-xs text-brand-blue hover:underline font-medium"
              >
                <Download className="w-3.5 h-3.5" /> Download Excel
              </a>
            </div>
          </div>
        </div>

        {/* Drop Zone */}
        {!result && (
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            onClick={() => inputRef.current?.click()}
            className={`
              border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors
              ${dragging ? "border-brand-blue bg-brand-blue/5" : "border-navy-700 hover:border-navy-600"}
            `}
          >
            <Upload className="w-10 h-10 text-slate-500 mx-auto mb-3" />
            <p className="text-slate-300 font-medium mb-1">
              {file ? file.name : "Drag & drop your file here"}
            </p>
            <p className="text-xs text-slate-500">
              {file
                ? `${formatFileSize(file.size)} · Click to change`
                : "Supports .csv, .xlsx, .xls · Max 50MB"
              }
            </p>
            <input
              ref={inputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              className="hidden"
              onChange={onFileChange}
            />
          </div>
        )}

        {/* Analyzing spinner */}
        {analyzing && (
          <div className="mt-4 card flex items-center gap-3">
            <Loader className="w-5 h-5 text-brand-blue animate-spin flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-slate-200">Analyzing your file…</p>
              <p className="text-xs text-slate-500">Detecting columns and business metrics</p>
            </div>
          </div>
        )}

        {/* Analysis Result */}
        {!analyzing && analysis && !result && (
          <div className="mt-4 card">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-200">Column Detection Result</h3>
              <div className="flex items-center gap-2">
                {analysis.gemini_used && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-purple-900/40 border border-purple-700/40 rounded-full text-xs text-purple-300">
                    <Brain className="w-3 h-3" /> AI-Assisted
                  </span>
                )}
                <span className="text-xs text-slate-500">
                  {analysis.total_rows} rows · {analysis.columns.length} columns
                </span>
              </div>
            </div>

            {/* Detected fields grid */}
            {detectedFields.length > 0 && (
              <div className="grid grid-cols-2 gap-2 mb-4">
                {Object.entries(analysis.combined_mapping).map(([canonical, original]) => (
                  <div key={canonical} className="flex items-center gap-2 bg-navy-700/50 rounded-lg px-3 py-2">
                    <CheckCircle className="w-3.5 h-3.5 text-green-400 flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-200">
                        {FIELD_LABELS[canonical] ?? canonical}
                      </p>
                      <p className="text-xs text-slate-500 truncate">← {original}</p>
                    </div>
                    {analysis.gemini_mapping[canonical] && (
                      <Brain
                        className="w-3 h-3 text-purple-400 flex-shrink-0 ml-auto"
                        aria-label="Detected by AI"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Revenue not found warning */}
            {!analysis.revenue_found && (
              <div className="flex items-start gap-2 bg-red-900/20 border border-red-800/40 rounded-lg px-3 py-3 mb-3">
                <XCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-red-300">Revenue column not found</p>
                  <p className="text-xs text-red-400/80 mt-1">
                    Your file needs at least one column representing sales, revenue, income, or
                    billing amount. Columns found:{" "}
                    <span className="font-mono">
                      {analysis.columns.slice(0, 6).join(", ")}
                      {analysis.columns.length > 6 ? "…" : ""}
                    </span>
                  </p>
                </div>
              </div>
            )}

            {/* Partial detection notice */}
            {analysis.revenue_found && detectedFields.length < 5 && (
              <div className="flex items-start gap-2 bg-yellow-900/10 border border-yellow-800/30 rounded-lg px-3 py-2 mb-3">
                <AlertTriangle className="w-4 h-4 text-yellow-400 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-yellow-300">
                  Some standard fields weren't detected. Only available metrics will be shown on
                  the dashboard.
                </p>
              </div>
            )}

            {/* Ready banner */}
            {analysis.revenue_found && (
              <div className="flex items-center gap-2 bg-green-900/10 border border-green-800/30 rounded-lg px-3 py-2 mb-4">
                <CheckCircle className="w-4 h-4 text-green-400 flex-shrink-0" />
                <p className="text-xs text-green-300 font-medium">
                  File ready — {detectedFields.length} business fields identified. Click Process to
                  import.
                </p>
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="mt-4 bg-red-900/30 border border-red-700 rounded-lg px-4 py-3 text-sm text-red-300 flex items-start gap-2">
            <XCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            {error}
          </div>
        )}

        {/* Actions */}
        {file && !result && !uploading && !analyzing && (
          <div className="flex gap-3 mt-4">
            <button
              onClick={upload}
              disabled={analysis !== null && !analysis.revenue_found}
              className="btn-primary flex items-center gap-2 flex-1 justify-center disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Upload className="w-4 h-4" /> Process File
            </button>
            <button onClick={reset} className="btn-secondary">Cancel</button>
          </div>
        )}

        {uploading && <LoadingSpinner text="Importing your data…" />}

        {/* Success Result */}
        {result && (
          <div className="card border-green-800/50 bg-green-950/20 mt-5">
            <div className="flex items-center gap-3 mb-4">
              <CheckCircle className="w-6 h-6 text-green-400" />
              <div>
                <p className="text-sm font-semibold text-white">Upload Successful</p>
                <p className="text-xs text-slate-400">{result.original_filename}</p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 mb-5">
              <div className="bg-navy-700 rounded-lg p-3 text-center">
                <p className="text-xl font-bold text-white">{result.total_rows}</p>
                <p className="text-xs text-slate-400">Total Rows</p>
              </div>
              <div className="bg-navy-700 rounded-lg p-3 text-center">
                <p className="text-xl font-bold text-green-400">{result.valid_rows}</p>
                <p className="text-xs text-slate-400">Imported</p>
              </div>
              <div className="bg-navy-700 rounded-lg p-3 text-center">
                <p className="text-xl font-bold text-yellow-400">{result.invalid_rows}</p>
                <p className="text-xs text-slate-400">Skipped</p>
              </div>
            </div>

            {result.invalid_rows > 0 && (
              <div className="flex items-start gap-2 bg-yellow-900/20 border border-yellow-800/30 rounded-lg px-3 py-2 mb-4">
                <AlertTriangle className="w-4 h-4 text-yellow-400 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-yellow-300">
                  {result.invalid_rows} rows skipped due to invalid or missing values.
                </p>
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => navigate(`/upload/${result.id}/preview`)}
                className="btn-secondary flex items-center gap-2 text-sm"
              >
                Preview Data
              </button>
              <button
                onClick={() => navigate("/dashboard")}
                className="btn-primary flex items-center gap-2 text-sm flex-1 justify-center"
              >
                View Dashboard <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <button
              onClick={reset}
              className="mt-3 text-xs text-slate-500 hover:text-slate-300 w-full text-center"
            >
              Upload another file
            </button>
          </div>
        )}

        {/* Supported formats info */}
        <div className="card mt-6">
          <h3 className="text-sm font-semibold text-slate-200 mb-2">Supported Business Formats</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 mb-3">
            {[
              "Retail Sales", "E-commerce", "Restaurant / POS",
              "QuickBooks Export", "Shopify", "Amazon Seller",
              "WooCommerce", "Manufacturing", "Service Business",
            ].map((f) => (
              <div key={f} className="flex items-center gap-1.5 text-xs text-slate-400">
                <span className="w-1.5 h-1.5 rounded-full bg-green-600 flex-shrink-0" />
                {f}
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-500">
            Column names are matched automatically. Files with merged headers, title rows, or
            custom column names are handled by AI detection.
          </p>
        </div>
      </div>
    </DashboardLayout>
  );
}
