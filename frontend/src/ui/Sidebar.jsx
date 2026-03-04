import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  LayoutDashboard,
  Users,
  Megaphone,
  FileText,
  Receipt,
  Package,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Zap,
  Layers,
} from "lucide-react";

const navItems = [
  { to: "/",           label: "Dashboard",   icon: LayoutDashboard, end: true },
  { to: "/leads",      label: "Leads",       icon: Users },
  { to: "/campaigns",  label: "Campaigns",   icon: Megaphone },
  { to: "/quotations",     label: "Quotations",     icon: FileText },
  { to: "/finished-goods",  label: "Finished Goods",  icon: Package },
  { to: "/invoices",        label: "Invoices",       icon: Receipt },
  { to: "/bom",        label: "BOM",         icon: Layers },
];

const bottomItems = [
  { to: "/settings", label: "Settings", icon: Settings, soon: true },
];

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const w = collapsed ? "w-[72px]" : "w-[220px]";

  return (
    <aside
      className={`${w} h-screen bg-slate-900 flex flex-col flex-shrink-0 transition-all duration-200 relative z-10`}
    >
      {/* ── Logo ── */}
      <div className="flex items-center gap-3 px-4 h-16 border-b border-white/10 flex-shrink-0">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center flex-shrink-0 shadow-lg">
          <Zap size={16} className="text-white" />
        </div>
        {!collapsed && (
          <span className="font-bold text-white text-lg tracking-tight truncate">
            CRM
          </span>
        )}
      </div>

      {/* ── Main Nav ── */}
      <nav className="flex-1 py-4 px-2 space-y-1 overflow-y-auto">
        {navItems.map(({ to, label, icon: Icon, end, soon }) => (
          <NavLink
            key={to}
            to={soon ? "#" : to}
            end={end}
            onClick={soon ? (e) => e.preventDefault() : undefined}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all group relative
               ${isActive && !soon
                 ? "bg-indigo-600 text-white shadow-lg shadow-indigo-900/40"
                 : soon
                 ? "text-slate-600 cursor-default"
                 : "text-slate-400 hover:text-white hover:bg-white/10"
               }`
            }
          >
            <Icon size={18} className="flex-shrink-0" />
            {!collapsed && (
              <span className="truncate">{label}</span>
            )}
            {!collapsed && soon && (
              <span className="ml-auto text-[9px] font-bold bg-slate-700 text-slate-400 px-1.5 py-0.5 rounded-full uppercase tracking-wider">
                Soon
              </span>
            )}

            {/* Tooltip when collapsed */}
            {collapsed && (
              <div className="absolute left-full ml-3 px-2.5 py-1.5 bg-slate-800 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50 shadow-xl">
                {label}{soon && " (Soon)"}
              </div>
            )}
          </NavLink>
        ))}
      </nav>

      {/* ── Bottom Section ── */}
      <div className="border-t border-white/10 px-2 py-3 space-y-1">
        {bottomItems.map(({ to, label, icon: Icon, soon }) => (
          <button
            key={to}
            onClick={soon ? undefined : () => navigate(to)}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-500 hover:text-slate-300 hover:bg-white/5 transition-all group relative"
          >
            <Icon size={18} className="flex-shrink-0" />
            {!collapsed && <span className="truncate">{label}</span>}
            {collapsed && (
              <div className="absolute left-full ml-3 px-2.5 py-1.5 bg-slate-800 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50 shadow-xl">
                {label}
              </div>
            )}
          </button>
        ))}

        {/* User + Logout */}
        <div className={`flex items-center gap-3 px-3 py-2.5 rounded-xl ${collapsed ? "justify-center" : ""}`}>
          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
            {user?.email?.charAt(0).toUpperCase() || "U"}
          </div>
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-slate-300 truncate">{user?.email}</p>
              <p className="text-[10px] text-slate-500">Admin</p>
            </div>
          )}
          {!collapsed && (
            <button
              onClick={handleLogout}
              title="Logout"
              className="text-slate-500 hover:text-red-400 transition-colors p-1 rounded-lg hover:bg-red-500/10"
            >
              <LogOut size={15} />
            </button>
          )}
        </div>

        {/* Collapse collapsed logout */}
        {collapsed && (
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center px-3 py-2 rounded-xl text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-all group relative"
            title="Logout"
          >
            <LogOut size={18} />
            <div className="absolute left-full ml-3 px-2.5 py-1.5 bg-slate-800 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50 shadow-xl">
              Logout
            </div>
          </button>
        )}
      </div>

      {/* ── Collapse Toggle ── */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 bg-slate-700 hover:bg-slate-600 border border-slate-600 rounded-full flex items-center justify-center text-slate-300 transition-all shadow-lg z-20"
      >
        {collapsed ? <ChevronRight size={12} /> : <ChevronLeft size={12} />}
      </button>
    </aside>
  );
}