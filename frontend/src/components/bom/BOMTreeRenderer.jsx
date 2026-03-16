import { useState } from 'react';
import { ChevronDown, ChevronRight, Package, Factory, Box, Settings } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';

export default function BOMTreeRenderer({ node }) {
  const [expandedLevels, setExpandedLevels] = useState(new Set([0]));

  const toggleExpanded = (levelPath) => {
    const newExpanded = new Set(expandedLevels);
    if (newExpanded.has(levelPath)) {
      newExpanded.delete(levelPath);
    } else {
      newExpanded.add(levelPath);
    }
    setExpandedLevels(newExpanded);
  };

  if (!node) {
    return (
      <div className="text-center py-8">
        <p className="text-slate-500">No BOM data available</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <BOMNode 
        node={node} 
        level={0} 
        levelPath={0}
        expandedLevels={expandedLevels}
        toggleExpanded={toggleExpanded}
      />
    </div>
  );
}

function BOMNode({ node, level, levelPath, expandedLevels, toggleExpanded }) {
  const children = node.children || [];
  const hasChildren = children.length > 0;
  const isExpanded = expandedLevels.has(levelPath);

  const levelColors = {
    0: { 
      bg: 'bg-gradient-to-r from-slate-800 to-slate-700', 
      text: 'text-white',
      icon: Package
    },
    1: { 
      bg: 'bg-gradient-to-r from-indigo-600 to-blue-600', 
      text: 'text-white',
      icon: Factory
    },
    2: { 
      bg: 'bg-gradient-to-r from-violet-600 to-purple-600', 
      text: 'text-white',
      icon: Box
    },
  };

  const colors = levelColors[Math.min(level, 2)] || levelColors[2];
  const Icon = colors.icon;

  // Determine material type display
  const getMaterialTypeColor = (type) => {
    switch(type) {
      case 'RM': return 'bg-red-100 text-red-700';
      case 'SF': return 'bg-amber-100 text-amber-700';
      case 'FG': return 'bg-green-100 text-green-700';
      default: return 'bg-slate-100 text-slate-700';
    }
  };

  return (
    <div className="space-y-3">
      
      {/* Node Header */}
      <div
        className={`${colors.bg} rounded-xl shadow-lg overflow-hidden transition-all hover:shadow-xl ${hasChildren ? 'cursor-pointer' : ''}`}
        onClick={() => hasChildren && toggleExpanded(levelPath)}
      >
        <div className="px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4 flex-1 min-w-0">
            
            {/* Expand/Collapse Icon */}
            <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center flex-shrink-0">
              {hasChildren ? (
                isExpanded ? <ChevronDown size={18} className={colors.text} /> : <ChevronRight size={18} className={colors.text} />
              ) : (
                <Icon size={18} className={colors.text} />
              )}
            </div>

            {/* Material Info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 flex-wrap">
                <h3 className={`text-lg font-bold ${colors.text}`}>
                  {node.material_name || `Level ${level}`}
                </h3>
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${getMaterialTypeColor(node.material_type)}`}>
                  {node.material_type}
                </span>
                {hasChildren && (
                  <span className={`text-xs px-2 py-1 rounded-full bg-white/20 ${colors.text}`}>
                    {children.length} component{children.length !== 1 ? 's' : ''}
                  </span>
                )}
              </div>
              <p className={`text-sm opacity-75 ${colors.text} mt-1 break-all`}>
                {node.material_code} ({node.uom})
              </p>
            </div>

            {/* Cost and Quantity */}
            <div className="text-right flex-shrink-0 hidden sm:block">
              <div className="text-xs opacity-75 mb-1">Unit / Extended</div>
              <div className="text-lg font-bold">
                {formatCurrency(node.unit_cost || 0)} / {formatCurrency(node.extended_cost || 0)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Expanded Content - Components List */}
      {isExpanded && hasChildren && (
        <div className="ml-8 space-y-3 pl-0">
          {children.map((child, idx) => (
            <BOMNode
              key={child.id || idx}
              node={child}
              level={level + 1}
              levelPath={`${levelPath}-${idx}`}
              expandedLevels={expandedLevels}
              toggleExpanded={toggleExpanded}
            />
          ))}
          
          {/* Components Summary */}
          <div className="bg-white rounded-lg border border-slate-200 p-4 mt-4">
            <h4 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
              <Settings size={14} />
              Component Details
            </h4>
            <div className="space-y-2 text-sm">
              {children.map((child, idx) => (
                <div key={idx} className="flex justify-between items-start border-t border-slate-100 pt-2 first:border-t-0 first:pt-0">
                  <div className="flex-1">
                    <div className="font-medium text-slate-900">{child.material_name}</div>
                    <div className="text-xs text-slate-500">{child.material_code}</div>
                  </div>
                  <div className="text-right text-xs text-slate-600">
                    <div className="font-mono font-semibold">{child.quantity} {child.uom}</div>
                    {child.scrap_percent > 0 && (
                      <div className="text-amber-600">Scrap: {child.scrap_percent}%</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* No components message */}
      {!hasChildren && level === 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
          <p className="text-sm text-blue-700">
            No components added yet. Use the Component Editor to add materials to this BOM.
          </p>
        </div>
      )}
    </div>
  );
}