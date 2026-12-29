import React, { useState } from 'react';
import { ChevronRight, ChevronDown, Package, Layers, Trash2, Edit2 } from 'lucide-react';

export default function BOMTreeView({ items, onAddAssembly, onAddComponent, onEditItem, onDeleteItem, readOnly = false }) {
  const [expandedItems, setExpandedItems] = useState(new Set());

  const splitCsv = (value) =>
    String(value || '')
      .split(',')
      .map((entry) => entry.trim())
      .filter(Boolean);

  const uniqueValues = (values) => {
    const seen = new Set();
    return values.filter((value) => {
      const key = value.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };

  const getCharacteristicDetails = (item) => {
    const rawCharacteristic = String(item.characteristic || '');
    const [namesPart, valuesPartFromCharacteristic] = rawCharacteristic.split(':');
    const characteristicNamesRaw = splitCsv(namesPart);
    const rawValues = item.characteristic_value || valuesPartFromCharacteristic || '';
    const characteristicValuesRaw = splitCsv(rawValues);

    return {
      characteristicNamesRaw,
      characteristicValuesRaw,
    };
  };

  const buildCharacteristicLines = (characteristicNamesRaw, characteristicValuesRaw) => {
    if (characteristicNamesRaw.length === 0 && characteristicValuesRaw.length === 0) return [];

    if (characteristicNamesRaw.length === 0) {
      return [{
        name: 'Characteristic Value',
        values: uniqueValues(characteristicValuesRaw),
      }];
    }

    const pairableCount = Math.min(characteristicNamesRaw.length, characteristicValuesRaw.length);
    if (pairableCount > 0) {
      const grouped = new Map();
      for (let i = 0; i < pairableCount; i += 1) {
        const name = characteristicNamesRaw[i];
        const value = characteristicValuesRaw[i];
        if (!name) continue;
        if (!grouped.has(name)) grouped.set(name, []);
        const existingValues = grouped.get(name);
        const exists = existingValues.some((entry) => entry.toLowerCase() === String(value).toLowerCase());
        if (value && !exists) existingValues.push(value);
      }

      if (grouped.size > 0) {
        return Array.from(grouped.entries()).map(([name, values]) => ({
          name,
          values,
        }));
      }
    }

    // If only one value exists, apply it to each unique characteristic.
    if (characteristicValuesRaw.length === 1) {
      return uniqueValues(characteristicNamesRaw).map((name) => ({
        name,
        values: [characteristicValuesRaw[0]],
      }));
    }

    // Safe fallback: keep characteristics visible, but avoid assigning wrong values.
    return uniqueValues(characteristicNamesRaw).map((name) => ({
      name,
      values: [],
    }));
  };

  const toggleExpand = (itemId) => {
    const newExpanded = new Set(expandedItems);
    if (newExpanded.has(itemId)) {
      newExpanded.delete(itemId);
    } else {
      newExpanded.add(itemId);
    }
    setExpandedItems(newExpanded);
  };

  const renderTreeItem = (item, level = 0) => {
    const isExpanded = expandedItems.has(item.id);
    const hasChildren = item.children && item.children.length > 0;
    const isAssembly = item.item_type === 'ASSEMBLY';
    const isComponent = item.item_type === 'COMPONENT';
    const { characteristicNamesRaw, characteristicValuesRaw } = getCharacteristicDetails(item);
    const hasCharacteristicDetails = characteristicNamesRaw.length > 0 || characteristicValuesRaw.length > 0;
    const characteristicLines = buildCharacteristicLines(characteristicNamesRaw, characteristicValuesRaw);

    return (
      <div key={item.id} className="ml-3 pl-2 sm:ml-4 sm:pl-3 border-l border-line">
        <div
          className={`flex min-h-10 items-center gap-2 rounded-chip px-2 py-2 hover:bg-sunken transition-colors group relative ${hasChildren ? 'cursor-pointer' : ''}`}
          style={{ paddingLeft: `${level * 24 + 20}px` }}
          onClick={() => hasChildren && toggleExpand(item.id)}
          onKeyDown={(e) => {
            if (!hasChildren) return;
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggleExpand(item.id);
            }
          }}
          role={hasChildren ? 'button' : undefined}
          tabIndex={hasChildren ? 0 : undefined}
          aria-expanded={hasChildren ? isExpanded : undefined}
        >
          {/* Vertical indicator for better hierarchy */}
          {level > 0 && <div className="absolute left-[8px] top-1/2 -translate-y-1/2 w-2 h-px bg-slate-100" />}

          {/* Expand/Collapse */}
          {hasChildren ? (
            <button
              type="button"
              aria-expanded={isExpanded}
              aria-label={isExpanded ? 'Collapse item' : 'Expand item'}
              onClick={(e) => {
                e.stopPropagation();
                toggleExpand(item.id);
              }}
              className="size-6 flex items-center justify-center bg-surface border border-line rounded-chip text-ink-secondary hover:bg-sunken transition-colors cursor-pointer"
            >
              {isExpanded ? (
                <ChevronDown size={14} strokeWidth={3} />
              ) : (
                <ChevronRight size={14} strokeWidth={3} />
              )}
            </button>
          ) : (
            <div className="w-6" />
          )}

          {/* Icon */}
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center shadow-sm border transition-colors ${
            isAssembly ? "bg-amber-50 border-amber-100 text-amber-600" : "bg-indigo-50 border-indigo-100 text-indigo-600"
          }`}>
            {isAssembly ? (
              <Layers size={14} strokeWidth={2.5} />
            ) : (
              <Package size={14} strokeWidth={2.5} />
            )}
          </div>

          {/* Item Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className={`text-[11px] font-black tracking-tight uppercase ${isAssembly ? 'text-slate-900' : 'text-indigo-600 font-mono'}`}>
                {isAssembly ? (
                  <>
                    {item.name}
                    {item.characteristic_code && (
                      <span className="ml-2 text-indigo-600 bg-indigo-50/50 px-1.5 py-0.5 rounded-md border border-indigo-100 text-[9px] font-black tracking-tighter">
                        {item.characteristic_code}
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    {item.material_code}
                    {item.characteristic_code && (
                      <span className="ml-2 text-amber-700 bg-amber-50/80 px-1.5 py-0.5 rounded-md border border-amber-100 text-[9px] font-black tracking-tighter">
                        {item.characteristic_code}
                      </span>
                    )}
                  </>
                )}
              </span>
              <span className="text-[9px] font-black px-2 py-0.5 rounded-md bg-slate-100 text-slate-400 uppercase tracking-widest border border-slate-200/50">
                {isAssembly ? 'Assembly' : 'Component'}
              </span>
              <span
                className={`text-[9px] font-black px-2 py-0.5 rounded-md uppercase tracking-widest border ${
                  item.is_optional
                    ? 'bg-amber-50 text-amber-700 border-amber-100'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-100'
                }`}
              >
                {item.is_optional ? 'Optional' : 'Required'}
              </span>
              {item.characteristic_code && (
                <span
                  className={`text-[9px] font-black px-2 py-0.5 rounded-md uppercase tracking-widest border ${
                    item.characteristic_is_optional
                      ? 'bg-indigo-50 text-indigo-700 border-indigo-100'
                      : 'bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                >
                  {item.characteristic_is_optional ? 'Characteristic Optional' : 'Characteristic Required'}
                </span>
              )}
            </div>
            {isAssembly && item.description && (
              <p className="text-[10px] text-slate-400 font-bold truncate mt-0.5 uppercase tracking-tight">{item.description}</p>
            )}
            {isComponent && item.material_name && (
              <p className="text-[10px] text-slate-400 font-bold truncate mt-0.5 uppercase tracking-tight">{item.material_name}</p>
            )}
            {hasCharacteristicDetails && (
              <div className="mt-1.5 space-y-1">
                {characteristicLines.map((line, lineIndex) => (
                  <div key={`${item.id}-char-line-${line.name}-${lineIndex}`} className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[9px] font-black text-slate-500 uppercase tracking-wider">
                      {line.name}
                    </span>
                    <span className="text-[10px] text-slate-400 font-semibold">:</span>
                    {line.values && line.values.length > 0 ? (
                      line.values.map((value) => (
                        <span
                          key={`${item.id}-char-line-value-${line.name}-${value}`}
                          className="text-[10px] font-semibold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded-md border border-blue-100"
                        >
                          {value}
                        </span>
                      ))
                    ) : (
                      <span
                        className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded-md border border-slate-200"
                      >
                        —
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quantity */}
          <div className="flex items-center gap-6 text-right">
            <div className="flex flex-col items-end">
              <p className="text-[9px] font-black text-slate-300 uppercase tracking-widest">Quantity</p>
              <p className="text-xs font-black text-slate-900 tabular-nums">
                {item.quantity}
              </p>
            </div>
          </div>

          {/* Actions */}
          {!readOnly && (
            <div className="flex items-center gap-2 transition-all ml-4">
              <div className="flex bg-white rounded-card border border-slate-200 shadow-raised p-0.5">
                {isAssembly && (
                  <>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddAssembly?.(item.id);
                      }}
                      className="w-7 h-7 flex items-center justify-center text-amber-600 hover:bg-amber-50 rounded-md transition-colors"
                      title="Add sub-assembly"
                    >
                      <Layers size={12} strokeWidth={2.5} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddComponent?.(item.id);
                      }}
                      className="w-7 h-7 flex items-center justify-center text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors"
                      title="Add component"
                    >
                      <Package size={12} strokeWidth={2.5} />
                    </button>
                  </>
                )}
                {isComponent && (
                  <>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddAssembly?.(item.id);
                      }}
                      className="w-7 h-7 flex items-center justify-center text-amber-600 hover:bg-amber-50 rounded-md transition-colors"
                      title="Add sub-assembly"
                    >
                      <Layers size={12} strokeWidth={2.5} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddComponent?.(item.id);
                      }}
                      className="w-7 h-7 flex items-center justify-center text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors"
                      title="Add sub-component"
                    >
                      <Package size={12} strokeWidth={2.5} />
                    </button>
                  </>
                )}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onEditItem?.(item);
                  }}
                  className="w-7 h-7 flex items-center justify-center text-emerald-600 hover:bg-emerald-50 rounded-md transition-colors"
                  title="Edit item"
                >
                  <Edit2 size={12} strokeWidth={2.5} />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteItem?.(item.id);
                  }}
                  className="w-7 h-7 flex items-center justify-center text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                  title="Delete item"
                >
                  <Trash2 size={12} strokeWidth={2.5} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Children */}
        {hasChildren && isExpanded && (
          <div className="mt-1 mb-2">
            {item.children.map(child => renderTreeItem(child, level + 1))}
          </div>
        )}
      </div>
    );
  };

  if (!items || items.length === 0) {
    return (
      <div className="p-16 text-center border border-slate-100 rounded-lg bg-slate-50/50">
        <div className="w-12 h-12 bg-white border border-slate-100 rounded-card flex items-center justify-center mx-auto mb-4 shadow-raised">
           <Layers size={20} className="text-slate-300" />
        </div>
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2">Empty BOM Structure</p>
        {!readOnly && (
          <p className="text-[9px] text-slate-300 font-bold uppercase tracking-widest">Initialize assembly to begin configuration</p>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-card overflow-hidden border border-slate-100 shadow-raised">
      <div className="divide-y divide-slate-50">
        {items.map(item => renderTreeItem(item))}
      </div>
    </div>
  );
}
