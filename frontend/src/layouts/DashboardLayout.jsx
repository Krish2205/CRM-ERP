import { Outlet } from "react-router-dom";
import Sidebar from "../ui/Sidebar";

export default function DashboardLayout() {
  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      {/* ── Fixed left sidebar ── */}
      <Sidebar />

      {/* ── Scrollable content area ── */}
      <main className="flex-1 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
}