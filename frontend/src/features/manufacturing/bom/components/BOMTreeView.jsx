import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown, Layers, MoreHorizontal, Package, Pencil, Search, X } from 'lucide-react';
import { formatCurrency } from '@/shared/lib/formatters.js';

function flatten(items = []) {
  return items.flatMap((item) => [item, ...flatten(item.children || [])]);
}

function matches(item, query) {
  return [item.name, item.description, item.material_code, item.material_name, item.characteristic, item.characteristic_code, item.characteristic_value]
    .some((value) => String(value || '').toLowerCase().includes(query));
}

function filterTree(items, query) {
  if (!query) return items;
  return items.flatMap((item) => {
    if (matches(item, query)) return [item];
    const children = filterTree(item.children || [], query);
    return children.length ? [{ ...item, children }] : [];
  });
}

function reviewReasons(item) {
  const reasons = [];
  if (item.quantity == null || item.quantity === '' || !Number.isFinite(Number(item.quantity)) || Number(item.quantity) <= 0) {
    reasons.push('Quantity needs review');
  }
  if (item.characteristic_code && !item.characteristic_value && !item.characteristic_is_optional) {
    reasons.push('Characteristic value not specified');
  }
  return reasons;
}

function itemName(item) {
  return item.item_type === 'ASSEMBLY' ? item.name || 'Unnamed assembly' : item.material_name || item.material_code || 'Unnamed component';
}

function Highlight({ value, query }) {
  const text = String(value ?? '');
  if (!query) return text;
  const parts = [];
  let start = 0;
  let match = text.toLowerCase().indexOf(query);
  while (match !== -1) {
    parts.push(text.slice(start, match));
    parts.push(<mark key={match} className="rounded-sm bg-highlight-soft text-highlight-strong">{text.slice(match, match + query.length)}</mark>);
    start = match + query.length;
    match = text.toLowerCase().indexOf(query, start);
  }
  return <>{parts}{text.slice(start)}</>;
}

function QuantityCell({ item, onChange }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const save = async (event) => {
    event.preventDefault();
    const quantity = Number(draft);
    if (!Number.isFinite(quantity) || quantity <= 0) { setError('Enter a positive quantity.'); return; }
    if (saving) return;
    setSaving(true);
    setError('');
    try { await onChange(item, quantity); setEditing(false); }
    catch { setError('Could not save quantity. Please retry.'); }
    finally { setSaving(false); }
  };
  if (editing) return (
    <form onSubmit={save} className="px-3" onKeyDown={(event) => { if (event.key === 'Escape' && !saving) setEditing(false); }}>
      <div className="flex items-center gap-1">
        <input autoFocus type="number" step="any" min="0" aria-label={'Quantity for ' + itemName(item)} value={draft} onChange={(event) => setDraft(event.target.value)} className="w-16 rounded-control border border-control bg-surface px-1 text-body text-ink" />
        <button type="submit" disabled={saving} aria-label="Save quantity" className="text-success"><Check size={16} /></button>
        <button type="button" disabled={saving} aria-label="Cancel quantity edit" onClick={() => setEditing(false)} className="text-ink-muted"><X size={16} /></button>
      </div>
      {error && <p role="alert" className="bom-tree-meta text-danger">{error}</p>}
    </form>
  );
  return <div className="flex items-center gap-1 px-3 tabular-nums text-ink">
    <span>{item.quantity ?? '—'} {item.uom && <span className="text-label text-ink-muted">{item.uom}</span>}</span>
    {onChange && <button type="button" aria-label={'Edit quantity for ' + itemName(item)} title="Edit quantity" className="rounded-control p-1 text-ink-muted hover:bg-sunken hover:text-ink"
      onClick={() => { setDraft(String(item.quantity ?? '')); setError(''); setEditing(true); }}><Pencil size={13} /></button>}
  </div>;
}

function ActionMenu({ item, onAddAssembly, onAddComponent, onEditItem, onDeleteItem }) {
  const [position, setPosition] = useState(null);
  const trigger = useRef(null);
  const menu = useRef(null);

  useEffect(() => {
    if (!position) return undefined;
    const close = (event) => {
      if (event.type === 'keydown' && event.key !== 'Escape') return;
      if (event.type === 'pointerdown' && (menu.current?.contains(event.target) || trigger.current?.contains(event.target))) return;
      setPosition(null);
      if (event.type === 'keydown') trigger.current?.focus();
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
      window.removeEventListener('resize', close);
    };
  }, [position]);

  const run = (action, value) => {
    setPosition(null);
    trigger.current?.focus();
    action?.(value);
  };
  return (
    <>
      <button ref={trigger} type="button" aria-expanded={Boolean(position)} aria-label={'Actions for ' + itemName(item)}
        className="grid size-6 place-items-center rounded-control text-ink-muted hover:bg-sunken hover:text-ink"
        onClick={() => {
          const rect = trigger.current.getBoundingClientRect();
          setPosition(position ? null : { top: Math.max(8, Math.min(rect.bottom + 4, window.innerHeight - 180)), left: Math.max(8, rect.right - 176) });
        }}>
        <MoreHorizontal size={16} />
      </button>
      {position && createPortal(
        <div ref={menu} className="fixed z-(--z-confirm) w-44 rounded-control border border-line bg-surface p-1 text-ink shadow-float" style={position}>
          <button type="button" className="bom-menu-item" onClick={() => run(onAddAssembly, item.id)}>Add sub-assembly</button>
          <button type="button" className="bom-menu-item" onClick={() => run(onAddComponent, item.id)}>Add component</button>
          <button type="button" className="bom-menu-item" onClick={() => run(onEditItem, item)}>Edit item</button>
          <button type="button" className="bom-menu-item text-danger" onClick={() => run(onDeleteItem, item.id)}>Delete item</button>
        </div>, document.body
      )}
    </>
  );
}

export default function BOMTreeView({ items = [], onAddAssembly, onAddComponent, onEditItem, onDeleteItem, onQuantityChange, readOnly = false }) {
  const [expanded, setExpanded] = useState(() => new Set(items.filter((item) => item.children?.length).map((item) => item.id)));
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const allItems = useMemo(() => flatten(items), [items]);
  const visibleTree = useMemo(() => filterTree(items, query), [items, query]);
  const assemblies = allItems.filter((item) => item.item_type === 'ASSEMBLY').length;
  const components = allItems.filter((item) => item.item_type === 'COMPONENT').length;
  const reviewCount = allItems.filter((item) => reviewReasons(item).length).length;
  const hasCost = allItems.some((item) => item.extended_cost != null || item.unit_cost != null);
  const costField = allItems.some((item) => item.extended_cost != null) ? 'extended_cost' : 'unit_cost';
  const toggle = (id) => setExpanded((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });

  const renderItem = (item, level = 0) => {
    const children = item.children || [];
    const isAssembly = item.item_type === 'ASSEMBLY';
    const isOpen = Boolean(query) || expanded.has(item.id);
    const reasons = reviewReasons(item);
    const characteristic = [item.characteristic_code || item.characteristic, item.characteristic_value].filter(Boolean).join(' · ');
    return (
      <li key={item.id}>
        <div className={'bom-tree-grid items-center border-b border-line transition-colors hover:bg-ice ' + (level > 0 ? 'bom-tree-row bom-tree-branch' : 'min-h-12 py-2') + (hasCost ? ' bom-tree-with-cost' : '')}
          style={level > 0 ? { '--branch-x': (level * 20 + 4) + 'px' } : undefined}>
          <div className="flex min-w-0 items-center gap-2" style={{ paddingInlineStart: 12 + Math.min(level, 8) * 20 }}>
            {children.length > 0 ? (
              <button type="button" aria-expanded={isOpen} aria-label={(isOpen ? 'Collapse ' : 'Expand ') + itemName(item)}
                onClick={() => toggle(item.id)} disabled={Boolean(query)}
                className={'grid shrink-0 place-items-center rounded-control text-ink-muted hover:bg-sunken disabled:opacity-70 ' + (level > 0 ? 'size-5' : 'size-6')}>
                {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              </button>
            ) : <span className={'shrink-0 ' + (level > 0 ? 'size-5' : 'size-6')} />}
            <span className={'grid shrink-0 place-items-center rounded-control ' + (level > 0 ? 'size-6 ' : 'size-8 ') + (isAssembly ? 'bg-highlight-soft text-highlight' : 'bg-sunken text-ink-muted')}>
              {isAssembly ? <Layers size={level > 0 ? 14 : 16} /> : <Package size={level > 0 ? 14 : 16} />}
            </span>
            <div className="min-w-0">
              <div className="font-semibold text-ink"><Highlight value={itemName(item)} query={query} /></div>
              {item.material_code && <div className="bom-tree-meta font-mono text-ink-muted"><Highlight value={item.material_code} query={query} /></div>}
              {characteristic && <div className="bom-tree-meta text-ink-muted"><Highlight value={characteristic} query={query} /></div>}
              {isAssembly && item.description && <div className="bom-tree-meta text-ink-muted"><Highlight value={item.description} query={query} /></div>}
              {isAssembly && children.length > 0 && <div className="bom-tree-meta text-ink-muted">{children.length} direct {children.length === 1 ? 'item' : 'items'}</div>}
              {reasons.map((reason) => <div key={reason} className="bom-tree-meta text-warning">{reason}</div>)}
            </div>
          </div>
          <QuantityCell item={item} onChange={readOnly ? undefined : onQuantityChange} />
          <div className="px-3">
            <span className={item.is_optional ? 'ui-badge ui-badge-warning' : 'ui-badge ui-badge-neutral'}>
              {item.is_optional ? 'Optional' : 'Required'}
            </span>
          </div>
          {hasCost && <div className="px-3 text-left tabular-nums text-ink-secondary">{item[costField] != null ? formatCurrency(item[costField]) : '—'}</div>}
          {!readOnly && <div className="bom-tree-actions"><ActionMenu item={item} onAddAssembly={onAddAssembly} onAddComponent={onAddComponent} onEditItem={onEditItem} onDeleteItem={onDeleteItem} /></div>}
        </div>
        {children.length > 0 && isOpen && <ul>{children.map((child) => renderItem(child, level + 1))}</ul>}
      </li>
    );
  };

  return (
    <section className="rounded-card border border-line bg-surface shadow-raised">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
        <div>
          <h2 className="text-section font-semibold text-ink">BOM structure</h2>
          <p className="text-label text-ink-muted">{assemblies} assemblies · {components} components{reviewCount > 0 ? ' · ' + reviewCount + ' to review' : ''}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex h-9 items-center gap-2 rounded-control border border-control bg-surface px-3 text-ink-muted">
            <Search size={15} aria-hidden="true" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search structure" aria-label="Search BOM structure"
              className="min-w-0 bg-transparent text-body text-ink outline-none" />
          </label>
          <button type="button" className="bom-toolbar-button" onClick={() => { setSearch(''); setExpanded(new Set(allItems.filter((item) => item.children?.length).map((item) => item.id))); }}>
            <ChevronsUpDown size={15} /> Expand all
          </button>
          <button type="button" className="bom-toolbar-button" onClick={() => { setSearch(''); setExpanded(new Set()); }}>
            <ChevronsDownUp size={15} /> Collapse all
          </button>
        </div>
      </div>
      {!items.length ? <p className="p-6 text-body text-ink-muted">No BOM items yet. Add an assembly or component to begin.</p>
        : !visibleTree.length ? <p className="p-6 text-body text-ink-muted">No items match your search.</p>
          : <div className="max-h-[65vh] overflow-auto">
            <div className={readOnly ? 'bom-tree-readonly min-w-[480px]' : 'min-w-[600px]'}>
              <div className={'bom-tree-grid sticky top-0 z-(--z-sticky) border-b border-line bg-sunken py-2 text-label font-semibold text-ink-secondary' + (hasCost ? ' bom-tree-with-cost' : '')}>
                <span className="px-3">Structure</span><span className="px-3">Quantity</span><span className="px-3">Requirement</span>
                {hasCost && <span className="px-3">{costField === 'extended_cost' ? 'Extended cost' : 'Unit cost'}</span>}
                {!readOnly && <span className="bom-tree-actions">Actions</span>}
              </div>
              <ul>{visibleTree.map((item) => renderItem(item))}</ul>
            </div>
          </div>}
    </section>
  );
}
