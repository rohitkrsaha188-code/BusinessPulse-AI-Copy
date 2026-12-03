import { Menu, LogOut, ChevronDown } from "lucide-react";
import { useState } from "react";
import { useAuth } from "../../hooks/useAuth";
import NotificationBell from "../ui/NotificationBell";

interface TopbarProps {
  onMenuClick: () => void;
}

export default function Topbar({ onMenuClick }: TopbarProps) {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="h-14 bg-navy-900 border-b border-navy-700 flex items-center justify-between px-4 sticky top-0 z-10">
      {/* Left */}
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="lg:hidden text-slate-400 hover:text-white p-1"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="hidden lg:block">
          <h1 className="text-sm font-semibold text-slate-200">BusinessPulse AI</h1>
          <p className="text-xs text-slate-500">Turn Sales Data Into Smarter Decisions</p>
        </div>
      </div>

      {/* Right */}
      <div className="flex items-center gap-2">
        <NotificationBell />

        {/* Profile dropdown */}
        <div className="relative">
          <button
            onClick={() => setMenuOpen((p) => !p)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg hover:bg-navy-800 transition-colors"
          >
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-brand-blue to-brand-purple flex items-center justify-center text-navy-950 text-xs font-bold">
              {user?.name?.charAt(0).toUpperCase() || "U"}
            </div>
            <div className="hidden sm:block text-left">
              <p className="text-xs font-medium text-slate-200">{user?.name}</p>
              <p className="text-xs text-slate-500 capitalize">{user?.role}</p>
            </div>
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-1 w-44 bg-navy-800 border border-navy-700 rounded-lg shadow-xl z-50">
              <div className="p-3 border-b border-navy-700">
                <p className="text-xs font-semibold text-slate-200">{user?.name}</p>
                <p className="text-xs text-slate-500 truncate">{user?.email}</p>
              </div>
              <button
                onClick={logout}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-red-400 hover:bg-navy-700 rounded-b-lg transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
