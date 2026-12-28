import EmptyState from '@/shared/ui/feedback/EmptyState.jsx';
import { getWorkspaceLabel } from '@/shared/lib/workspacePreferences.js';

/**
 * PageShell — Shared page layout wrapper.
 * Provides the consistent header, KPI strip, filter bar, and table shell
 * used by every CRM list page (Leads, Campaigns, Quotations, Sales Orders, Invoices).
 */

/* ── Page Root ─────────────────────────────────────────────────── */
export function PageRoot({ children }) {
  return (
    <div className="h-full bg-canvas flex flex-col overflow-hidden">
      <div className="max-w-[1600px] mx-auto w-full px-4 md:px-6 pt-4 md:pt-6 pb-16 md:pb-4 flex flex-col h-full min-h-0 gap-4">
        {children}
      </div>
    </div>
  );
}

/* ── Page Header ───────────────────────────────────────────────── */
export function PageHeader({ section, title, subtitle, actions, termKey }) {
  const displayTitle = getWorkspaceLabel(termKey, title);
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between shrink-0">
      <div>
        {section && (
          <p className="text-micro font-medium text-ink-muted uppercase tracking-wider mb-0.5">
            {section}
          </p>
        )}
        <h1 className="text-title font-semibold text-ink tracking-tight">{displayTitle}</h1>
        {subtitle && (
          <p className="text-body text-ink-muted mt-0.5">{subtitle}</p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      )}
    </div>
  );
}

/* ── KPI Strip ─────────────────────────────────────────────────── */
export function KpiStrip({ children }) {
  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4 shrink-0">
      {children}
    </div>
  );
}

/* ── Filter Toolbar ────────────────────────────────────────────── */
export function FilterBar({ children }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-card border border-line bg-surface p-2 shrink-0">
      {children}
    </div>
  );
}

/* ── Shared filter input styles (apply as className) ───────────── */
export const inputCls =
  'h-9 pointer-coarse:h-11 px-3 bg-surface border border-control rounded-control text-body text-ink placeholder:text-ink-muted focus:border-accent-strong focus:outline-2 focus:outline-accent transition-colors';

export const selectCls =
  'h-9 pointer-coarse:h-11 px-3 bg-surface border border-control rounded-control text-body text-ink focus:border-accent-strong focus:outline-2 focus:outline-accent transition-colors appearance-none cursor-pointer';

/* ── Primary Button ────────────────────────────────────────────── */
export function PrimaryButton({ children, onClick, className = '', ...props }) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex h-9 pointer-coarse:h-11 items-center justify-center gap-2 rounded-full px-4 text-body font-medium active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none bg-ink text-white hover:bg-slate-700 cursor-pointer ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

/* ── Secondary Button ──────────────────────────────────────────── */
export function SecondaryButton({ children, onClick, className = '', ...props }) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex h-9 pointer-coarse:h-11 items-center justify-center gap-2 rounded-full px-4 text-body font-medium active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none border border-line bg-surface text-ink-secondary hover:bg-sunken cursor-pointer ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

/* ── Table Shell (scrollable) ──────────────────────────────────── */
export function TableShell({ children }) {
  return (
    <div
      className="flex-1 min-h-0 overflow-y-auto rounded-card border border-line bg-surface"
      style={{ scrollbarWidth: 'thin', scrollbarColor: '#e2e2e0 transparent' }}
    >
      {children}
    </div>
  );
}

/* ── Pagination Bar ────────────────────────────────────────────── */
export function Pagination({ currentPage, totalPages, totalItems, pageSize, onPageChange }) {
  if (totalPages <= 1) return null;

  const start = (currentPage - 1) * pageSize + 1;
  const end   = Math.min(currentPage * pageSize, totalItems);

  const pages = buildPageRange(currentPage, totalPages);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-t border-line bg-surface rounded-b-card shrink-0 text-label text-ink-muted">
      <p className="font-medium tabular-nums">
        {start.toLocaleString()}–{end.toLocaleString()} of {totalItems.toLocaleString()} records
      </p>
      <div className="flex items-center gap-1">
        <PageBtn
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          aria-label="Previous page"
        >
          ‹
        </PageBtn>
        <span className="sm:hidden px-2 tabular-nums font-medium">
          {currentPage} / {totalPages}
        </span>
        <div className="hidden sm:flex items-center gap-1">
          {pages.map((p, i) =>
            p === '…' ? (
              <span key={`ellipsis-${i}`} className="px-2 text-label text-ink-muted select-none">…</span>
            ) : (
              <PageBtn
                key={p}
                onClick={() => onPageChange(p)}
                active={p === currentPage}
                aria-current={p === currentPage ? 'page' : undefined}
              >
                {p}
              </PageBtn>
            )
          )}
        </div>
        <PageBtn
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          aria-label="Next page"
        >
          ›
        </PageBtn>
      </div>
    </div>
  );
}

function PageBtn({ children, onClick, disabled, active, ...props }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`size-8 pointer-coarse:size-11 inline-flex items-center justify-center rounded-control text-label font-medium tabular-nums transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
        active
          ? 'bg-ink text-white'
          : 'bg-surface border border-line text-ink-secondary hover:bg-sunken'
      }`}
      {...props}
    >
      {children}
    </button>
  );
}

function buildPageRange(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  if (current <= 4) return [1, 2, 3, 4, 5, '…', total];
  if (current >= total - 3) return [1, '…', total - 4, total - 3, total - 2, total - 1, total];
  return [1, '…', current - 1, current, current + 1, '…', total];
}

/* ── Empty State ───────────────────────────────────────────────── */
export function EmptyTableRow({ colSpan, icon: Icon, message, hint }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-6 py-10">
        <EmptyState icon={Icon} message={message} hint={hint} />
      </td>
    </tr>
  );
}

/* ── Status badge ──────────────────────────────────────────────── */
export function StatusBadge({ label, colorClass }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-chip px-2 py-0.5 text-label font-medium ${colorClass}`}>
      <span className="size-1.5 rounded-full bg-current shrink-0" aria-hidden="true" />
      {label}
    </span>
  );
}
