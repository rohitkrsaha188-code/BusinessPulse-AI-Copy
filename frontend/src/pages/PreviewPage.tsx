import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, CheckCircle, AlertTriangle } from "lucide-react";
import DashboardLayout from "../components/layout/DashboardLayout";
import LoadingSpinner from "../components/ui/LoadingSpinner";
import ErrorMessage from "../components/ui/ErrorMessage";
import api from "../services/api";
import type { DatasetPreview } from "../types";

export default function PreviewPage() {
  const { id } = useParams<{ id: string }>();
  const [preview, setPreview] = useState<DatasetPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const { data } = await api.get<DatasetPreview>(`/uploads/${id}/preview`);
        setPreview(data);
      } catch {
        setError("Could not load file preview.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  return (
    <DashboardLayout>
      <div className="mb-5">
        <Link to="/upload" className="text-sm text-slate-400 hover:text-white flex items-center gap-1 mb-3">
          <ArrowLeft className="w-4 h-4" /> Back to Upload
        </Link>
        <h1 className="text-xl font-bold text-white">Data Preview</h1>
        <p className="text-sm text-slate-400">First 10 rows of your uploaded file</p>
      </div>

      {loading && <LoadingSpinner text="Loading preview…" />}
      {error && <ErrorMessage message={error} />}

      {preview && (
        <>
          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
            <div className="card text-center">
              <p className="text-2xl font-bold text-white">{preview.total_rows}</p>
              <p className="text-xs text-slate-400">Total Rows</p>
            </div>
            <div className="card text-center">
              <p className="text-2xl font-bold text-green-400">{preview.valid_rows}</p>
              <p className="text-xs text-slate-400">Valid</p>
            </div>
            <div className="card text-center">
              <p className="text-2xl font-bold text-yellow-400">{preview.invalid_rows}</p>
              <p className="text-xs text-slate-400">Skipped</p>
            </div>
            <div className="card text-center">
              <p className="text-2xl font-bold text-blue-400">{preview.columns.length}</p>
              <p className="text-xs text-slate-400">Columns</p>
            </div>
          </div>

          {/* Column Mapping */}
          <div className="card mb-5">
            <h3 className="text-sm font-semibold text-slate-200 mb-3">Detected Column Mapping</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {Object.entries(preview.detected_columns).map(([canonical, original]) => (
                <div key={canonical} className="bg-navy-700 rounded-lg px-3 py-2 flex items-center gap-2">
                  <CheckCircle className="w-3.5 h-3.5 text-green-400 flex-shrink-0" />
                  <div>
                    <p className="text-xs font-medium text-slate-200">{canonical}</p>
                    <p className="text-xs text-slate-500">← {original}</p>
                  </div>
                </div>
              ))}
            </div>
            {preview.missing_columns.length > 0 && (
              <div className="mt-3 flex items-start gap-2 bg-yellow-900/20 border border-yellow-800/30 rounded-lg px-3 py-2">
                <AlertTriangle className="w-4 h-4 text-yellow-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-medium text-yellow-300">Optional columns not detected</p>
                  <p className="text-xs text-yellow-400/70 mt-0.5">{preview.missing_columns.join(", ")}</p>
                </div>
              </div>
            )}
          </div>

          {/* Data Table */}
          <div className="card overflow-x-auto">
            <h3 className="text-sm font-semibold text-slate-200 mb-3">Sample Records (first 10)</h3>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-navy-700">
                  {preview.columns.slice(0, 10).map((col) => (
                    <th key={col} className="text-left py-2 px-2 text-slate-400 font-medium whitespace-nowrap">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((row, i) => (
                  <tr key={i} className="border-b border-navy-700/50 hover:bg-navy-700/30">
                    {preview.columns.slice(0, 10).map((col) => (
                      <td key={col} className="py-2 px-2 text-slate-300 whitespace-nowrap">
                        {row[col] === null || row[col] === undefined ? (
                          <span className="text-slate-600 italic">—</span>
                        ) : (
                          String(row[col]).substring(0, 30)
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex gap-3 mt-5">
            <Link to="/dashboard" className="btn-primary">
              View Dashboard →
            </Link>
            <Link to="/upload" className="btn-secondary">
              Upload Another
            </Link>
          </div>
        </>
      )}
    </DashboardLayout>
  );
}
