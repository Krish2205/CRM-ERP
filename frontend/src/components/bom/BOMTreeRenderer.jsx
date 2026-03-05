import { useState } from 'react';
import { ChevronDown, ChevronRight, Package, Factory } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';

export default function BOMTreeRenderer({ node, depth = 0 }) {
  const [expanded, setExpanded] = useState(depth < 2);
  const hasChildren = node.components && node.components.length > 0;

  const levelColors = {
    0: { bg: 'from-slate-800 to-slate-700', text: 'text-white', icon: 'text-slate-300' },
    1: { bg: 'from-indigo-600 to-blue-600', text: 'text-white', icon: 'text-indigo-200' },
    2: { bg: 'from-violet-600 to-purple-600', text: 'text-white', icon: 'text-violet-200' },
    3: { bg: 'from-amber-600 to-orange-600', text: 'text-white', icon: 'text-amber-200' },
  };

  const colors = levelColors[Math.min(depth, 3)];

  return (
    <div className={`${depth > 0 ? 'ml-8 mt-4' : ''}`}>
      
      {/* Node Header */}
      <div className={`bg-gradient-to-r ${colors.bg} rounded-t-2xl px-6 py-4 flex items-center justify-between shadow-lg ${!hasChildren || !expanded ? 'rounded-b-2xl' : ''}`}>
        <div className="flex items-center gap-3">
          <div className={`w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center ${colors.icon}`}>
            {depth === 0 ? <Package size={18} /> : <Factory size={18} />}
          </div>
          <div>
            <h3 className={`text-lg font-bold ${colors.text}`}>
              LEVEL {depth} — {node.name?.toUpperCase()}
            </h3>
            <p className={`text-sm ${colors.icon} mt-0.5`}>
              {node.code} • {node.materialType}
            </p>
          </div>
        </div>

        {hasChildren && (
          <button
            onClick={() => setExpanded(!expanded)}
            className={`p-2 rounded-lg hover:bg-white/10 transition-colors ${colors.text}`}
          >
            {expanded ? <ChevronDown size={20} /> : <ChevronRight size={20} />}
          </button>
        )}
      </div>

      {/* Node Content */}
      {expanded && (
        <div className="bg-white rounded-b-2xl shadow-sm border-x border-b border-slate-200 overflow-hidden">
          
          {/* Image */}
          {node.imageUrl && (
            <div className="p-6 border-b border-slate-100">
              <img
                src={node.imageUrl}
                alt={node.name}
                className="w-full max-w-md h-48 object-cover rounded-xl border border-slate-200"
              />
            </div>
          )}

          {/* Components Table */}
          {hasChildren && (
            <div className="p-6">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider border-b-2 border-slate-200">
                    <th className="pb-3">Component</th>
                    <th className="pb-3">Quantity</th>
                    <th className="pb-3">UOM</th>
                    <th className="pb-3">Scrap %</th>
                    <th className="pb-3">Unit Cost</th>
                    <th className="pb-3">Extended Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {node.components.map((comp) => {
                    const extCost = (comp.standardCost || 0) * comp.quantity;
                    return (
                      <tr key={comp.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3.5 font-semibold text-slate-900">{comp.name}</td>
                        <td className="py-3.5 font-mono font-bold text-indigo-600">{comp.quantity}</td>
                        <td className="py-3.5 text-slate-600">{comp.uom}</td>
                        <td className="py-3.5">
                          {comp.scrapPercent > 0
                            ? <span className="font-semibold text-amber-600">{comp.scrapPercent}%</span>
                            : <span className="text-slate-400">—</span>}
                        </td>
                        <td className="py-3.5 font-mono text-sm text-slate-700">
                          {formatCurrency(comp.standardCost)}
                        </td>
                        <td className="py-3.5 font-mono font-bold text-emerald-600">
                          {formatCurrency(extCost)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {/* Output Metrics */}
              {(node.outputUOM || node.outputQty) && (
                <div className="mt-4 flex items-center gap-6 text-sm">
                  {node.outputUOM && (
                    <div className="flex items-center gap-2">
                      <div className="w-1 h-5 bg-gradient-to-b from-pink-500 to-rose-500 rounded-full" />
                      <span className="text-slate-600">Output UOM:</span>
                      <span className="font-bold text-pink-600">{node.outputUOM}</span>
                    </div>
                  )}
                  {node.outputQty && (
                    <div className="flex items-center gap-2">
                      <div className="w-1 h-5 bg-gradient-to-b from-blue-500 to-indigo-500 rounded-full" />
                      <span className="text-slate-600">Output Qty:</span>
                      <span className="font-bold text-blue-600">{node.outputQty}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Process Scrap Notes */}
              {node.processScrapNotes && (
                <div className="mt-3 bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-1 h-4 bg-amber-500 rounded-full" />
                    <span className="font-bold text-amber-900">Process Scrap:</span>
                  </div>
                  <p className="text-amber-800 ml-3">{node.processScrapNotes}</p>
                </div>
              )}
            </div>
          )}

          {/* Recursively render children */}
          {hasChildren && node.components.map((child) =>
            child.components && child.components.length > 0 ? (
              <BOMTreeRenderer key={child.id} node={child} depth={depth + 1} />
            ) : null
          )}

        </div>
      )}
    </div>
  );
}