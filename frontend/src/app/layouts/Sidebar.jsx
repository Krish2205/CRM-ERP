import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Users, Megaphone, FileText, Receipt,
  Package, Layers,
  LogOut, ChevronLeft, ChevronRight, Sliders, Shield, ShoppingCart,
} from 'lucide-react';
import { useState } from 'react';
import { preloadRoute } from '@/app/router/routePreloaders.js';
import { useAuth } from '@/features/auth/state/AuthProvider.jsx';

const SIDEBAR_NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, permission: "dashboard:read" },
  { to: "/campaigns", label: "Campaigns", icon: Megaphone, permission: "campaigns:read" },
  { to: "/leads", label: "Leads", icon: Users, permission: "leads:read" },
  { to: "/quotations", label: "Quotations", icon: FileText, permission: "quotations:read" },
  { to: "/sales-orders", label: "Sales Orders", icon: ShoppingCart, permission: "quotations:read" },
  { to: "/invoices", label: "Invoices", icon: Receipt, permission: "invoices:read" },

  // BOM/ERP Section
  { separator: true, label: "Manufacturing ERP" },
  { to: "/materials", label: "Materials", icon: Package, permission: "materials:read" },
  { to: "/inventory", label: "Inventory", icon: Package, permission: "materials:read" },
  { to: "/bom", label: "Bill of Materials", icon: Layers, permission: "bom:read" },

  // Admin Section
  { separator: true, label: "Administration" },
  { to: "/admin/config", label: "Dynamic Config", icon: Sliders, permission: "config:read" },
  { to: "/security", label: "Security", icon: Shield, permission: "dashboard:read" },
];

export function SidebarNavContent({ collapsed = false, onNavigate }) {
  const navigate = useNavigate();
  const { hasPermission, logout } = useAuth();

  const handleLogout = () => {
    logout();
    onNavigate?.();
    navigate('/login');
  };

  const visibleNavItems = SIDEBAR_NAV_ITEMS.filter((item) => {
    if (item.separator) return true;
    return hasPermission(item.permission);
  });

  const cleanedNavItems = visibleNavItems.filter((item, idx, arr) => {
    if (!item.separator) return true;
    const prev = arr[idx - 1];
    const next = arr[idx + 1];
    return Boolean(prev && !prev.separator && next && !next.separator);
  });

  return (
    <>
      {/* Navigation */}
      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
        {cleanedNavItems.map((item, idx) => {
          if (item.separator) {
            return (
              <div
                key={idx}
                className={collapsed ? 'mt-3 border-t border-line pt-3' : ''}
              >
                {!collapsed && (
                  <p className="px-3 pt-5 pb-1 text-label font-medium text-ink-muted">
                    {item.label}
                  </p>
                )}
              </div>
            );
          }

          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              onMouseEnter={() => preloadRoute(item.to)}
              onFocus={() => preloadRoute(item.to)}
              onTouchStart={() => preloadRoute(item.to)}
              className={({ isActive }) =>
                `flex h-10 items-center rounded-full text-body font-medium transition-colors ${
                  collapsed ? 'mx-auto size-10 justify-center px-0' : 'gap-3 px-3'
                } ${
                  isActive
                    ? 'bg-ink text-white hover:bg-ink'
                    : 'text-ink-secondary hover:bg-sunken'
                }`
              }
              title={collapsed ? item.label : undefined}
              aria-label={collapsed ? item.label : undefined}
            >
              {({ isActive }) => (
                <>
                  <Icon
                    size={18}
                    className={`shrink-0 ${isActive ? 'text-accent' : ''}`}
                  />
                  {!collapsed && (
                    <span className="truncate transition-opacity duration-150 opacity-100">
                      {item.label}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="shrink-0 border-t border-line p-3">
        <button
          type="button"
          onClick={handleLogout}
          title={collapsed ? 'Logout' : undefined}
          aria-label={collapsed ? 'Logout' : undefined}
          className={`flex h-10 w-full items-center rounded-full text-body font-medium text-danger hover:bg-danger-soft cursor-pointer ${
            collapsed ? 'mx-auto size-10 justify-center px-0' : 'gap-3 px-3'
          }`}
        >
          <LogOut size={18} className="shrink-0" />
          {!collapsed && (
            <span className="truncate transition-opacity duration-150 opacity-100">
              Logout
            </span>
          )}
        </button>
      </div>
    </>
  );
}

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={`hidden md:flex h-full shrink-0 flex-col border-r border-line bg-surface text-ink-secondary ${
        collapsed ? 'w-20' : 'w-64'
      }`}
    >
      {/* Header */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-line px-4">
        {!collapsed && (
          <div className="min-w-0 transition-opacity duration-150 opacity-100">
            <h1 className="truncate text-section font-semibold text-ink">BOPP ERP</h1>
            <p className="truncate text-micro text-ink-muted">Manufacturing CRM</p>
          </div>
        )}
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className={`inline-flex size-9 items-center justify-center rounded-full text-ink-muted hover:bg-sunken hover:text-ink cursor-pointer ${
            collapsed ? 'mx-auto' : ''
          }`}
        >
          {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        </button>
      </div>

      <SidebarNavContent collapsed={collapsed} />
    </aside>
  );
}
