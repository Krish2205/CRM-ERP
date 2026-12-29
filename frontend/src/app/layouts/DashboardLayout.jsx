import { useEffect, useState } from "react";
import { useAuth } from "@/features/auth/state/AuthProvider.jsx";
import ThemeProvider from "@/shared/theme/ThemeProvider.jsx";
import ThemeControl from "@/shared/theme/ThemeControl.jsx";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "@/app/layouts/Sidebar.jsx";
import MobileTopBar from "@/app/layouts/MobileTopBar.jsx";
import MobileNav from "@/app/layouts/MobileNav.jsx";
import PageTransition from "@/shared/motion/PageTransition.jsx";
import GlobalSearchCommand from "@/shared/ui/overlay/GlobalSearchCommand.jsx";

const PAGE_LABELS = {
  "/": "Dashboard", "/home": "Home", "/leads": "Leads", "/campaigns": "Campaigns",
  "/quotations": "Quotations", "/sales-orders": "Sales Orders", "/invoices": "Invoices",
  "/materials": "Materials", "/inventory": "Inventory", "/bom": "Bill of Materials",
  "/admin/config": "Configuration", "/security": "Security",
};

export default function DashboardLayout() {
  const { user } = useAuth();
  return (
    <ThemeProvider key={user?.id ?? "guest"} userId={user?.id}>
      <DashboardWorkspace />
    </ThemeProvider>
  );
}

function DashboardWorkspace() {
  const { pathname } = useLocation();
  const legacyPageSpacing = /^\/(materials|inventory|bom)(\/|$)/.test(pathname);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = (event) => {
      if (event.matches) setMobileNavOpen(false);
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);
  const [density, setDensity] = useState(() => {
    try {
      return localStorage.getItem("ui:table-density") === "compact" ? "compact" : "comfortable";
    } catch {
      return "comfortable";
    }
  });

  const changeDensity = (value) => {
    setDensity(value);
    try {
      localStorage.setItem("ui:table-density", value);
    } catch {
      // Keep the current session usable when storage is unavailable.
    }
  };

  return (
    <div data-density={density} className="workspace-canvas flex h-dvh flex-row bg-canvas overflow-hidden">
      <MobileNav isOpen={mobileNavOpen} onClose={() => setMobileNavOpen(false)} density={density} onDensityChange={changeDensity} />
      <Sidebar density={density} onDensityChange={changeDensity} />
      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className="relative z-(--z-topbar) flex h-[60px] shrink-0 items-center justify-between gap-3 border-b border-line bg-surface ui-page-gutter shadow-bar">
          <div className="flex min-w-0 items-center gap-2 text-label text-ink-muted">
            <MobileTopBar isOpen={mobileNavOpen} onOpen={() => setMobileNavOpen(true)} />
            <span className="hidden sm:inline">Workspace</span><span className="hidden sm:inline" aria-hidden="true">/</span>
            <span className="truncate font-semibold text-ink">{PAGE_LABELS[pathname] || (pathname.startsWith("/bom/") ? PAGE_LABELS["/bom"] : "Record details")}</span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <ThemeControl />
            <GlobalSearchCommand />
          </div>
        </header>
        <div className={`flex min-h-0 flex-1 flex-col ${legacyPageSpacing ? "ui-page-width ui-page-spacing" : ""}`}>
          <PageTransition>
            <Outlet />
          </PageTransition>
        </div>
      </main>
    </div>
  );
}
