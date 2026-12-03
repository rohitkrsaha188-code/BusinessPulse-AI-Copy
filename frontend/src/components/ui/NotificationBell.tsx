import { useEffect, useState, useRef, useCallback } from "react";
import {
  Bell, Check, CheckCheck, Upload, XCircle, Brain,
  MessageSquare, FileText, Trash2, PartyPopper, Activity,
} from "lucide-react";
import api from "../../services/api";

interface Notification {
  id: number;
  type: string;
  title: string;
  message: string | null;
  dataset_id: number | null;
  is_read: boolean;
  created_at: string | null;
}

const ICONS: Record<string, { icon: typeof Bell; color: string }> = {
  upload_success:     { icon: Upload,     color: "text-green-400 bg-green-500/10" },
  upload_failed:      { icon: XCircle,   color: "text-red-400 bg-red-500/10" },
  processing_complete:{ icon: Activity,   color: "text-blue-400 bg-blue-500/10" },
  ai_analysis:        { icon: Brain,      color: "text-purple-400 bg-purple-500/10" },
  ai_chat:            { icon: MessageSquare, color: "text-cyan-400 bg-cyan-500/10" },
  report:             { icon: FileText,   color: "text-yellow-400 bg-yellow-500/10" },
  dataset_deleted:    { icon: Trash2,     color: "text-slate-400 bg-slate-500/10" },
  welcome:            { icon: PartyPopper, color: "text-pink-400 bg-pink-500/10" },
};

function timeAgo(iso: string | null): string {
  if (!iso) return "";
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const panelRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const [listRes, countRes] = await Promise.all([
        api.get("/notifications?limit=30"),
        api.get("/notifications/unread-count"),
      ]);
      setItems(listRes.data);
      setUnread(countRes.data.unread);
    } catch {
      // silent — bell must never crash the app
    }
  }, []);

  // Poll every 30s + initial load
  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const markRead = async (id: number) => {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    setUnread((u) => Math.max(0, u - 1));
    try {
      await api.post(`/notifications/${id}/read`);
    } catch { /* optimistic */ }
  };

  const markAllRead = async () => {
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnread(0);
    try {
      await api.post("/notifications/read-all");
    } catch { /* optimistic */ }
  };

  return (
    <div className="relative" ref={panelRef}>
      {/* Bell button */}
      <button
        onClick={() => { setOpen((p) => !p); if (!open) load(); }}
        className="relative p-2 text-slate-400 hover:text-white rounded-lg hover:bg-navy-800 transition-colors"
        aria-label="Notifications"
      >
        <Bell className="w-4 h-4" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 flex items-center justify-center
            bg-red-500 text-white text-[10px] font-bold rounded-full ring-2 ring-navy-900">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {/* Dropdown panel */}
      {open && (
        <div className="fixed md:absolute left-3 right-3 md:left-auto md:right-0 top-14 md:top-auto md:mt-2
          w-auto md:w-96 bg-navy-800 border border-navy-700 rounded-xl shadow-2xl z-50 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-navy-700">
            <p className="text-sm font-semibold text-slate-200">
              Notifications {unread > 0 && <span className="text-xs text-brand-blue">({unread} new)</span>}
            </p>
            {unread > 0 && (
              <button
                onClick={markAllRead}
                className="flex items-center gap-1.5 text-xs text-brand-blue hover:text-blue-400 font-medium transition-colors"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-80 overflow-y-auto">
            {items.length === 0 && (
              <p className="text-sm text-slate-500 text-center py-8">Loading…</p>
            )}

            {items.length === 0 && (
              <div className="py-10 text-center">
                <Bell className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                <p className="text-sm text-slate-400 font-medium">No notifications</p>
                <p className="text-xs text-slate-500 mt-1">
                  Upload data or run an AI analysis — updates will appear here.
                </p>
              </div>
            )}

            {items.map((n) => {
              const meta = ICONS[n.type] ?? { icon: Bell, color: "text-slate-400 bg-slate-500/10" };
              const Icon = meta.icon;
              return (
                <div
                  key={n.id}
                  className={`flex items-start gap-3 px-4 py-3 border-b border-navy-700/50
                    hover:bg-navy-700/40 transition-colors ${!n.is_read ? "bg-brand-blue/5" : ""}`}
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${meta.color}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className={`text-sm ${n.is_read ? "text-slate-400" : "text-slate-100 font-medium"}`}>
                        {n.title}
                      </p>
                      {!n.is_read && (
                        <button
                          onClick={() => markRead(n.id)}
                          className="text-slate-500 hover:text-green-400 flex-shrink-0 transition-colors"
                          title="Mark as read"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    {n.message && (
                      <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{n.message}</p>
                    )}
                    <p className="text-[10px] text-slate-600 mt-1">{timeAgo(n.created_at)}</p>
                  </div>
                  {!n.is_read && (
                    <span className="w-2 h-2 bg-brand-blue rounded-full flex-shrink-0 mt-1.5" />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
