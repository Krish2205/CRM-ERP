import { createContext, useContext, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';

const GridContext = createContext(null);
const MIN_WIDTH = 80;
const MAX_WIDTH = 600;
const clampWidth = (width) => Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, Math.round(width)));

function readWidths(tableId) {
  if (!tableId) return {};
  try {
    const saved = JSON.parse(localStorage.getItem(`ui:columns:${tableId}`) || '{}');
    return Object.fromEntries(Object.entries(saved).filter(([, width]) => Number.isFinite(width))
      .map(([key, width]) => [key, clampWidth(width)]));
  } catch {
    return {};
  }
}

/**
 * Enterprise-grade high-density table grid.
 */

export function GridTableContainer({ children, className = '', tableId, flush = false, ...props }) {
  const [widths, setWidths] = useState(() => readWidths(tableId));
  const widthsRef = useRef(widths);
  const updateWidth = (key, width) => {
    const next = { ...widthsRef.current, [key]: clampWidth(width) };
    widthsRef.current = next;
    setWidths(next);
  };
  const persistWidths = () => {
    if (!tableId) return;
    try {
      localStorage.setItem(`ui:columns:${tableId}`, JSON.stringify(widthsRef.current));
    } catch { /* Resizing still works for this session. */ }
  };
  const resetWidth = (key) => {
    const next = { ...widthsRef.current };
    delete next[key];
    widthsRef.current = next;
    setWidths(next);
    persistWidths();
  };
  return (
    <GridContext.Provider value={tableId ? { widths, updateWidth, persistWidths, resetWidth } : null}>
    <div
      className={`grid-table min-h-0 flex-1 overflow-auto bg-surface ${flush ? 'rounded-none border-0' : 'rounded-card border border-line'} ${className}`}
      style={{ scrollbarWidth: 'thin', scrollbarColor: 'var(--color-line) transparent' }}
      {...props}
    >
      <table className={`ui-table min-w-[720px] text-left tabular-nums ${Object.keys(widths).length ? 'table-fixed' : ''}`}>
        {children}
      </table>
    </div>
    </GridContext.Provider>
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

export function GridTableTh({ className = '', children, columnKey, sortDirection, onSort, ...props }) {
  const grid = useContext(GridContext);
  const drag = useRef(null);
  const key = columnKey || (typeof children === 'string' ? children : null);
  const width = key ? grid?.widths[key] : undefined;
  const startResize = (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    drag.current = { x: event.clientX, width: event.currentTarget.parentElement.getBoundingClientRect().width };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const moveResize = (event) => {
    if (drag.current) grid.updateWidth(key, drag.current.width + event.clientX - drag.current.x);
  };
  const endResize = () => {
    if (!drag.current) return;
    drag.current = null;
    grid.persistWidths();
  };
  const resizeByKey = (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'Home') grid.resetWidth(key);
    else {
      const current = width || event.currentTarget.parentElement.getBoundingClientRect().width;
      grid.updateWidth(key, current + (event.key === 'ArrowRight' ? 16 : -16));
      grid.persistWidths();
    }
  };
  return (
    <th
      scope="col"
      aria-sort={onSort ? sortDirection || 'none' : undefined}
      style={width ? { width } : undefined}
      className={`grid-heading h-[var(--grid-header-height)] whitespace-nowrap border-b border-line px-2.5 text-left text-label font-semibold text-ink-secondary ${className}`}
      {...props}
    >
      {onSort ? (
        <button type="button" onClick={onSort} className="inline-flex items-center gap-1.5 rounded-control hover:text-highlight-strong">
          {children}
          {sortDirection === 'ascending' ? <ArrowUp size={14} /> : sortDirection === 'descending' ? <ArrowDown size={14} /> : <ArrowUpDown size={14} className="text-ink-muted" />}
        </button>
      ) : children}
      {grid && key && (
        <span
          role="separator"
          tabIndex={0}
          aria-label={`Resize ${key} column`}
          aria-orientation="vertical"
          aria-valuemin={MIN_WIDTH}
          aria-valuemax={MAX_WIDTH}
          aria-valuenow={width || 160}
          className="grid-resizer"
          onPointerDown={startResize}
          onPointerMove={moveResize}
          onPointerUp={endResize}
          onPointerCancel={endResize}
          onLostPointerCapture={endResize}
          onKeyDown={resizeByKey}
          onDoubleClick={() => grid.resetWidth(key)}
        />
      )}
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

export function GridTableTr({ isActive = true, selected, className = '', children, ...props }) {
  return (
    <tr
      aria-selected={selected}
      data-selected={selected || undefined}
      className={`group transition-colors duration-[var(--duration-fast)] ${
        isActive
          ? selected ? 'bg-highlight-soft shadow-[inset_2px_0_var(--color-highlight)] cursor-pointer' : 'bg-surface hover:bg-ice cursor-pointer'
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
