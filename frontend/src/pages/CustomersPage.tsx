import { useEffect, useState } from "react";
import { Users, RefreshCw, Database } from "lucide-react";
import DashboardLayout from "../components/layout/DashboardLayout";
import LoadingSpinner from "../components/ui/LoadingSpinner";
import ErrorMessage from "../components/ui/ErrorMessage";
import EmptyState from "../components/ui/EmptyState";
import api from "../services/api";
import type { CustomerPerformance, Dataset } from "../types";
import { formatCurrency, formatDate } from "../utils/format";

export default function CustomersPage() {
  const [customers, setCustomers] = useState<CustomerPerformance[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [selectedDataset, setSelectedDataset] = useState<number | null>(null);
  const [showSelector, setShowSelector] = useState(false);

  const loadDatasets = async () => {
    try {
      const { data } = await api.get<Dataset[]>("/uploads");
      setDatasets(data.filter((d) => d.status === "completed"));
    } catch { /* non-fatal */ }
  };

  const load = async (datasetId?: number | null) => {
    setLoading(true);
    setError("");
    const params = datasetId ? `?dataset_id=${datasetId}&limit=100` : "?limit=100";
    try {
      const { data } = await api.get<CustomerPerformance[]>(`/analytics/customers${params}`);
      setCustomers(data);
    } catch {
      setError("Failed to load customer analytics.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDatasets();
    load(null);
  }, []);

  const handleSelect = (id: number | null) => {
    setSelectedDataset(id);
    setShowSelector(false);
    load(id);
  };

  const selectedName = selectedDataset
    ? datasets.find((d) => d.id === selectedDataset)?.original_filename ?? "Dataset"
    : "All Datasets";

  return (
    <DashboardLayout>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-xl font-bold text-white">Customer Analytics</h1>
          <p className="text-sm text-slate-400">
            Top customers by revenue · {selectedDataset ? selectedName : "All datasets"}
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
              {selectedDataset ? "Switch" : "Filter by Dataset"}
            </button>
            {showSelector && (
              <div className="absolute right-0 mt-1 w-64 bg-navy-800 border border-navy-700 rounded-xl shadow-xl z-50 overflow-hidden">
                <button
                  onClick={() => handleSelect(null)}
                  className={`w-full text-left px-4 py-3 text-sm hover:bg-navy-700 transition-colors ${!selectedDataset ? "text-brand-blue" : "text-slate-200"}`}
                >
                  📊 All Datasets
                </button>
                {datasets.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => handleSelect(d.id)}
                    className={`w-full text-left px-4 py-2.5 text-sm hover:bg-navy-700 transition-colors border-t border-navy-700/50 ${selectedDataset === d.id ? "text-brand-blue" : "text-slate-200"}`}
                  >
                    <div className="truncate">{d.original_filename}</div>
                    <div className="text-xs text-slate-500">{d.valid_rows.toLocaleString()} rows · {formatDate(d.created_at)}</div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button onClick={() => load(selectedDataset)} className="btn-secondary flex items-center gap-2 text-sm">
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
        </div>
      </div>

      {loading && <LoadingSpinner text="Loading customer data…" />}
      {error && <ErrorMessage message={error} retry={() => load(selectedDataset)} />}
      {!loading && !error && customers.length === 0 && (
        <EmptyState icon={Users} title="No customer data" description="Upload sales data with customer names to see analytics." />
      )}

      {!loading && !error && customers.length > 0 && (
        <div className="card overflow-x-auto">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-200">
              {customers.length} Customers
            </h2>
            {selectedDataset && (
              <span className="badge-blue text-xs">Filtered: {selectedName}</span>
            )}
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-navy-700 text-xs text-slate-400">
                <th className="text-left pb-2 px-2">#</th>
                <th className="text-left pb-2 px-2">Customer</th>
                <th className="text-right pb-2 px-2">Total Revenue</th>
                <th className="text-right pb-2 px-2">Orders</th>
                <th className="text-right pb-2 px-2">Avg Order Value</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c, i) => (
                <tr key={c.customer_id || c.customer_name || i} className="border-b border-navy-700/40 hover:bg-navy-700/20">
                  <td className="py-2.5 px-2 text-slate-500 text-xs">{i + 1}</td>
                  <td className="py-2.5 px-2 font-medium text-slate-200">
                    {c.customer_name || c.customer_id || "Unknown"}
                  </td>
                  <td className="py-2.5 px-2 text-right text-green-400 font-semibold">
                    {formatCurrency(c.total_revenue)}
                  </td>
                  <td className="py-2.5 px-2 text-right text-slate-300">{c.total_orders}</td>
                  <td className="py-2.5 px-2 text-right text-slate-400">
                    {formatCurrency(c.avg_order_value)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DashboardLayout>
  );
}
