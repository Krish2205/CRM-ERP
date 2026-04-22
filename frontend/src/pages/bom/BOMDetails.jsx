import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Layers, ArrowLeft, Calculator, ChevronDown, ChevronRight, Package, Factory, Edit3, Clock, Plus } from 'lucide-react';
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
  
  // VARIANT-ISOLATED STATE: Map of variant-specific data
  const [variantDataMap, setVariantDataMap] = useState({});
  // Structure: { [variantId]: { bomTree, components, characteristics } }
  
  const [bomHeader, setBomHeader] = useState(null);  // Shared FG info only
  const [selectedVariantId, setSelectedVariantId] = useState(null);
  const [activeTab, setActiveTab] = useState('editor');
  const [showSimulation, setShowSimulation] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [loadingVariant, setLoadingVariant] = useState(false);

  // Helper: Get current variant's data
  const getCurrentVariantData = () => {
    if (!selectedVariantId) return null;
    return variantDataMap[selectedVariantId] || {
      bomTree: null,
      components: [],
      characteristics: {}
    };
  };

  const currentVariantData = getCurrentVariantData();

  // Update bomHeader when initial tree loads
  useEffect(() => {
    if (initialBomTree) {
      setBomHeader({
        id,
        material_name: initialBomTree.material_name,
        material_code: initialBomTree.material_code,
        material_id: initialBomTree.material_id,
        quantity: initialBomTree.quantity,
        uom: initialBomTree.uom
      });
    }
  }, [initialBomTree, id]);

  // Load full BOM header details
  useEffect(() => {
    const loadBomHeader = async () => {
      try {
        if (id) {
          const response = await api.get(`/bom/${id}`);
          if (response.data) {
            setBomHeader(response.data);
          }
        }
      } catch (err) {
        console.error('Error loading BOM header:', err);
      }
    };
    if (id) {
      loadBomHeader();
    }
  }, [id]);

  // Handle variant selection - load variant-specific data
  const handleVariantSelected = async (variantId) => {
    console.log(`[BOMDetails] Variant ${variantId} selected`);
    
    try {
      // Check if already loaded in cache
      if (variantDataMap[variantId]) {
        console.log(`[BOMDetails] Variant ${variantId} already cached, using cache`);
        setSelectedVariantId(variantId);
        document.getElementById('level-3-section')?.scrollIntoView({ behavior: 'smooth' });
        return;
      }

      // Load variant-specific data in parallel with better error handling
      setLoadingVariant(true);
      console.log(`[BOMDetails] Fetching data for Variant ${variantId}...`);

      try {
        const [bomTree, components, characteristics] = await Promise.all([
          bomService.getBOMVariantTree(id, variantId),
          bomService.getBOMVariantComponents(id, variantId),
          bomService.getBOMVariantCharacteristics(id, variantId)
        ]);

        console.log(`[BOMDetails] Variant ${variantId} data received:`, {
          bomTree: !!bomTree,
          componentsCount: Array.isArray(components) ? components.length : 0,
          characteristics: typeof characteristics
        });

        // Store variant-specific data
        setVariantDataMap(prev => ({
          ...prev,
          [variantId]: {
            bomTree,
            components: Array.isArray(components) ? components : [],
            characteristics: characteristics?.selections || {}
          }
        }));

        setSelectedVariantId(variantId);
        document.getElementById('level-3-section')?.scrollIntoView({ behavior: 'smooth' });

        console.log(`[BOMDetails] Variant ${variantId} loaded successfully`);

      } catch (parallelErr) {
        console.error(`[BOMDetails] Error in parallel fetch for variant ${variantId}:`, parallelErr);
        throw new Error(`Failed to load variant data: ${parallelErr.message}`);
      }

    } catch (err) {
      console.error(`[BOMDetails] Error loading variant ${variantId}:`, err);
      setLoadingVariant(false);
      alert(`Failed to load BOM Type ${variantId}. ${err.message || 'Please try again.'}`);
    } finally {
      setLoadingVariant(false);
    }
  };

  // Filter BOM tree to show only components for selected variant
  const getFilteredBOMTree = () => {
    if (!currentVariantData?.bomTree) {
      return null;
    }
    // Data is already filtered by backend, no frontend filtering needed
    return currentVariantData.bomTree;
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

  if (error || !bomHeader) {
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
    <div className="min-h-screen bg-[#fcfcfc] text-slate-900 font-sans antialiased p-6">
      <div className="max-w-[1680px] mx-auto">
        
        {/* Header with Back Button */}
        <div className="flex items-center justify-between mb-8 border-b border-slate-100 pb-6">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/bom')}
              className="w-10 h-10 flex items-center justify-center bg-white border border-slate-200 rounded-xl hover:bg-slate-900 hover:text-white transition-all shadow-sm group"
            >
              <ArrowLeft size={18} className="transition-transform group-hover:-translate-x-1" />
            </button>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900">BOM Specification</h1>
              <p className="text-[11px] text-slate-500 font-medium">BOM ID: {id} • Full Level Configuration</p>
            </div>
          </div>
          <button
            onClick={() => setShowSimulation(true)}
            className="h-10 px-5 bg-indigo-600 text-white rounded-xl text-[11px] font-bold uppercase tracking-wider hover:bg-indigo-700 active:scale-95 transition-all flex items-center gap-2 shadow-lg shadow-indigo-100"
          >
            <Calculator size={16} strokeWidth={2.5} />
            Simulation
          </button>
        </div>

        {/* ============================================ */}
        {/* LEVEL 1: FINISHED GOOD - Full Width */}
        {/* ============================================ */}
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-[0_4px_20px_rgba(0,0,0,0.02)] mb-8">
          <div className="flex items-center gap-6">
            <div className="w-16 h-16 rounded-2xl bg-slate-900 flex items-center justify-center shadow-lg shadow-slate-200 flex-shrink-0">
              <Factory size={32} className="text-white" />
            </div>
            <div className="flex-1">
              <p className="text-[10px] font-black text-indigo-600 uppercase tracking-[0.2em]">Level 1: Output Matrix (FG)</p>
              <h1 className="text-2xl font-black text-slate-900 mt-2 tracking-tight">{bomHeader?.material_name}</h1>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-[11px] font-black text-indigo-600/70 font-mono tracking-tight bg-indigo-50 px-2 py-0.5 rounded-md">{bomHeader?.material_code}</span>
                <div className="h-1 w-1 bg-slate-300 rounded-full" />
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{bomHeader?.uom} Basis</span>
              </div>
            </div>
            <div className="text-right bg-slate-50 px-8 py-4 rounded-2xl border border-slate-100">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">Lot Size</p>
              <p className="text-3xl font-black text-indigo-600 tabular-nums">{bomHeader?.quantity} <span className="text-sm font-black text-slate-300 ml-1">{bomHeader?.uom}</span></p>
            </div>
          </div>
        </div>

        {/* ============================================ */}
        {/* LEVEL 2 & 3: SIDE BY SIDE LAYOUT */}
        {/* ============================================ */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* LEVEL 2: BOM TYPES - LEFT SIDEBAR */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm h-fit">
              <div className="flex items-center justify-between mb-6">
                <p className="text-[10px] font-black text-amber-600 uppercase tracking-[0.2em]">Level 2: Variants</p>
                <button className="w-8 h-8 flex items-center justify-center bg-amber-50 text-amber-600 hover:bg-amber-600 hover:text-white rounded-lg transition-all shadow-sm">
                  <Plus size={14} strokeWidth={3} />
                </button>
              </div>
              
              <div className="space-y-2">
                <BOMComponentTypeSelector
                  materialId={bomHeader?.material_id}
                  onVariantSelected={handleVariantSelected}
                  selectedVariantId={selectedVariantId}
                  refreshKey={selectedVariantId}
                  isSidebar={true}
                />
              </div>
            </div>
          </div>

          {/* LEVEL 3: COMPONENTS EDITOR - MAIN CONTENT AREA */}
          <div className="lg:col-span-3">
            {loadingVariant ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-24 text-center">
                <div className="w-8 h-8 border-[3px] border-slate-100 border-t-indigo-500 rounded-full animate-spin mx-auto mb-4" />
                <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.4em]">Fetching Variant Specs...</p>
              </div>
            ) : selectedVariantId && currentVariantData ? (
          <div id="level-3-section" className="bg-white rounded-2xl border border-slate-200 p-8 shadow-[0_4px_20px_rgba(0,0,0,0.02)] space-y-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-6">
              <div>
                <p className="text-[10px] font-black text-emerald-600 uppercase tracking-[0.2em]">Level 3: Component Engineering</p>
                <div className="flex items-center gap-3 mt-2">
                   <h2 className="text-lg font-black text-slate-900 uppercase">Variant-Iso Matrix</h2>
                   <span className="px-2 py-0.5 bg-slate-900 text-white rounded text-[9px] font-black uppercase tracking-widest">{selectedVariantId}</span>
                </div>
              </div>
              <button
                onClick={() => setSelectedVariantId(null)}
                className="text-[10px] font-black text-slate-400 hover:text-slate-900 uppercase tracking-[0.2em] transition-colors"
              >
                Reset Context
              </button>
            </div>

            {/* Selected Variant Info Badge */}
            <div className="bg-indigo-50/50 border border-indigo-100 rounded-2xl p-6 flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-white border border-indigo-100 text-indigo-600 flex items-center justify-center flex-shrink-0 shadow-sm">
                <Package size={20} strokeWidth={2.5} />
              </div>
              <div className="flex-1">
                <p className="text-xs font-black text-indigo-900 uppercase tracking-tight">Isolated Configuration Active</p>
                <p className="text-[11px] text-indigo-700/70 font-medium leading-relaxed mt-1">
                  You are editing technical specifications for <strong className="text-indigo-900">Type {selectedVariantId}</strong>. All changes are strictly localized to this registry assembly.
                </p>
              </div>
            </div>
            
            {/* Tabs with Icons */}
            <div className="flex gap-2 border-b border-slate-100 pb-4">
              {[
                { id: 'editor', label: 'Matrix Editor', icon: Edit3 },
                { id: 'tree', label: 'Visual Tree', icon: Package },
                { id: 'revisions', label: 'History', icon: Clock },
                { id: 'costing', label: 'Valuation', icon: Calculator },
              ].map(tab => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`h-10 px-6 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] transition-all flex items-center gap-2 border ${
                      activeTab === tab.id
                        ? 'bg-slate-900 text-white border-slate-900 shadow-lg shadow-slate-200'
                        : 'bg-white text-slate-400 border-slate-200 hover:border-slate-400 hover:text-slate-600 shadow-sm'
                    }`}
                  >
                    <Icon size={14} strokeWidth={2.5} />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Tab Content */}
            <div className="space-y-10">
              {activeTab === 'editor' && bomHeader && (
                <>
                  <CharacteristicsSelector
                    bomId={bomHeader.id}
                    materialId={bomHeader.material_id}
                    currentSelections={currentVariantData.characteristics}
                    variantId={selectedVariantId}
                    onSelectionsChanged={(newChars) => {
                      setVariantDataMap(prev => ({
                        ...prev,
                        [selectedVariantId]: {
                          ...prev[selectedVariantId],
                          characteristics: newChars
                        }
                      }));
                    }}
                  />

                  <BOMEditor
                    bomId={bomHeader.id}
                    bom={{
                      ...bomHeader,
                      components: currentVariantData.components
                    }}
                    variantId={selectedVariantId}
                    onComponentsChanged={async (updatedComponents) => {
                      try {
                        const [updated, tree] = await Promise.all([
                          bomService.getBOMVariantComponents(id, selectedVariantId),
                          bomService.getBOMVariantTree(id, selectedVariantId)
                        ]);
                        
                        setVariantDataMap(prev => ({
                          ...prev,
                          [selectedVariantId]: {
                            ...prev[selectedVariantId],
                            components: updated,
                            bomTree: tree
                          }
                        }));
                      } catch (err) {
                        console.error('Error refreshing variant data:', err);
                      }
                    }}
                  />
                </>
              )}

              {activeTab === 'tree' && (
                <>
                  <CharacteristicsDisplay 
                    characteristics={currentVariantData.characteristics}
                  />

                  {getFilteredBOMTree() ? (
                    <div className="space-y-6">
                      <div className="bg-slate-50 border border-slate-100 p-6 rounded-2xl">
                         <div className="flex items-center gap-3">
                            <div className="w-2 h-2 bg-indigo-500 rounded-full animate-pulse" />
                            <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest leading-relaxed">
                              Assembly {selectedVariantId} View: Displaying resolved hierarchy for selected classification.
                            </p>
                         </div>
                      </div>
                      <BOMTreeRenderer node={getFilteredBOMTree()} />
                    </div>
                  ) : (
                    <div className="p-24 text-center border-2 border-dashed border-slate-100 rounded-3xl">
                      <Package size={48} className="text-slate-200 mx-auto mb-4" />
                      <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em]">No Resolved Tree Data</p>
                    </div>
                  )}
                  
                  {getFilteredBOMTree() && (
                    <div className="bg-slate-900 rounded-2xl p-8 shadow-xl shadow-slate-200 relative overflow-hidden">
                      <div className="flex items-center justify-between relative z-10">
                        <div>
                          <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.4em] mb-4">
                            Aggregated Context Cost
                          </h3>
                          <div className="text-4xl font-black text-white tabular-nums">
                            {formatCurrency(getFilteredBOMTree()?.extended_cost || 0)}
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Registry Batch</p>
                          <p className="text-2xl font-black text-white uppercase tracking-tight">
                            {getFilteredBOMTree()?.quantity || 0} <span className="text-slate-500 text-sm">{getFilteredBOMTree()?.uom}</span>
                          </p>
                        </div>
                      </div>
                      <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl" />
                    </div>
                  )}
                </>
              )}

              {activeTab === 'revisions' && bomHeader?.id && (
                <BOMRevisionHistoryEnhanced
                  bomId={bomHeader.id}
                  currentRevision={bomHeader.revision}
                  refreshKey={selectedVariantId}
                />
              )}

              {activeTab === 'costing' && currentVariantData.bomTree && (
                <div className="bg-white rounded-2xl border border-slate-100 p-8">
                  <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] mb-8">Assembly Valuation Metrics</h3>
                  <div className="grid grid-cols-2 gap-12">
                    <div className="space-y-2">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Base Unit Valuation</p>
                      <p className="text-3xl font-black text-slate-900 tabular-nums border-l-4 border-indigo-500 pl-4">{formatCurrency(currentVariantData.bomTree?.unit_cost || 0)}</p>
                    </div>
                    <div className="space-y-2">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Full Batch Valuation</p>
                      <p className="text-3xl font-black text-slate-900 tabular-nums border-l-4 border-emerald-500 pl-4">{formatCurrency(currentVariantData.bomTree?.extended_cost || 0)}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
            ) : (
              <div className="bg-white rounded-3xl border-2 border-dashed border-slate-100 p-32 text-center">
                <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-sm border border-slate-100">
                   <Package size={32} className="text-slate-300" />
                </div>
                <h3 className="text-[13px] font-black text-slate-900 uppercase tracking-[0.2em] mb-3">Context Selection Required</h3>
                <p className="text-[11px] text-slate-400 font-medium max-w-sm mx-auto leading-relaxed">
                  Identify a BOM Type Registry from the left navigation matrix to resolve technical specification data for this Finished Good.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Cost Simulation Drawer */}
        <CostSimulationDrawer
          isOpen={showSimulation}
          onClose={() => setShowSimulation(false)}
          bomData={{ bomId: bomHeader?.id, ...currentVariantData?.bomTree }}
        />
      </div>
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
