import { useState } from "react";
import { Outlet } from "react-router-dom";
import Sidebar from "@/app/layouts/Sidebar.jsx";
import MobileTopBar from "@/app/layouts/MobileTopBar.jsx";
import MobileNav from "@/app/layouts/MobileNav.jsx";
import PageTransition from "@/shared/motion/PageTransition.jsx";
import GlobalSearchCommand from "@/shared/ui/overlay/GlobalSearchCommand.jsx";

export default function DashboardLayout() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <div className="flex h-dvh flex-col md:flex-row bg-canvas overflow-hidden">
      <MobileTopBar isOpen={mobileNavOpen} onOpen={() => setMobileNavOpen(true)} />
      <MobileNav isOpen={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />
      <Sidebar />
      <GlobalSearchCommand />

      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <div className="flex min-h-0 flex-1 flex-col p-4 md:p-6">
          <PageTransition>
            <Outlet />
          </PageTransition>
        </div>
      </main>
    </div>
  );
}
