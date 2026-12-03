import { useEffect, useState } from "react";
import { Users, Trash2, RefreshCw, Shield } from "lucide-react";
import AdminLayout from "../../components/layout/AdminLayout";
import LoadingSpinner from "../../components/ui/LoadingSpinner";
import ErrorMessage from "../../components/ui/ErrorMessage";
import api from "../../services/api";
import { formatDate } from "../../utils/format";

interface AdminUser {
  id: number;
  name: string;
  email: string;
  role: string;
  created_at: string;
  dataset_count: number;
}

export default function AdminUsers() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState<number | null>(null);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get<AdminUser[]>("/admin/users");
      setUsers(data);
    } catch {
      setError("Failed to load users.");
    } finally {
      setLoading(false);
    }
  };

  const remove = async (id: number, name: string) => {
    if (!confirm(`Delete user "${name}"? This cannot be undone.`)) return;
    setDeleting(id);
    try {
      await api.delete(`/admin/users/${id}`);
      setUsers((prev) => prev.filter((u) => u.id !== id));
    } catch {
      alert("Delete failed.");
    } finally {
      setDeleting(null);
    }
  };

  useEffect(() => { load(); }, []);

  return (
    <AdminLayout>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-brand-blue" />
            User Management
          </h1>
        </div>
        <button onClick={load} className="btn-secondary flex items-center gap-2 text-sm">
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {loading && <LoadingSpinner text="Loading users…" />}
      {error && <ErrorMessage message={error} retry={load} />}

      {!loading && !error && (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-navy-700 text-xs text-slate-400">
                <th className="text-left pb-2 px-2">Name</th>
                <th className="text-left pb-2 px-2">Email</th>
                <th className="text-left pb-2 px-2">Role</th>
                <th className="text-right pb-2 px-2">Datasets</th>
                <th className="text-left pb-2 px-2">Registered</th>
                <th className="text-right pb-2 px-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-navy-700/40 hover:bg-navy-700/20">
                  <td className="py-2.5 px-2 font-medium text-slate-200">{u.name}</td>
                  <td className="py-2.5 px-2 text-slate-400">{u.email}</td>
                  <td className="py-2.5 px-2">
                    {u.role === "admin" ? (
                      <span className="badge-purple flex items-center gap-1 w-fit">
                        <Shield className="w-3 h-3" /> admin
                      </span>
                    ) : (
                      <span className="badge-blue">owner</span>
                    )}
                  </td>
                  <td className="py-2.5 px-2 text-right text-slate-400">{u.dataset_count}</td>
                  <td className="py-2.5 px-2 text-slate-500 text-xs">{formatDate(u.created_at)}</td>
                  <td className="py-2.5 px-2 text-right">
                    {u.role !== "admin" && (
                      <button
                        onClick={() => remove(u.id, u.name)}
                        disabled={deleting === u.id}
                        className="p-1.5 text-slate-400 hover:text-red-400 rounded hover:bg-navy-700 disabled:opacity-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminLayout>
  );
}
