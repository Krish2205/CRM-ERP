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
    <div className="workspace-canvas h-full flex flex-col overflow-y-auto">
      <div className="ui-page-width ui-page-spacing flex flex-col flex-1 min-h-0">
        {children}
      </div>
    </div>
  );
}

/* ── Page Header ───────────────────────────────────────────────── */
export function PageHeader({ section, title, subtitle, actions, termKey }) {
  const displayTitle = getWorkspaceLabel(termKey, title);
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between shrink-0 border-b border-line pb-4">
      <div>
        {section && (
          <p className="text-micro font-semibold text-highlight uppercase tracking-wider mb-1">
            {section}
          </p>
        )}
        <h1 className="text-[24px] leading-[30px] font-extrabold text-ink tracking-tight md:text-display">{displayTitle}</h1>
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
    <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 xl:grid-cols-4 shrink-0">
      {children}
    </div>
  );
}

/* ── Filter Toolbar ────────────────────────────────────────────── */
export function FilterBar({ children }) {
  return (
    <div className="ui-panel flex flex-wrap items-center gap-2 p-4 shrink-0">
      {children}
    </div>
  );
}

/* ── Shared filter input styles (apply as className) ───────────── */
export const inputCls =
  'ui-control h-10 pointer-coarse:h-11 bg-surface border border-control text-body text-ink placeholder:text-ink-muted focus:border-highlight transition-colors';

export const selectCls =
  'ui-control h-10 pointer-coarse:h-11 bg-surface border border-control text-body text-ink focus:border-highlight transition-colors appearance-none cursor-pointer';

/* ── Primary Button ────────────────────────────────────────────── */
export function PrimaryButton({ children, onClick, className = '', ...props }) {
  return (
    <button
      onClick={onClick}
      className={`ui-control inline-flex h-10 pointer-coarse:h-11 items-center justify-center gap-2 text-body font-semibold shadow-primary active:translate-y-px disabled:bg-sunken disabled:text-ink-muted disabled:shadow-none disabled:pointer-events-none bg-brand text-on-brand hover:bg-brand-hover cursor-pointer ${className}`}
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
      className={`ui-control inline-flex h-10 pointer-coarse:h-11 items-center justify-center gap-2 text-body font-medium disabled:text-ink-muted disabled:pointer-events-none bg-sunken text-highlight-strong hover:bg-ice cursor-pointer ${className}`}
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
      className="flex-1 min-h-48 overflow-y-auto rounded-card border border-line bg-surface"
      style={{ scrollbarWidth: 'thin', scrollbarColor: 'var(--color-line) transparent' }}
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
          ? 'bg-highlight text-white'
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
