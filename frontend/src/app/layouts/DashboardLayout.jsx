import { Outlet } from "react-router-dom";
import Sidebar from "@/app/layouts/Sidebar.jsx";

export default function DashboardLayout() {
  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      <Sidebar />

      <main className="flex-1 overflow-y-auto">
        <div className="min-h-full p-4 md:p-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
