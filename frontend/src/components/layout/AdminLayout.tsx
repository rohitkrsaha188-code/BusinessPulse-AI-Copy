import { useState } from "react";
import type { ReactNode } from "react";
import { NavLink, Link, useLocation } from "react-router-dom";
import {
  ShieldCheck, Users, LayoutDashboard, ArrowLeft, LogOut, Menu, X,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";

const ADMIN_NAV = [
  { to: "/admin", label: "Platform Overview", icon: LayoutDashboard, end: true },
  { to: "/admin/users", label: "Users", icon: Users, end: false },
];

interface AdminLayoutProps {
  children: ReactNode;
}

/**
 * Admin-only shell. Deliberately separate from DashboardLayout: its own console
 * sidebar and top bar, so the platform admin never shares the business owner's
 * workspace. Route access itself is enforced by AdminRoute in App.tsx.
 */
export default function AdminLayout({ children }: AdminLayoutProps) {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  const location = useLocation();

  return (
    <div className="flex h-screen overflow-hidden bg-navy-950">
      {open && (
        <div className="fixed inset-0 bg-black/70 z-20 lg:hidden" onClick={() => setOpen(false)} />
      )}

      <aside
        className={`
          fixed top-0 left-0 h-full z-30 w-64 bg-navy-900 border-r border-navy-700
          flex flex-col transition-transform duration-200
          ${open ? "translate-x-0" : "-translate-x-full"}
          lg:translate-x-0 lg:static lg:z-auto
        `}
      >
        {/* Gold rule marks this as the console, not the owner app. */}
        <div className="h-0.5 w-full bg-gradient-to-r from-brand-blue via-brand-purple to-transparent" />

        <div className="flex items-center justify-between px-5 py-4 border-b border-navy-700">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-blue to-brand-purple flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 text-navy-950" />
            </div>
            <div className="leading-tight">
              <p className="text-sm font-semibold text-white">BusinessPulse</p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-brand-blue">
                Admin Console
              </p>
            </div>
          </div>
          <button onClick={() => setOpen(false)} className="lg:hidden text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
            Platform
          </p>
          {ADMIN_NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors
                ${isActive
                  ? "bg-brand-blue/15 text-brand-blue border border-brand-blue/25"
                  : "text-slate-400 hover:bg-navy-800 hover:text-slate-100"
                }`
              }
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="px-3 py-4 border-t border-navy-700 space-y-1">
          <Link
            to="/dashboard"
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-400 hover:bg-navy-800 hover:text-slate-100 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to app
          </Link>
          <button
            onClick={logout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-400 hover:bg-navy-800 hover:text-red-300 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
          <p className="text-[10px] text-slate-600 text-center pt-3">
            © 2026 BusinessPulse AI · Built for the AWS Hackathon
          </p>
        </div>
      </aside>

      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="h-14 bg-navy-900 border-b border-navy-700 flex items-center justify-between px-4 sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <button onClick={() => setOpen(true)} className="lg:hidden text-slate-400 hover:text-white p-1">
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <p className="text-sm font-semibold text-slate-100">Admin Console</p>
              <p className="text-[11px] text-slate-500">Platform administration</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-brand-blue/30 bg-brand-blue/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-brand-blue">
              <ShieldCheck className="w-3 h-3" />
              Admin
            </span>
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-brand-blue to-brand-purple flex items-center justify-center text-navy-950 text-xs font-bold">
              {user?.name?.charAt(0).toUpperCase() || "A"}
            </div>
            <div className="hidden sm:block">
              <p className="text-xs font-medium text-slate-200">{user?.name}</p>
              <p className="text-[11px] text-slate-500">{user?.email}</p>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          <div key={location.pathname} className="max-w-7xl mx-auto page-enter">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}