import { NavLink, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, Users, Megaphone, FileText, Receipt,
  Package, Layers, Factory, DollarSign, ClipboardList, Settings,
  LogOut, ChevronLeft, ChevronRight, Sliders
} from 'lucide-react';
import { useState } from 'react';

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const navItems = [
    { to: "/", label: "Dashboard", icon: LayoutDashboard },
    { to: "/leads", label: "Leads", icon: Users },
    { to: "/campaigns", label: "Campaigns", icon: Megaphone },
    { to: "/quotations", label: "Quotations", icon: FileText },
    { to: "/invoices", label: "Invoices", icon: Receipt },
    
    // BOM/ERP Section
    { separator: true, label: "Manufacturing ERP" },
    { to: "/materials", label: "Materials", icon: Package },
    { to: "/bom", label: "Bill of Materials", icon: Layers },
    { to: "/routing", label: "Routing", icon: Factory },
    { to: "/costing", label: "Costing", icon: DollarSign },
    { to: "/production", label: "Production", icon: ClipboardList },

    // Admin Section
    { separator: true, label: "Administration" },
    { to: "/admin/config", label: "Dynamic Config", icon: Sliders },
  ];

  return (
    <aside className={`bg-slate-900 text-white min-h-screen transition-all duration-300 flex flex-col border-r border-slate-800 ${
      collapsed ? 'w-20' : 'w-64'
    }`}>
      
      {/* Header */}
      <div className="p-4 border-b border-slate-800 flex items-center justify-between">
        {!collapsed && (
          <div>
            <h1 className="text-lg font-semibold text-white">BOPP ERP</h1>
            <p className="text-xs text-slate-400">Manufacturing CRM</p>
          </div>
        )}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="p-2 hover:bg-slate-800 rounded-md transition-colors"
        >
          {collapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
        </button>
      </div>
      
      {/* Navigation */}
      <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
        {navItems.map((item, idx) => {
          if (item.separator) {
            return (
              <div key={idx} className={`pt-4 pb-1 ${collapsed ? 'border-t border-slate-800' : ''}`}>
                {!collapsed && (
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider px-3">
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
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2.5 rounded-md transition-all group ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
              title={collapsed ? item.label : ''}
            >
              <Icon size={20} className="flex-shrink-0" />
              {!collapsed && (
                <span className="font-medium">{item.label}</span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="p-3 border-t border-slate-800 space-y-1">
        <button className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-md text-slate-300 hover:bg-slate-800 hover:text-white transition-all">
          <Settings size={20} className="flex-shrink-0" />
          {!collapsed && <span className="font-medium">Settings</span>}
        </button>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-md text-red-300 hover:bg-red-500/10 hover:text-red-200 transition-all"
        >
          <LogOut size={20} className="flex-shrink-0" />
          {!collapsed && <span className="font-medium">Logout</span>}
        </button>
      </div>
    </aside>
  );
}
