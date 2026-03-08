import { useState } from 'react';
import { ChevronDown, ChevronRight, Package, Factory, Box } from 'lucide-react';
import StatusBadge from '../shared/StatusBadge';
import { formatCurrency } from '../../utils/formatters';

export default function BOMTreeRenderer({ node }) {
  return (
    <div className="space-y-4">
      <BOMNode node={node} level={0} />
    </div>
  );
}

function BOMNode({ node, level }) {
  const [expanded, setExpanded] = useState(level < 2);
  const hasChildren = node.components && node.components.length > 0;

  const levelColors = {
    0: { 
      bg: 'bg-gradient-to-r from-slate-800 to-slate-700', 
      text: 'text-white', 
      border: 'border-slate-700' 
    },
    1: { 
      bg: 'bg-gradient-to-r from-indigo-600 to-blue-600', 
      text: 'text-white', 
      border: 'border-indigo-600' 
    },
    2: { 
      bg: 'bg-gradient-to-r from-violet-600 to-purple-600', 
      text: 'text-white', 
      border: 'border-violet-600' 
    },
  };

  const colors = levelColors[Math.min(level, 2)];
  const indent = level * 40;

  return (
    <div className="space-y-3" style={{ marginLeft: `${indent}px` }}>
      
      {/* Node Header - Always Clickable */}
      <div
        className={`${colors.bg} rounded-xl shadow-lg overflow-hidden ${hasChildren ? 'cursor-pointer' : ''} transition-all hover:shadow-xl`}
        onClick={() => hasChildren && setExpanded(!expanded)}
      >
        <div className="px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3 flex-1">
            
            {/* Expand/Collapse Icon */}
            <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center">
              {hasChildren ? (
                expanded ? <ChevronDown size={18} className={colors.text} /> : <ChevronRight size={18} className={colors.text} />
              ) : (
                level === 0 ? <Package size={18} className={colors.text} /> : 
                level === 1 ? <Factory size={18} className={colors.text} /> : 
                <Box size={18} className={colors.text} />
              )}
            </div>

            {/* Material Info */}
            <div className="flex-1">
              <div className="flex items-center gap-3">
                <h3 className={`text-lg font-bold ${colors.text}`}>
                  LEVEL {level} — {node.name?.toUpperCase()}
                </h3>
                <StatusBadge status={node.materialType} />
                {hasChildren && (
                  <span className={`text-xs px-2 py-1 rounded-full bg-white/20 ${colors.text}`}>
                    {node.components.length} component{node.components.length !== 1 ? 's' : ''}
                  </span>
                )}
              </div>
              <p className={`text-sm opacity-75 ${colors.text} mt-0.5`}>
                {node.code} • {node.baseUOM}
              </p>
            </div>

            {/* Cost Badge */}
            <div className="text-right">
              <div className="text-xs opacity-75 mb-1">Unit Cost</div>
              <div className="text-xl font-bold">{formatCurrency(node.standardCost || 0)}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Expanded Content - Components Table */}
      {expanded && hasChildren && (
        <div className="bg-white rounded-xl border-2 border-slate-200 overflow-hidden ml-12 shadow-sm">
          <div className="bg-slate-50 px-6 py-3 border-b border-slate-200">
            <h4 className="text-sm font-bold text-slate-700 uppercase tracking-wider">
              Components Required
            </h4>
          </div>
          
          <table className="w-full">
            <thead className="bg-slate-100 border-b border-slate-200">
              <tr className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <th className="px-6 py-3">Material</th>
                <th className="px-6 py-3">Type</th>
                <th className="px-6 py-3 text-right">Quantity</th>
                <th className="px-6 py-3">UOM</th>
                <th className="px-6 py-3 text-right">Scrap %</th>
                <th className="px-6 py-3 text-right">Unit Cost</th>
                <th className="px-6 py-3 text-right">Extended Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {node.components.map((comp) => {
                const extCost = (comp.standardCost || 0) * comp.quantity;
                const compHasChildren = comp.components && comp.components.length > 0;
                
                return (
                  <tr 
                    key={comp.id} 
                    className={`hover:bg-slate-50 transition-colors ${compHasChildren ? 'cursor-pointer' : ''}`}
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        {compHasChildren && (
                          <ChevronRight size={14} className="text-indigo-500" />
                        )}
                        <div>
                          <div className="font-semibold text-slate-900">{comp.name}</div>
                          <div className="text-xs text-slate-500">{comp.code}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={comp.materialType} />
                    </td>
                    <td className="px-6 py-4 text-right font-mono font-bold text-indigo-600">
                      {comp.quantity}
                    </td>
                    <td className="px-6 py-4 text-slate-600">{comp.uom}</td>
                    <td className="px-6 py-4 text-right">
                      {comp.scrapPercent > 0 ? (
                        <span className="font-semibold text-amber-600">{comp.scrapPercent}%</span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right font-mono text-sm text-slate-700">
                      {formatCurrency(comp.standardCost)}
                    </td>
                    <td className="px-6 py-4 text-right font-mono font-bold text-emerald-600">
                      {formatCurrency(extCost)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Recursively render child components */}
          <div className="p-4 space-y-4 bg-slate-50">
            {node.components.map((child) =>
              child.components && child.components.length > 0 ? (
                <BOMNode key={child.id} node={child} level={level + 1} />
              ) : null
            )}
          </div>
        </div>
      )}
    </div>
  );
}