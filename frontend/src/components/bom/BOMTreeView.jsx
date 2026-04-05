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
      <div key={item.id} className="border-l border-slate-200 ml-2">
        <div
          className="flex items-center gap-2 px-4 py-3 hover:bg-slate-50 rounded-lg transition-colors group"
          style={{ paddingLeft: `${level * 20 + 16}px` }}
        >
          {/* Expand/Collapse */}
          {hasChildren ? (
            <button
              onClick={() => toggleExpand(item.id)}
              className="p-0.5 hover:bg-slate-200 rounded transition-colors"
            >
              {isExpanded ? (
                <ChevronDown size={18} className="text-slate-600" />
              ) : (
                <ChevronRight size={18} className="text-slate-600" />
              )}
            </button>
          ) : (
            <div className="w-5" />
          )}

          {/* Icon */}
          {isAssembly ? (
            <Layers size={18} className="text-orange-600 flex-shrink-0" />
          ) : (
            <Package size={18} className="text-blue-600 flex-shrink-0" />
          )}

          {/* Item Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-medium text-slate-900 truncate">
                {isAssembly ? (
                  <>
                    {item.name}
                    {item.characteristic_code && (
                      <span className="ml-2 text-indigo-600 font-bold bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100 uppercase">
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
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 whitespace-nowrap">
                {isAssembly ? 'Assembly' : 'Component'}
              </span>
            </div>
            {isAssembly && item.description && (
              <p className="text-xs text-slate-600 truncate mt-0.5">{item.description}</p>
            )}
            {isComponent && item.material_name && (
              <p className="text-xs text-slate-600 truncate mt-0.5">{item.material_name}</p>
            )}
          </div>

          {/* Quantity */}
          <div className="flex items-center gap-4 text-right">
            {isComponent && item.characteristic_value && (
              <span className="text-indigo-600 font-bold bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100 text-xs">
                {item.characteristic_value}
              </span>
            )}
            <p className="text-sm font-semibold text-slate-900 whitespace-nowrap">
              Qty: <span className="font-bold text-indigo-600">{item.quantity}</span>
            </p>
          </div>

          {/* Actions */}
          {!readOnly && (
            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              {isAssembly && (
                <>
                  <button
                    onClick={() => onAddAssembly?.(item.id)}
                    className="p-1.5 text-orange-600 hover:bg-orange-50 rounded transition-colors"
                    title="Add sub-assembly"
                  >
                    <Layers size={16} />
                  </button>
                  <button
                    onClick={() => onAddComponent?.(item.id)}
                    className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                    title="Add component"
                  >
                    <Package size={16} />
                  </button>
                </>
              )}
              {isComponent && (
                <>
                  <button
                    onClick={() => onAddAssembly?.(item.id)}
                    className="p-1.5 text-orange-600 hover:bg-orange-50 rounded transition-colors"
                    title="Add sub-assembly"
                  >
                    <Layers size={16} />
                  </button>
                  <button
                    onClick={() => onAddComponent?.(item.id)}
                    className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                    title="Add sub-component"
                  >
                    <Package size={16} />
                  </button>
                </>
              )}
              <button
                onClick={() => onEditItem?.(item)}
                className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded transition-colors"
                title="Edit item"
              >
                <Edit2 size={16} />
              </button>
              <button
                onClick={() => onDeleteItem?.(item.id)}
                className="p-1.5 text-red-600 hover:bg-red-50 rounded transition-colors"
                title="Delete item"
              >
                <Trash2 size={16} />
              </button>
            </div>
          )}
        </div>

        {/* Children */}
        {hasChildren && isExpanded && (
          <div>
            {item.children.map(child => renderTreeItem(child, level + 1))}
          </div>
        )}
      </div>
    );
  };

  if (!items || items.length === 0) {
    return (
      <div className="p-8 text-center border-2 border-dashed border-slate-200 rounded-lg bg-slate-50">
        <Layers size={32} className="mx-auto text-slate-400 mb-3" />
        <p className="text-slate-600 font-medium mb-2">No items in this BOM yet</p>
        {!readOnly && (
          <p className="text-xs text-slate-500">Use the buttons below to add assemblies or components</p>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="divide-y divide-slate-100">
        {items.map(item => renderTreeItem(item))}
      </div>
    </div>
  );
}
