import React from 'react';

/**
 * Enterprise-grade high-density table grid.
 * Consistent with the CRM dashboard design language:
 * - Minimal borders, no aggressive shadows
 * - Compact rows optimised for large datasets (millions of records)
 * - Sticky header for long scroll
 */

export function GridTableContainer({ children, className = '' }) {
  return (
    <div className={`bg-white rounded-lg border border-slate-200 overflow-hidden ${className}`}>
      <div className="overflow-x-auto" style={{ scrollbarWidth: 'thin', scrollbarColor: '#e2e8f0 transparent' }}>
        <table className="w-full border-collapse text-left">
          {children}
        </table>
      </div>
    </div>
  );
}

export function GridTableHeader({ children, className = '' }) {
  return (
    <thead className={`bg-slate-50 border-b border-slate-200 sticky top-0 z-10 select-none ${className}`}>
      <tr className="text-left text-[10px] font-semibold text-slate-400 uppercase tracking-widest">
        {children}
      </tr>
    </thead>
  );
}

export function GridTableTh({ className = '', children, ...props }) {
  return (
    <th className={`px-4 py-2 whitespace-nowrap font-semibold ${className}`} {...props}>
      {children}
    </th>
  );
}

export function GridTableTbody({ children, className = '' }) {
  return (
    <tbody className={`divide-y divide-slate-100 ${className}`}>
      {children}
    </tbody>
  );
}

export function GridTableTr({ isActive = true, className = '', children, ...props }) {
  return (
    <tr
      className={`transition-colors duration-100 ${
        isActive
          ? 'bg-white hover:bg-slate-50/80 cursor-pointer'
          : 'bg-slate-50/50 opacity-40 grayscale select-none pointer-events-none'
      } ${className}`}
      {...props}
    >
      {children}
    </tr>
  );
}

export function GridTableTd({ className = '', children, ...props }) {
  return (
    <td className={`px-4 py-1.5 text-xs text-slate-600 align-middle ${className}`} {...props}>
      {children}
    </td>
  );
}
