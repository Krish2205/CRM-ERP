import EmptyState from '@/shared/ui/feedback/EmptyState.jsx';
import { getWorkspaceLabel } from '@/shared/lib/workspacePreferences.js';
import { Badge, Button } from '@/shared/ui/primitives/Controls.jsx';
import { Link } from 'react-router-dom';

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
export function PageHeader({
  section, title, subtitle, actions, termKey, breadcrumbs = [], leading, eyebrow,
  variant = 'default', className = '',
}) {
  const displayTitle = getWorkspaceLabel(termKey, title);
  return (
    <header className={`flex shrink-0 flex-col gap-4 lg:flex-row lg:items-center lg:justify-between ${
      variant === 'panel' ? 'workspace-hero ui-panel-padding rounded-card' : variant === 'plain' ? '' : 'border-b border-line pb-4'
    } ${className}`}>
      <div className="flex min-w-0 items-center gap-3">
        {leading && <div className="shrink-0">{leading}</div>}
        <div className="min-w-0">
        {breadcrumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap items-center gap-2 text-label text-ink-muted">
            {breadcrumbs.map(({ label, to }, index) => (
              <span key={label} className="inline-flex items-center gap-2">
                {index > 0 && <span aria-hidden="true">/</span>}
                {to ? <Link to={to} className="text-highlight-strong hover:underline">{label}</Link> : label}
              </span>
            ))}
          </nav>
        )}
        {eyebrow || (section && (
          <p className="text-micro font-semibold text-highlight uppercase tracking-wider mb-1">
            {section}
          </p>
        ))}
        <h1 className="text-[24px] leading-[30px] font-extrabold text-ink tracking-tight md:text-display">{displayTitle}</h1>
        {subtitle && (
          <p className="text-body text-ink-muted mt-0.5">{subtitle}</p>
        )}
        </div>
      </div>
      {actions && (
        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">{actions}</div>
      )}
    </header>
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
  'ui-input';

export const selectCls =
  'ui-select appearance-none cursor-pointer';

/* ── Primary Button ────────────────────────────────────────────── */
export function PrimaryButton({ children, onClick, className = '', ...props }) {
  return (
    <Button variant="primary" onClick={onClick} className={className} {...props}>
      {children}
    </Button>
  );
}

/* ── Secondary Button ──────────────────────────────────────────── */
export function SecondaryButton({ children, onClick, className = '', ...props }) {
  return (
    <Button variant="secondary" onClick={onClick} className={className} {...props}>
      {children}
    </Button>
  );
}

/* ── Table Shell (scrollable) ──────────────────────────────────── */
export function TableShell({ children }) {
  return (
    <div
      className="flex-1 min-h-48 overflow-auto rounded-card border border-line bg-surface"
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
          ? 'bg-nav-active text-on-nav-active'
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
export function EmptyTableRow({ colSpan, icon: Icon, message, hint, kind = 'empty' }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-6 py-10">
        <EmptyState icon={Icon} message={message} hint={hint} kind={kind} />
      </td>
    </tr>
  );
}

/* ── Status badge ──────────────────────────────────────────────── */
export function StatusBadge({ label, colorClass }) {
  return (
    <Badge dot className={colorClass}>
      {label}
    </Badge>
  );
}
