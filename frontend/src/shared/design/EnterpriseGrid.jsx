import React from 'react';

/**
 * Reusable components for building enterprise-grade, high-density, compact grids.
 * Styled with Tailwind v4 for a premium, clean, modern dashboard look.
 */

export function GridTableContainer({ children, className = '' }) {
  return (
    <div className={`bg-white rounded-xl border border-slate-200/80 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)] overflow-hidden transition-all duration-300 hover:shadow-[0_8px_30px_-6px_rgba(15,23,42,0.08)] ${className}`}>
      <div className="overflow-x-auto no-scrollbar">
        <table className="w-full border-collapse text-left">
          {children}
        </table>
      </div>
    </div>
  );
}

export function GridTableHeader({ children, className = '' }) {
  return (
    <thead className={`bg-slate-50/70 backdrop-blur-sm border-b border-slate-200/80 sticky top-0 z-10 select-none ${className}`}>
      <tr className="text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">
        {children}
      </tr>
    </thead>
  );
}

export function GridTableTh({ className = '', children, ...props }) {
  return (
    <th className={`px-3 py-2 border-r border-slate-200/60 last:border-r-0 font-bold transition-colors ${className}`} {...props}>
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
      className={`transition-all duration-150 ease-in-out group relative border-l-2 border-l-transparent ${
        isActive 
          ? "odd:bg-white even:bg-slate-50/30 hover:bg-indigo-50/40 hover:border-l-indigo-500 cursor-pointer" 
          : "bg-slate-50 opacity-40 grayscale select-none"
      } ${className}`}
      {...props}
    >
      {children}
    </tr>
  );
}

export function GridTableTd({ className = '', children, ...props }) {
  return (
    <td className={`px-3 py-1.5 text-xs border-r border-slate-100 last:border-r-0 text-slate-600 align-middle ${className}`} {...props}>
      {children}
    </td>
  );
}

