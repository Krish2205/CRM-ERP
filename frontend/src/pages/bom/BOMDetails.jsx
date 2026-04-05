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
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50 p-6">
      <div className="max-w-full mx-auto space-y-6">
        
        {/* Header with Back Button */}
        <div className="flex items-center gap-3 mb-6">
          <button
            onClick={() => navigate('/bom')}
            className="p-2 hover:bg-white rounded-lg transition-colors"
          >
            <ArrowLeft size={20} className="text-slate-600" />
          </button>
          <button
            onClick={() => setShowSimulation(true)}
            className="ml-auto px-4 py-2 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all flex items-center gap-2"
          >
            <Calculator size={16} /> Cost Simulation
          </button>
        </div>

        {/* ============================================ */}
        {/* LEVEL 1: FINISHED GOOD - Full Width */}
        {/* ============================================ */}
        <div className="bg-white rounded-2xl border-2 border-indigo-200 p-6 shadow-lg">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 flex items-center justify-center shadow-lg flex-shrink-0">
              <Factory size={28} className="text-white" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-indigo-600 uppercase tracking-wider">Level 1: Finished Good (FG)</p>
              <h1 className="text-3xl font-bold text-slate-900 mt-1">{bomHeader?.material_name}</h1>
              <p className="text-slate-500 text-sm mt-1">
                {bomHeader?.material_code}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Output Qty</p>
              <p className="text-2xl font-bold text-indigo-600">{bomHeader?.quantity} {bomHeader?.uom}</p>
            </div>
          </div>
        </div>

        {/* ============================================ */}
        {/* LEVEL 2 & 3: SIDE BY SIDE LAYOUT */}
        {/* ============================================ */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* LEVEL 2: BOM TYPES - LEFT SIDEBAR */}
          <div className="lg:col-span-1 bg-white rounded-2xl border-2 border-amber-200 p-6 shadow-lg h-fit">
            <div className="space-y-3">
              <div className="flex items-center justify-between mb-4">
                <p className="text-sm font-semibold text-amber-600 uppercase tracking-wider">Level 2: BOM Types</p>
                <button
                  onClick={() => {
                    // TODO: Implement create BOM type modal
                    console.log('Create BOM Type clicked');
                  }}
                  className="p-2 hover:bg-amber-50 rounded-lg transition-all"
                  title="Create BOM Type"
                >
                  <Plus size={16} className="text-amber-600" />
                </button>
              </div>
              
              {/* Variants as stacked rows in sidebar */}
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {/* Component will render variants here */}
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
              <div className="bg-white rounded-2xl border-2 border-emerald-200 p-12 text-center">
                <div className="w-10 h-10 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                <p className="text-slate-600 font-medium">Loading BOM Type details...</p>
              </div>
            ) : selectedVariantId && currentVariantData ? (
          <div id="level-3-section" className="bg-white rounded-2xl border-2 border-emerald-200 p-6 shadow-lg space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-emerald-600 uppercase tracking-wider">Level 3: Add / Edit Components</p>
                <p className="text-xs text-emerald-600 mt-1">Variant ID: {selectedVariantId} • {currentVariantData.components?.length || 0} components</p>
              </div>
              <button
                onClick={() => {
                  setSelectedVariantId(null);
                  setActiveTab('editor');
                }}
                className="text-xs text-slate-500 hover:text-slate-700 underline"
              >
                Change BOM Type
              </button>
            </div>

            {/* Selected Variant Info Badge */}
            <div className="bg-gradient-to-r from-emerald-50 to-green-50 border-2 border-emerald-200 rounded-xl p-4 flex items-start gap-3">
              <div className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center flex-shrink-0 font-bold text-sm">✓</div>
              <div className="flex-1">
                <p className="font-semibold text-emerald-900">Variant {selectedVariantId} Isolated Data</p>
                <p className="text-sm text-emerald-700">All changes are <strong>isolated to this BOM Type only</strong>. Other variants are not affected. Data is fetched directly from the server for this variant.</p>
              </div>
            </div>
            
            {/* Tabs with Icons */}
            <div className="flex gap-2 overflow-x-auto border-b border-slate-200 pb-2">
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
                    className={`px-4 py-2 rounded-lg font-semibold transition-all flex items-center gap-2 whitespace-nowrap border-b-2 ${
                      activeTab === tab.id
                        ? 'text-indigo-600 border-indigo-600 bg-indigo-50'
                        : 'text-slate-600 border-transparent hover:text-slate-900'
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
              {activeTab === 'editor' && bomHeader && (
                <>
                  {/* Characteristics Selection Section */}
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

                  {/* BOM Components Editor - Variant Specific */}
                  <BOMEditor
                    bomId={bomHeader.id}
                    bom={{
                      ...bomHeader,
                      components: currentVariantData.components
                    }}
                    variantId={selectedVariantId}
                    onComponentsChanged={async (updatedComponents) => {
                      try {
                        // Reload only this variant's data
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
                  {/* Characteristics Display Section */}
                  <CharacteristicsDisplay 
                    characteristics={currentVariantData.characteristics}
                  />

                  {/* BOM Tree - Already Filtered by Backend */}
                  {getFilteredBOMTree() ? (
                    <div className="space-y-4">
                      <div className="bg-blue-50 border-l-4 border-blue-500 p-4 rounded">
                        <p className="text-sm text-blue-700">
                          <strong>Variant {selectedVariantId} Component Tree:</strong> This tree contains only components linked to this specific BOM Type.
                        </p>
                      </div>
                      <BOMTreeRenderer node={getFilteredBOMTree()} />
                    </div>
                  ) : (
                    <div className="p-8 text-center text-slate-500">
                      <p>No BOM tree data available for this variant.</p>
                    </div>
                  )}
                  
                  {/* Cost Summary */}
                  {getFilteredBOMTree() && (
                    <div className="bg-gradient-to-br from-indigo-50 to-blue-50 rounded-2xl p-6 border-2 border-indigo-200">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-2">
                            Total Cost Rollup
                          </h3>
                          <div className="text-4xl font-bold text-indigo-900">
                            {formatCurrency(getFilteredBOMTree()?.extended_cost || 0)}
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-sm text-slate-600 mb-1">Level 0 Quantity</p>
                          <p className="text-2xl font-bold text-slate-900">
                            {getFilteredBOMTree()?.quantity || 0} {getFilteredBOMTree()?.uom}
                          </p>
                        </div>
                      </div>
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
                <div className="rounded-2xl p-6">
                  <h3 className="text-lg font-bold text-slate-900 mb-4">Cost Analysis (Variant {selectedVariantId})</h3>
                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <p className="text-sm text-slate-500 mb-2">Unit Cost</p>
                      <p className="text-2xl font-bold text-indigo-600">{formatCurrency(currentVariantData.bomTree?.unit_cost || 0)}</p>
                    </div>
                    <div>
                      <p className="text-sm text-slate-500 mb-2">Extended Cost</p>
                      <p className="text-2xl font-bold text-indigo-600">{formatCurrency(currentVariantData.bomTree?.extended_cost || 0)}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
            ) : (
              <div className="bg-gradient-to-br from-slate-50 to-slate-100 rounded-2xl border-2 border-dashed border-slate-300 p-12 text-center">
                <Package size={48} className="text-slate-400 mx-auto mb-4" />
                <h3 className="text-xl font-bold text-slate-600 mb-2">Select a BOM Type</h3>
                <p className="text-slate-500 max-w-md mx-auto">
                  Choose a BOM Type from the left sidebar to view and edit its components. Each BOM Type has completely isolated component data.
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
