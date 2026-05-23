import React, { useState } from 'react';
import { ChevronRight, ChevronDown, Package, Layers, Trash2, Edit2, Plus } from 'lucide-react';

export default function BOMTreeView({ items, onAddAssembly, onAddComponent, onEditItem, onDeleteItem, readOnly = false }) {
  const [expandedItems, setExpandedItems] = useState(new Set());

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

    return (
      <div key={item.id} className="border-l border-slate-100 ml-3">
        <div
          className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50/80 rounded-xl transition-all group relative"
          style={{ paddingLeft: `${level * 24 + 20}px` }}
        >
          {/* Vertical indicator for better hierarchy */}
          {level > 0 && <div className="absolute left-[8px] top-1/2 -translate-y-1/2 w-2 h-px bg-slate-100" />}

          {/* Expand/Collapse */}
          {hasChildren ? (
            <button
              onClick={() => toggleExpand(item.id)}
              className="w-6 h-6 flex items-center justify-center bg-white border border-slate-200 rounded-md hover:bg-slate-900 hover:text-white transition-all shadow-sm"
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
            </div>
            {isAssembly && item.description && (
              <p className="text-[10px] text-slate-400 font-bold truncate mt-0.5 uppercase tracking-tight">{item.description}</p>
            )}
            {isComponent && item.material_name && (
              <p className="text-[10px] text-slate-400 font-bold truncate mt-0.5 uppercase tracking-tight">{item.material_name}</p>
            )}
          </div>

          {/* Quantity */}
          <div className="flex items-center gap-6 text-right">
            {isComponent && item.characteristic_value && (
              <span className="text-indigo-600 font-black bg-white px-2 py-1 rounded-md border border-indigo-100 text-[9px] uppercase tracking-tighter shadow-sm">
                Val: {item.characteristic_value}
              </span>
            )}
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
              <div className="flex bg-white rounded-lg border border-slate-200 shadow-sm p-0.5">
                {isAssembly && (
                  <>
                    <button
                      onClick={() => onAddAssembly?.(item.id)}
                      className="w-7 h-7 flex items-center justify-center text-amber-600 hover:bg-amber-50 rounded-md transition-colors"
                      title="Add sub-assembly"
                    >
                      <Layers size={12} strokeWidth={2.5} />
                    </button>
                    <button
                      onClick={() => onAddComponent?.(item.id)}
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
                      onClick={() => onAddAssembly?.(item.id)}
                      className="w-7 h-7 flex items-center justify-center text-amber-600 hover:bg-amber-50 rounded-md transition-colors"
                      title="Add sub-assembly"
                    >
                      <Layers size={12} strokeWidth={2.5} />
                    </button>
                    <button
                      onClick={() => onAddComponent?.(item.id)}
                      className="w-7 h-7 flex items-center justify-center text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors"
                      title="Add sub-component"
                    >
                      <Package size={12} strokeWidth={2.5} />
                    </button>
                  </>
                )}
                <button
                  onClick={() => onEditItem?.(item)}
                  className="w-7 h-7 flex items-center justify-center text-emerald-600 hover:bg-emerald-50 rounded-md transition-colors"
                  title="Edit item"
                >
                  <Edit2 size={12} strokeWidth={2.5} />
                </button>
                <button
                  onClick={() => onDeleteItem?.(item.id)}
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
        <div className="w-12 h-12 bg-white border border-slate-100 rounded-lg flex items-center justify-center mx-auto mb-4 shadow-sm">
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
    <div className="bg-white rounded-lg overflow-hidden border border-slate-100 shadow-sm">
      <div className="divide-y divide-slate-50">
        {items.map(item => renderTreeItem(item))}
      </div>
    </div>
  );
}
