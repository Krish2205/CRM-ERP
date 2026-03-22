import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Layers, ArrowLeft, Calculator, ChevronDown, ChevronRight, Package, Factory, Edit3, Clock } from 'lucide-react';
import { useBOMTree } from '../../hooks/useBOM';
import CostSimulationDrawer from '../../components/bom/CostSimulationDrawer';
import BOMEditor from '../../components/bom/BOMEditor';
import BOMRevisionHistoryEnhanced from '../../components/bom/BOMRevisionHistoryEnhanced';
import CharacteristicsSelector from '../../components/bom/CharacteristicsSelector';
import CharacteristicsDisplay from '../../components/bom/CharacteristicsDisplay';
import BOMComponentTypeSelector from '../../components/bom/BOMComponentTypeSelector';
import StatusBadge from '../../components/shared/StatusBadge';
import { formatCurrency } from '../../utils/formatters';
import BOMTreeRenderer from '../../components/bom/BOMTreeRenderer';
import { bomService } from '../../services/bomService';
import api from '../../services/api';

export default function BOMDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { bomTree: initialBomTree, loading, error } = useBOMTree(id);
  const [bomTree, setBomTree] = useState(initialBomTree);
  const [activeTab, setActiveTab] = useState('editor');
  const [showSimulation, setShowSimulation] = useState(false);
  const [bomDetails, setBomDetails] = useState(null);
  const [characteristics, setCharacteristics] = useState({});
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState(null);
  const [variantRefreshKey, setVariantRefreshKey] = useState(0);

  // Update bomTree when initial tree loads
  useEffect(() => {
    setBomTree(initialBomTree);
  }, [initialBomTree]);

  // Function to refresh the BOM tree
  const refreshBOMTree = async () => {
    try {
      if (id) {
        const response = await api.get(`/bom/${id}/tree`);
        if (response.data) {
          setBomTree(response.data);
        }
      }
    } catch (err) {
      console.error('Error refreshing BOM tree:', err);
    }
  };

  // Load full BOM details
  useEffect(() => {
    const loadBomDetails = async () => {
      try {
        // Always fetch full BOM from API to get complete data with components and revisions
        if (id) {
          const response = await api.get(`/bom/${id}`);
          if (response.data) {
            setBomDetails(response.data);
          }
          
          // Load characteristics for this BOM
          try {
            const response = await bomService.getBOMCharacteristics(bomTree.id);
            // Extract just the selections from the response
            const selections = response?.selections || {};
            setCharacteristics(selections);
          } catch (err) {
            console.log('No characteristics found for this BOM');
            setCharacteristics({});
          }
        }
      } catch (err) {
        console.error('Error loading BOM details:', err);
      }
    };
    if (id) {
      loadBomDetails();
    }
  }, [id]);

  // Handle variant selection
  const handleVariantSelected = (variantId) => {
    setSelectedVariantId(variantId);
    // Store in sessionStorage so editor can filter components
    sessionStorage.setItem('selectedBOMVariantId', variantId);
    // Trigger refresh of BOM editor
    setRefreshKey(prev => prev + 1);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-500">Loading BOM...</p>
        </div>
      </div>
    );
  }

  if (error || !bomTree) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-slate-500 mb-4">{error || 'BOM not found'}</p>
          <button
            onClick={() => navigate('/bom')}
            className="px-4 py-2 bg-indigo-600 text-white rounded-xl font-semibold"
          >
            Back to BOM List
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <button
            onClick={() => navigate('/bom')}
            className="p-2 hover:bg-white rounded-lg transition-colors"
          >
            <ArrowLeft size={20} className="text-slate-600" />
          </button>
          
          <div className="flex-1 flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 flex items-center justify-center shadow-lg">
              <Layers size={24} className="text-white" />
            </div>
            <div>
              <h1 className="text-4xl font-bold text-slate-900">{bomTree.material_name}</h1>
              <p className="text-slate-500 text-sm">
                {bomTree.material_code} • Rev {bomDetails?.revision || 'A'}
              </p>
            </div>
          </div>

          <button
            onClick={() => setShowSimulation(true)}
            className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all flex items-center gap-2"
          >
            <Calculator size={16} /> Cost Simulation
          </button>
        </div>

        {/* Main Content - Two Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Left Sidebar - BOM Component Type Selector */}
          <div className="lg:col-span-1">
            <BOMComponentTypeSelector
              materialId={bomTree?.material_id}
              onVariantSelected={handleVariantSelected}
              selectedVariantId={selectedVariantId}
              refreshKey={variantRefreshKey}
            />
          </div>

          {/* Right Main Content - Tabs and Editor */}
          <div className="lg:col-span-3 space-y-6">
            {/* Tabs with Icons */}
            <div className="bg-white rounded-2xl border border-slate-200 p-2 flex gap-2 overflow-x-auto">
              {[
                { id: 'editor', label: 'Component Editor', icon: Edit3 },
                { id: 'tree', label: 'BOM Tree', icon: Package },
                { id: 'revisions', label: 'Revision History', icon: Clock },
                { id: 'costing', label: 'Costing Analysis', icon: Calculator },
              ].map(tab => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-4 py-2 rounded-xl font-semibold transition-all flex items-center gap-2 whitespace-nowrap ${
                      activeTab === tab.id
                        ? 'bg-indigo-600 text-white shadow-lg'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Icon size={16} />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Tab Content */}
            <div className="space-y-6">
          {activeTab === 'editor' && bomDetails && (
            <>
                {/* Variant Selection Note */}
                {selectedVariantId && (
                  <div className="bg-gradient-to-r from-emerald-50 to-green-50 border-2 border-emerald-200 rounded-xl p-4 flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center flex-shrink-0 font-bold text-sm">✓</div>
                    <div className="flex-1">
                      <p className="font-semibold text-emerald-900">Variant Selected</p>
                      <p className="text-sm text-emerald-700">You're editing the selected BOM variant. Changes will create a new revision automatically.</p>
                    </div>
                  </div>
                )}

                {/* Characteristics Selection Section */}
                <CharacteristicsSelector
                  bomId={bomDetails.id}
                  materialId={bomDetails.material_id}
                  currentSelections={characteristics}
                  onSelectionsChanged={(newChars) => {
                    setCharacteristics(newChars);
                    setRefreshKey(prev => prev + 1);
                  }}
                />

                {/* BOM Components Editor */}
                <BOMEditor
                  bomId={bomDetails.id}
                  bom={bomDetails}
                  variantId={selectedVariantId}
                  onComponentsChanged={async (updatedComponents) => {
                    // Refresh BOM details after component changes
                    try {
                      // Fetch latest BOM with components from API
                      const response = await api.get(`/bom/${id}`);
                      if (response.data) {
                        setBomDetails(response.data);
                      }
                      // Refresh the BOM tree to show new components
                      await refreshBOMTree();
                      // Trigger refresh of both revisions and variant list
                      setRefreshKey(prev => prev + 1);
                      setVariantRefreshKey(prev => prev + 1);
                    } catch (err) {
                      console.error('Error refreshing BOM after changes:', err);
                    }
                }}
              />
            </>
          )}

          {activeTab === 'tree' && (
            <>
              {/* Characteristics Display Section */}
              <CharacteristicsDisplay 
                characteristics={characteristics}
              />

              {/* BOM Tree */}
              <BOMTreeRenderer node={bomTree} />
              
              {/* Cost Summary */}
              <div className="bg-gradient-to-br from-indigo-50 to-blue-50 rounded-2xl p-6 border-2 border-indigo-200">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-2">
                      Total Cost Rollup
                    </h3>
                    <div className="text-4xl font-bold text-indigo-900">
                      {formatCurrency(bomTree.extended_cost || 0)}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-slate-600 mb-1">Level 0 Quantity</p>
                    <p className="text-2xl font-bold text-slate-900">
                      {bomTree.quantity} {bomTree.uom}
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === 'revisions' && bomDetails?.id && (
            <BOMRevisionHistoryEnhanced
              bomId={bomDetails.id}
              currentRevision={bomDetails.revision}
              refreshKey={refreshKey || variantRefreshKey}
            />
          )}

          {activeTab === 'costing' && bomTree && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h3 className="text-lg font-bold text-slate-900 mb-4">Cost Analysis</h3>
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <p className="text-sm text-slate-500 mb-2">Unit Cost</p>
                  <p className="text-2xl font-bold text-indigo-600">{formatCurrency(bomTree.unit_cost || 0)}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-500 mb-2">Extended Cost</p>
                  <p className="text-2xl font-bold text-indigo-600">{formatCurrency(bomTree.extended_cost || 0)}</p>
                </div>
              </div>
            </div>
          )}
            </div>
          </div>
        </div>
      </div>

      {/* Cost Simulation Drawer */}
      <CostSimulationDrawer
        isOpen={showSimulation}
        onClose={() => setShowSimulation(false)}
        bomData={{ bomId: bomDetails?.id, ...bomTree }}
      />
    </div>
  );
}

// Interactive Multi-Level BOM Tree with Expandable Rows
function InteractiveBOMTree({ node }) {
  return (
    <div className="space-y-4">
      <BOMNode node={node} level={0} />
    </div>
  );
}

function BOMNode({ node, level }) {
  const [expanded, setExpanded] = useState(level < 2); // Auto-expand first 2 levels
  const hasChildren = node.components && node.components.length > 0;

  const levelColors = {
    0: { bg: 'bg-gradient-to-r from-slate-800 to-slate-700', text: 'text-white', border: 'border-slate-700' },
    1: { bg: 'bg-gradient-to-r from-indigo-600 to-blue-600', text: 'text-white', border: 'border-indigo-600' },
    2: { bg: 'bg-gradient-to-r from-violet-600 to-purple-600', text: 'text-white', border: 'border-violet-600' },
    3: { bg: 'bg-gradient-to-r from-amber-600 to-orange-600', text: 'text-white', border: 'border-amber-600' },
  };

  const colors = levelColors[Math.min(level, 3)];
  const indent = level * 40;

  return (
    <div className="space-y-2" style={{ marginLeft: `${indent}px` }}>
      {/* Node Header - Clickable */}
      <div
        className={`${colors.bg} rounded-xl shadow-lg overflow-hidden cursor-pointer transition-all hover:shadow-xl`}
        onClick={() => hasChildren && setExpanded(!expanded)}
      >
        <div className="px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3 flex-1">
            {/* Expand/Collapse Icon */}
            <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center">
              {hasChildren ? (
                expanded ? <ChevronDown size={18} className={colors.text} /> : <ChevronRight size={18} className={colors.text} />
              ) : (
                level === 0 ? <Package size={18} className={colors.text} /> : <Factory size={18} className={colors.text} />
              )}
            </div>

            {/* Material Info */}
            <div className="flex-1">
              <div className="flex items-center gap-3">
                <h3 className={`text-lg font-bold ${colors.text}`}>
                  LEVEL {level} — {node.name?.toUpperCase()}
                </h3>
                <StatusBadge status={node.materialType} />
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
                return (
                  <tr key={comp.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-900">{comp.name}</div>
                      <div className="text-xs text-slate-500">{comp.code}</div>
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
          <div className="p-4 space-y-4">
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

function ComponentsTable({ components }) {
  if (!components || components.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
        <p className="text-slate-500">No components configured</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
      <table className="w-full">
        <thead className="bg-slate-50 border-b border-slate-200">
          <tr className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
            <th className="px-6 py-4">Code</th>
            <th className="px-6 py-4">Component Name</th>
            <th className="px-6 py-4">Type</th>
            <th className="px-6 py-4">Quantity</th>
            <th className="px-6 py-4">UOM</th>
            <th className="px-6 py-4">Scrap %</th>
            <th className="px-6 py-4">Unit Cost</th>
            <th className="px-6 py-4">Extended Cost</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {components.map((comp, idx) => (
            <tr key={idx} className="hover:bg-slate-50">
              <td className="px-6 py-4 font-mono font-semibold text-indigo-600">
                {comp.code}
              </td>
              <td className="px-6 py-4 font-semibold text-slate-900">
                {comp.name}
              </td>
              <td className="px-6 py-4">
                <StatusBadge status={comp.materialType} />
              </td>
              <td className="px-6 py-4 font-mono font-bold text-indigo-600">
                {comp.quantity}
              </td>
              <td className="px-6 py-4 text-slate-600">{comp.uom}</td>
              <td className="px-6 py-4 font-semibold text-amber-600">
                {comp.scrapPercent}%
              </td>
              <td className="px-6 py-4 font-mono text-sm text-slate-700">
                {formatCurrency(comp.standardCost)}
              </td>
              <td className="px-6 py-4 font-mono font-bold text-emerald-600">
                {formatCurrency(comp.standardCost * comp.quantity)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Enhanced Costing Section (Preview - Full version in Part 3)
function EnhancedCostingSection({ bomTree }) {
  const calculateCosts = (node) => {
    let materialCost = 0;
    
    if (!node.components || node.components.length === 0) {
      return { materialCost: node.standardCost || 0 };
    }

    node.components.forEach(comp => {
      const compCosts = calculateCosts(comp);
      materialCost += compCosts.materialCost * comp.quantity;
    });

    return { materialCost };
  };

  const costs = calculateCosts(bomTree);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h3 className="text-lg font-bold text-slate-900 mb-4">Cost Breakdown</h3>
          <div className="space-y-4">
            <div className="flex justify-between items-center pb-4 border-b border-slate-200">
              <span className="text-slate-600">Material Cost</span>
              <span className="text-xl font-bold text-slate-900">
                {formatCurrency(costs.materialCost)}
              </span>
            </div>
            <div className="flex justify-between items-center pb-4 border-b border-slate-200">
              <span className="text-slate-600">Process Cost</span>
              <span className="text-xl font-bold text-slate-900">
                {formatCurrency(0)}
              </span>
            </div>
            <div className="flex justify-between items-center pt-4 border-t-2 border-slate-300">
              <span className="text-lg font-bold text-slate-900">Total Cost</span>
              <span className="text-2xl font-bold text-indigo-600">
                {formatCurrency(costs.materialCost)}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-emerald-50 to-teal-50 rounded-2xl border-2 border-emerald-200 p-6">
          <h3 className="text-lg font-bold text-slate-900 mb-4">Cost Metrics</h3>
          <div className="space-y-4">
            <div>
              <p className="text-sm text-slate-600 mb-1">Cost per {bomTree.baseUOM}</p>
              <p className="text-3xl font-bold text-emerald-700">
                {formatCurrency(costs.materialCost / (bomTree.outputQty || 1))}
              </p>
            </div>
            <div>
              <p className="text-sm text-slate-600 mb-1">Output Quantity</p>
              <p className="text-2xl font-bold text-slate-900">
                {bomTree.outputQty} {bomTree.baseUOM}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}