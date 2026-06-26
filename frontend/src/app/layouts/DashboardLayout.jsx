import { Outlet } from "react-router-dom";
import Sidebar from "@/app/layouts/Sidebar.jsx";

export default function DashboardLayout() {
  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      <Sidebar />

      <main className="flex-1 overflow-hidden flex flex-col">
        <div className="flex-1 p-4 md:p-6 flex flex-col min-h-0">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
