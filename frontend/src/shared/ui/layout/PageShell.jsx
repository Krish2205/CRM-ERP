/**
 * PageShell — Shared page layout wrapper.
 * Provides the consistent header, KPI strip, filter bar, and table shell
 * used by every CRM list page (Leads, Campaigns, Quotations, Sales Orders, Invoices).
 *
 * Optimised for large datasets:
 *  - Header stays sticky, table area scrolls independently
 *  - Filter inputs reset pagination on change (caller responsibility)
 *  - Compact row height for maximum data density
 */

/* ── Page Root ─────────────────────────────────────────────────── */
export function PageRoot({ children }) {
  return (
    <div
      className="h-full bg-slate-50 flex flex-col overflow-hidden"
    >
      <div className="max-w-[1600px] mx-auto w-full px-6 pt-6 pb-4 flex flex-col h-full min-h-0 gap-5">
        {children}
      </div>
    </div>
  );
}

/* ── Page Header ───────────────────────────────────────────────── */
export function PageHeader({ section, title, subtitle, actions }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b border-slate-200 shrink-0">
      <div>
        {section && (
          <p className="text-[11px] font-semibold text-indigo-600 uppercase tracking-widest mb-1">
            {section}
          </p>
        )}
        <h1 className="text-xl font-semibold text-slate-900 tracking-tight">{title}</h1>
        {subtitle && (
          <p className="text-xs text-slate-400 mt-0.5 font-medium">{subtitle}</p>
        )}
      </div>
      {actions && (
        <div className="flex items-center gap-2 flex-wrap">{actions}</div>
      )}
    </div>
  );
}

/* ── KPI Strip ─────────────────────────────────────────────────── */
export function KpiStrip({ children }) {
  return (
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 shrink-0">
      {children}
    </div>
  );
}

/* ── Filter Toolbar ────────────────────────────────────────────── */
export function FilterBar({ children }) {
  return (
    <div className="bg-white border border-slate-200 rounded-lg px-4 py-3 shrink-0">
      <div className="flex flex-wrap items-center gap-3">
        {children}
      </div>
    </div>
  );
}

/* ── Shared filter input styles (apply as className) ───────────── */
export const inputCls =
  'h-8 px-3 bg-white border border-slate-200 rounded-md text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-400 focus:border-indigo-400 transition-colors';

export const selectCls =
  'h-8 px-3 bg-white border border-slate-200 rounded-md text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-400 focus:border-indigo-400 transition-colors appearance-none cursor-pointer';

/* ── Primary Button ────────────────────────────────────────────── */
export function PrimaryButton({ children, onClick, className = '', ...props }) {
  return (
    <button
      onClick={onClick}
      className={`h-9 px-4 bg-indigo-600 text-white hover:bg-indigo-700 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 shadow-sm cursor-pointer ${className}`}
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
      className={`h-9 px-4 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${className}`}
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
      className="flex-1 min-h-0 overflow-y-auto bg-white rounded-lg border border-slate-200"
      style={{ scrollbarWidth: 'thin', scrollbarColor: '#e2e8f0 transparent' }}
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
    <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 bg-white rounded-b-lg shrink-0">
      <p className="text-[11px] text-slate-400 font-medium tabular-nums">
        {start.toLocaleString()}–{end.toLocaleString()} of {totalItems.toLocaleString()} records
      </p>
      <div className="flex items-center gap-1">
        <PageBtn onClick={() => onPageChange(currentPage - 1)} disabled={currentPage === 1}>
          ‹
        </PageBtn>
        {pages.map((p, i) =>
          p === '…' ? (
            <span key={`ellipsis-${i}`} className="px-2 text-[11px] text-slate-400 select-none">…</span>
          ) : (
            <PageBtn key={p} onClick={() => onPageChange(p)} active={p === currentPage}>
              {p}
            </PageBtn>
          )
        )}
        <PageBtn onClick={() => onPageChange(currentPage + 1)} disabled={currentPage === totalPages}>
          ›
        </PageBtn>
      </div>
    </div>
  );
}

function PageBtn({ children, onClick, disabled, active }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`min-w-[28px] h-7 px-2 rounded text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
        active
          ? 'bg-indigo-600 text-white'
          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
      }`}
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
      <td colSpan={colSpan} className="px-6 py-16 text-center">
        <div className="flex flex-col items-center gap-2 text-slate-300">
          {Icon && <Icon size={28} strokeWidth={1.5} />}
          <p className="text-[12px] font-medium text-slate-400">{message}</p>
          {hint && <p className="text-[11px] text-slate-300">{hint}</p>}
        </div>
      </td>
    </tr>
  );
}

/* ── Status badge ──────────────────────────────────────────────── */
export function StatusBadge({ label, colorClass }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold ${colorClass}`}>
      {label}
    </span>
  );
}
