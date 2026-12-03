import { NavLink } from "react-router-dom";
import type { LucideIcon } from "lucide-react";

interface SidebarItemProps {
  to: string;
  icon: LucideIcon;
  label: string;
  badge?: number;
  collapsed?: boolean;
  onClick?: () => void;
}

export default function SidebarItem({
  to,
  icon: Icon,
  label,
  badge,
  collapsed = false,
  onClick,
}: SidebarItemProps) {
  return (
    <NavLink
      to={to}
      onClick={onClick}
      title={collapsed ? label : undefined}
      aria-label={label}
      className={({ isActive }) =>
        `
        group relative flex items-center rounded-xl transition-all duration-200
        ${collapsed ? "justify-center px-2.5 py-2.5" : "justify-between px-3.5 py-2.5"}
        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60
        ${
          isActive
            ? "bg-gradient-to-r from-blue-600/90 to-indigo-600/90 text-white shadow-md shadow-blue-600/25 border border-blue-400/30"
            : "text-slate-600 dark:text-slate-300 hover:bg-white/45 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white border border-transparent"
        }
      `
      }
    >
      <div className={`flex items-center ${collapsed ? "" : "gap-3 min-w-0"}`}>
        <Icon size={18} className="shrink-0" />
        {!collapsed && <span className="text-sm font-medium truncate">{label}</span>}
      </div>

      {!collapsed && badge !== undefined && badge > 0 && (
        <span className="rounded-full bg-blue-500/20 dark:bg-blue-400/20 text-blue-700 dark:text-blue-200 border border-blue-400/30 px-2 py-0.5 text-[11px] font-semibold">
          {badge}
        </span>
      )}
    </NavLink>
  );
}
