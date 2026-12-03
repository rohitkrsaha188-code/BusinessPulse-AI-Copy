import { NavLink } from "react-router-dom";
import {
  LayoutDashboard, Upload, Package, Users,
  Lightbulb, MessageSquare, FileText, History, ShieldCheck,
  TrendingUp, X, Zap, Activity, Calculator, Sparkles,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { to: "/upload", label: "Upload Data", icon: Upload },
  { to: "/analytics/sales", label: "Sales Analytics", icon: TrendingUp },
  { to: "/analytics/products", label: "Products", icon: Package },
  { to: "/analytics/customers", label: "Customers", icon: Users },
  { to: "/ai/insights", label: "AI Insights", icon: Lightbulb },
  { to: "/ai/chat", label: "AI Assistant", icon: MessageSquare },
  { to: "/ai/anomalies", label: "Anomaly Detector", icon: Activity },
  { to: "/ai/simulator", label: "What-If Simulator", icon: Calculator },
  { to: "/ai/reports", label: "Report Studio", icon: Sparkles },
  { to: "/reports", label: "Reports", icon: FileText },
  { to: "/history", label: "History", icon: History },
];

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export default function Sidebar({ open, onClose }: SidebarProps) {
  const { isAdmin } = useAuth();

  return (
    <>
      {/* Mobile overlay */}
      {open && (
        <div
          className="fixed inset-0 bg-black/60 z-20 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`
          fixed top-0 left-0 h-full z-30 w-64 bg-navy-900 border-r border-navy-700
          flex flex-col transition-transform duration-200
          ${open ? "translate-x-0" : "-translate-x-full"}
          lg:translate-x-0 lg:static lg:z-auto
        `}
      >
        {/* Logo */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-navy-700">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-gradient-to-br from-brand-blue to-brand-purple rounded-lg flex items-center justify-center">
              <Zap className="w-4 h-4 text-navy-950" />
            </div>
            <span className="font-bold text-white text-sm leading-tight">
              BusinessPulse<br />
              <span className="text-brand-blue font-normal text-xs">AI</span>
            </span>
          </div>
          <button onClick={onClose} className="lg:hidden text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors
                ${isActive
                  ? "bg-brand-blue/20 text-brand-blue"
                  : "text-slate-400 hover:bg-navy-800 hover:text-slate-100"
                }`
              }
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              {label}
            </NavLink>
          ))}

          {isAdmin && (
            <>
              <div className="pt-3 pb-1 px-3">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Admin
                </span>
              </div>
              <NavLink
                to="/admin"
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors
                  ${isActive
                    ? "bg-brand-blue/15 text-brand-blue border border-brand-blue/25"
                    : "text-slate-400 hover:bg-navy-800 hover:text-slate-100"
                  }`
                }
              >
                <ShieldCheck className="w-4 h-4 flex-shrink-0" />
                Admin Panel
              </NavLink>
            </>
          )}
        </nav>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-navy-700">
          <p className="text-xs text-slate-500 text-center">BusinessPulse AI v1.0</p>
          <p className="text-[10px] text-slate-600 text-center mt-1">© 2026 BusinessPulse AI</p>
          <p className="text-[10px] text-slate-600 text-center">Built for the AWS Hackathon</p>
        </div>
      </aside>
    </>
  );
}
