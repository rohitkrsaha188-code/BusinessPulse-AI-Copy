import { useEffect, useState } from "react";
import { Users, Database, Activity, BarChart2, RefreshCw } from "lucide-react";
import AdminLayout from "../../components/layout/AdminLayout";
import KPICard from "../../components/ui/KPICard";
import LoadingSpinner from "../../components/ui/LoadingSpinner";
import ErrorMessage from "../../components/ui/ErrorMessage";
import api from "../../services/api";
import { formatDate } from "../../utils/format";

interface AdminStats {
  total_users: number;
  total_datasets: number;
  total_records: number;
  recent_activity: Array<{
    id: number;
    user_id: number;
    action: string;
    description: string;
    created_at: string;
  }>;
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get<AdminStats>("/admin/stats");
      setStats(data);
    } catch {
      setError("Failed to load admin stats. Ensure you are logged in as admin.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  return (
    <AdminLayout>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-white">Admin Dashboard</h1>
          <p className="text-sm text-slate-400">Platform overview and management</p>
        </div>
        <button onClick={load} className="btn-secondary flex items-center gap-2 text-sm">
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {loading && <LoadingSpinner text="Loading admin data…" />}
      {error && <ErrorMessage message={error} retry={load} />}

      {stats && !loading && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <KPICard title="Total Users" value={stats.total_users} icon={Users} color="blue" />
            <KPICard title="Total Datasets" value={stats.total_datasets} icon={Database} color="purple" />
            <KPICard title="Total Records" value={stats.total_records.toLocaleString()} icon={BarChart2} color="cyan" />
          </div>

          <div className="card">
            <div className="flex items-center gap-2 mb-4">
              <Activity className="w-4 h-4 text-brand-blue" />
              <h2 className="text-sm font-semibold text-slate-200">Recent Platform Activity</h2>
            </div>
            <div className="space-y-3">
              {stats.recent_activity.length === 0 && (
                <p className="text-sm text-slate-500 text-center py-6">No recent activity</p>
              )}
              {stats.recent_activity.map((a) => (
                <div key={a.id} className="flex items-center justify-between py-2 border-b border-navy-700/50">
                  <div>
                    <span className="badge badge-blue mr-2">{a.action}</span>
                    <span className="text-sm text-slate-300">{a.description}</span>
                  </div>
                  <span className="text-xs text-slate-500 flex-shrink-0 ml-3">{formatDate(a.created_at)}</span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </AdminLayout>
  );
}
