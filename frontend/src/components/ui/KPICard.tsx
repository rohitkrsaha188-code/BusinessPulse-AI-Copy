import type { LucideIcon } from "lucide-react";

interface KPICardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  trend?: string;
  trendUp?: boolean;
  color?: "blue" | "purple" | "cyan" | "green" | "red";
}

// Tints from the premium palette, so the icons read as one family on near-black.
const colorClasses = {
  blue: "text-[#c9a45c] bg-[#c9a45c]/10 border border-[#c9a45c]/20",
  purple: "text-[#6f93b8] bg-[#6f93b8]/10 border border-[#6f93b8]/20",
  cyan: "text-[#7fb0aa] bg-[#7fb0aa]/10 border border-[#7fb0aa]/20",
  green: "text-[#6fae8c] bg-[#6fae8c]/10 border border-[#6fae8c]/20",
  red: "text-[#c96a5f] bg-[#c96a5f]/10 border border-[#c96a5f]/20",
};

export default function KPICard({ title, value, icon: Icon, trend, trendUp, color = "blue" }: KPICardProps) {
  return (
    <div className="card">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-slate-400 mb-1">{title}</p>
          <p className="text-2xl font-bold text-white">{value}</p>
          {trend && (
            <p
              className={`text-xs mt-1.5 font-medium ${
                trendUp !== undefined
                  ? trendUp
                    ? "text-[#6fae8c]"
                    : "text-[#c96a5f]"
                  : "text-slate-500"
              }`}
            >
              {trend}
            </p>
          )}
        </div>
        <div className={`w-10 h-10 rounded-lg ${colorClasses[color]} flex items-center justify-center`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}
