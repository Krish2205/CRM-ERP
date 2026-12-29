import { PageHeader } from "@/shared/ui/layout/PageShell.jsx";
import { ArrowRight, LayoutDashboard } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function Home() {
  const navigate = useNavigate();

  return (
    <div className="workspace-canvas ui-page-width ui-page-spacing h-full overflow-y-auto">
      <div className="max-w-xl rounded-card border border-line bg-surface p-6">
        <div className="grid size-12 place-items-center rounded-card bg-ink text-accent mb-4">
          <LayoutDashboard size={22} />
        </div>
        <PageHeader variant="plain" title="Welcome to Enterprise CRM" />
        <p className="mt-2 text-body text-ink-muted">
          Use the left navigation to manage leads, campaigns, quotations, invoices, and manufacturing workflows.
        </p>
        <button
          type="button"
          onClick={() => navigate("/")}
          className="mt-6 inline-flex h-9 pointer-coarse:h-11 items-center justify-center gap-2 rounded-full bg-ink px-4 text-body font-medium text-surface hover:brightness-110 active:scale-[0.98] cursor-pointer"
        >
          Open Dashboard
          <ArrowRight size={15} />
        </button>
      </div>
    </div>
  );
}
