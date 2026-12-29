import React from 'react';

/**
 * Enterprise-grade high-density table grid.
 */

export function GridTableContainer({ children, className = '', ...props }) {
  return (
    <div
      className={`grid-table min-h-0 flex-1 overflow-auto rounded-card border border-line bg-surface ${className}`}
      style={{ scrollbarWidth: 'thin', scrollbarColor: 'var(--color-line) transparent' }}
      {...props}
    >
      <table className="w-full min-w-[720px] border-collapse text-left tabular-nums">
        {children}
      </table>
    </div>
  );
}

export function GridTableHeader({ children, className = '', ...props }) {
  return (
    <thead className={`sticky top-0 z-(--z-sticky) bg-sunken select-none ${className}`} {...props}>
      <tr className="text-left text-label font-medium text-ink-muted">
        {children}
      </tr>
    </thead>
  );
}

export function GridTableTh({ className = '', children, ...props }) {
  return (
    <th
      className={`h-[var(--grid-header-height)] whitespace-nowrap border-b border-line px-2.5 text-left text-label font-semibold text-ink-secondary ${className}`}
      {...props}
    >
      {children}
    </th>
  );
}

export function GridTableTbody({ children, className = '', ...props }) {
  return (
    <tbody className={`divide-y divide-line ${className}`} {...props}>
      {children}
    </tbody>
  );
}

export function GridTableTr({ isActive = true, className = '', children, ...props }) {
  return (
    <tr
      className={`group transition-colors duration-100 ${
        isActive
          ? 'bg-surface even:bg-stripe hover:bg-ice cursor-pointer'
          : 'bg-sunken/60 opacity-50 select-none pointer-events-none'
      } ${className}`}
      {...props}
    >
      {children}
    </tr>
  );
}

export function GridTableTd({ className = '', children, ...props }) {
  return (
    <td className={`h-[var(--grid-row-height)] whitespace-nowrap px-2.5 text-[13px] leading-[18px] text-ink-secondary align-middle tabular-nums ${className}`} {...props}>
      {children}
    </td>
  );
}
