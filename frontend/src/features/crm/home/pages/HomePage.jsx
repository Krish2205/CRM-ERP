import { ArrowRight, LayoutDashboard } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function Home() {
  const navigate = useNavigate();

  return (
    <div className="page-shell">
      <div className="max-w-3xl mx-auto py-10">
        <div className="section-card p-8">
          <div className="w-12 h-12 rounded-lg bg-indigo-600 text-white flex items-center justify-center mb-4">
            <LayoutDashboard size={22} />
          </div>
          <h1 className="text-2xl font-semibold text-slate-900">Welcome to Enterprise CRM</h1>
          <p className="text-slate-600 mt-2">
            Use the left navigation to manage leads, campaigns, quotations, invoices, and manufacturing workflows.
          </p>
          <button
            onClick={() => navigate("/")}
            className="btn-primary mt-6 inline-flex items-center gap-2"
          >
            Open Dashboard
            <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
