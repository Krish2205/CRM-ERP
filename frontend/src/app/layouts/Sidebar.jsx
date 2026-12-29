import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Users, Megaphone, FileText, Receipt,
  Package, Layers,
  LogOut, ChevronLeft, ChevronRight, Sliders, Shield, ShoppingCart, Rows3, Boxes,
} from 'lucide-react';
import { useState } from 'react';
import { preloadRoute } from '@/app/router/routePreloaders.js';
import { useAuth } from '@/features/auth/state/AuthProvider.jsx';

const SIDEBAR_NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, permission: "dashboard:read" },
  { separator: true, label: "CRM workspace" },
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

export function SidebarNavContent({ collapsed = false, onNavigate, density, onDensityChange }) {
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
                  <p className="px-3 pt-5 pb-1 text-micro font-semibold uppercase tracking-wider text-nav-muted">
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
                `flex h-10 items-center rounded-control text-body font-medium transition-colors ${
                  collapsed ? 'mx-auto size-10 justify-center px-0' : 'gap-3 px-3'
                } ${
                  isActive
                    ? 'bg-nav-active text-on-nav-active'
                    : 'text-nav-muted hover:bg-sunken hover:text-ink'
                }`
              }
              title={collapsed ? item.label : undefined}
              aria-label={collapsed ? item.label : undefined}
            >
              {() => (
                <>
                  <Icon
                    size={18}
                    className="shrink-0"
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
        {onDensityChange && (collapsed ? (
          <button type="button" title="Toggle table density" aria-label="Toggle table density"
            onClick={() => onDensityChange(density === 'compact' ? 'comfortable' : 'compact')}
            className="mx-auto mb-1 grid size-10 place-items-center rounded-control text-nav-muted hover:bg-sunken hover:text-ink">
            <Rows3 size={18} />
          </button>
        ) : (
          <label className="mb-2 flex items-center gap-2 px-3 text-label font-medium text-nav-muted">
            <Rows3 size={16} />
            <span className="flex-1">Table density</span>
            <select value={density} onChange={(event) => onDensityChange(event.target.value)}
              className="rounded-control border border-line bg-sunken px-2 py-1.5 text-label text-ink">
              <option value="comfortable">Comfortable</option>
              <option value="compact">Compact</option>
            </select>
          </label>
        ))}
        <button
          type="button"
          onClick={handleLogout}
          title={collapsed ? 'Logout' : undefined}
          aria-label={collapsed ? 'Logout' : undefined}
          className={`flex h-10 w-full items-center rounded-control text-body font-medium text-nav-muted hover:bg-sunken hover:text-ink cursor-pointer ${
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

export default function Sidebar({ density, onDensityChange }) {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('ui:sidebar-collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem('ui:sidebar-collapsed', String(next));
    } catch {
      // Keep the current session usable without storage.
    }
  };

  return (
    <aside
      className={`workspace-nav hidden lg:flex h-full shrink-0 flex-col border-r border-line text-ink ${
        collapsed ? 'w-[68px]' : 'w-[248px]'
      }`}
    >
      {/* Header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-line px-4">
        {!collapsed && (
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-control bg-nav-active text-on-nav-active"><Boxes size={20} /></span>
            <div>
              <h1 className="truncate text-section font-bold text-ink">BOPP ERP</h1>
              <p className="truncate text-micro text-nav-muted">Manufacturing CRM</p>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          className={`inline-flex size-9 items-center justify-center rounded-full text-nav-muted hover:bg-sunken hover:text-ink cursor-pointer ${
            collapsed ? 'mx-auto' : ''
          }`}
        >
          {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        </button>
      </div>

      <SidebarNavContent collapsed={collapsed} density={density} onDensityChange={onDensityChange} />
    </aside>
  );
}
