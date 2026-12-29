import { useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';

export default function AccessDeniedPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-[60vh] grid place-items-center px-4 py-8">
      <div className="w-full max-w-sm rounded-overlay border border-line bg-surface p-6 sm:p-8 text-center shadow-raised">
        <div className="mx-auto mb-4 grid size-12 place-items-center rounded-card bg-sunken text-ink-muted">
          <Lock size={22} strokeWidth={1.75} />
        </div>
        <h1 className="text-title font-semibold text-ink">Access Denied</h1>
        <p className="mt-2 text-body text-ink-muted">
          Your account does not have permission to access this module.
        </p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ink px-4 text-body font-medium text-surface hover:brightness-110 active:scale-[0.98] cursor-pointer"
        >
          Back to Dashboard
        </button>
      </div>
    </div>
  );
}
