import { useState, useEffect } from 'react';
import { DollarSign, TrendingUp, TrendingDown, PieChart, BarChart3, Calculator } from 'lucide-react';
import { useMaterials } from '../../hooks/useMaterials';
import { bomService } from '../../services/bomService';
import { formatCurrency, formatPercent } from '../../utils/formatters';
import { calculateBOMCost } from '../../utils/calculations';

export default function CostingAnalysis() {
  const { materials: finishedGoods } = useMaterials('FG');
  const [selectedFG, setSelectedFG] = useState(null);
  const [bomTree, setBomTree] = useState(null);
  const [costAnalysis, setCostAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (selectedFG) {
      fetchBOMAndAnalyze(selectedFG);
    }
  }, [selectedFG]);

  const fetchBOMAndAnalyze = async (materialId) => {
    try {
      setLoading(true);
      const tree = await bomService.getBOMTree(materialId);
      setBomTree(tree);
      
      // Perform cost analysis
      const analysis = analyzeCosts(tree);
      setCostAnalysis(analysis);
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };

  const analyzeCosts = (tree) => {
    // Calculate cost breakdown by material type
    const breakdown = {
      rawMaterial: 0,
      semiFinished: 0,
      total: 0,
    };

    const analyzeNode = (node) => {
      if (!node.components || node.components.length === 0) {
        // Leaf node
        const cost = node.standardCost || 0;
        if (node.materialType === 'RM') {
          breakdown.rawMaterial += cost;
        } else if (node.materialType === 'SF') {
          breakdown.semiFinished += cost;
        }
        return cost;
      }

      // Internal node
      let totalCost = 0;
      node.components.forEach(comp => {
        const compCost = analyzeNode(comp);
        const scrapMultiplier = 1 + (comp.scrapPercent || 0) / 100;
        totalCost += compCost * comp.quantity * scrapMultiplier;
      });

      return totalCost;
    };

    breakdown.total = analyzeNode(tree);

    // Calculate percentages
    const percentages = {
      rawMaterial: (breakdown.rawMaterial / breakdown.total) * 100,
      semiFinished: (breakdown.semiFinished / breakdown.total) * 100,
    };

    // Top cost drivers
    const costDrivers = [];
    const extractComponents = (node) => {
      if (node.components) {
        node.components.forEach(comp => {
          costDrivers.push({
            name: comp.name,
            code: comp.code,
            cost: (comp.standardCost || 0) * comp.quantity,
            percentage: 0, // Will calculate after
          });
          extractComponents(comp);
        });
      }
    };
    extractComponents(tree);

    // Calculate percentages for drivers
    costDrivers.forEach(driver => {
      driver.percentage = (driver.cost / breakdown.total) * 100;
    });

    // Sort by cost descending and take top 5
    const topDrivers = costDrivers
      .sort((a, b) => b.cost - a.cost)
      .slice(0, 5);

    return {
      breakdown,
      percentages,
      topDrivers,
      costPerUnit: breakdown.total / (tree.outputQty || 1),
    };
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 flex items-center justify-center shadow-lg">
              <DollarSign size={24} className="text-white" />
            </div>
            <div>
              <h1 className="text-4xl font-bold text-slate-900">Costing Analysis</h1>
              <p className="text-slate-500 text-sm">Detailed cost breakdown and analysis</p>
            </div>
          </div>
        </div>

        {/* Product Selector */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <label className="block text-sm font-semibold text-slate-700 mb-3">
            Select Finished Good
          </label>
          <select
            value={selectedFG || ''}
            onChange={(e) => setSelectedFG(Number(e.target.value))}
            className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">-- Select Product --</option>
            {finishedGoods.map(fg => (
              <option key={fg.id} value={fg.id}>
                {fg.code} - {fg.name}
              </option>
            ))}
          </select>
        </div>

        {/* Analysis Results */}
        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
            <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-slate-500">Analyzing costs...</p>
          </div>
        ) : selectedFG && costAnalysis ? (
          <>
            {/* Cost Summary Cards */}
            <div className="grid grid-cols-4 gap-4">
              <div className="bg-gradient-to-br from-indigo-600 to-blue-600 rounded-2xl p-6 text-white shadow-lg">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium opacity-90">Total Cost</span>
                  <DollarSign size={20} />
                </div>
                <div className="text-3xl font-bold mb-1">
                  {formatCurrency(costAnalysis.breakdown.total)}
                </div>
                <div className="text-xs opacity-75">Full BOM cost</div>
              </div>

              <div className="bg-gradient-to-br from-emerald-600 to-teal-600 rounded-2xl p-6 text-white shadow-lg">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium opacity-90">Cost per Unit</span>
                  <Calculator size={20} />
                </div>
                <div className="text-3xl font-bold mb-1">
                  {formatCurrency(costAnalysis.costPerUnit)}
                </div>
                <div className="text-xs opacity-75">Per {bomTree.baseUOM}</div>
              </div>

              <div className="bg-gradient-to-br from-amber-600 to-orange-600 rounded-2xl p-6 text-white shadow-lg">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium opacity-90">Raw Material</span>
                  <PieChart size={20} />
                </div>
                <div className="text-3xl font-bold mb-1">
                  {formatPercent(costAnalysis.percentages.rawMaterial)}
                </div>
                <div className="text-xs opacity-75">{formatCurrency(costAnalysis.breakdown.rawMaterial)}</div>
              </div>

              <div className="bg-gradient-to-br from-violet-600 to-purple-600 rounded-2xl p-6 text-white shadow-lg">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium opacity-90">Semi-Finished</span>
                  <BarChart3 size={20} />
                </div>
                <div className="text-3xl font-bold mb-1">
                  {formatPercent(costAnalysis.percentages.semiFinished)}
                </div>
                <div className="text-xs opacity-75">{formatCurrency(costAnalysis.breakdown.semiFinished)}</div>
              </div>
            </div>

            {/* Cost Breakdown */}
            <div className="grid grid-cols-2 gap-6">
              {/* Breakdown Chart */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6">
                <h3 className="text-lg font-bold text-slate-900 mb-6">Cost Breakdown</h3>
                
                {/* Visual Breakdown */}
                <div className="space-y-4 mb-6">
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-sm font-medium text-slate-700">Raw Materials</span>
                      <span className="text-sm font-bold text-slate-900">
                        {formatCurrency(costAnalysis.breakdown.rawMaterial)}
                      </span>
                    </div>
                    <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-amber-500 to-orange-500"
                        style={{ width: `${costAnalysis.percentages.rawMaterial}%` }}
                      />
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      {formatPercent(costAnalysis.percentages.rawMaterial)} of total
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-sm font-medium text-slate-700">Semi-Finished Goods</span>
                      <span className="text-sm font-bold text-slate-900">
                        {formatCurrency(costAnalysis.breakdown.semiFinished)}
                      </span>
                    </div>
                    <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-violet-500 to-purple-500"
                        style={{ width: `${costAnalysis.percentages.semiFinished}%` }}
                      />
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      {formatPercent(costAnalysis.percentages.semiFinished)} of total
                    </div>
                  </div>
                </div>

                {/* Total */}
                <div className="pt-4 border-t-2 border-slate-200">
                  <div className="flex justify-between items-center">
                    <span className="text-lg font-bold text-slate-900">Total Cost</span>
                    <span className="text-2xl font-bold text-indigo-600">
                      {formatCurrency(costAnalysis.breakdown.total)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Top Cost Drivers */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6">
                <h3 className="text-lg font-bold text-slate-900 mb-6">Top Cost Drivers</h3>
                <div className="space-y-4">
                  {costAnalysis.topDrivers.map((driver, idx) => (
                    <div key={idx} className="flex items-center gap-4">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm ${
                        idx === 0 ? 'bg-indigo-600 text-white' :
                        idx === 1 ? 'bg-blue-500 text-white' :
                        idx === 2 ? 'bg-violet-500 text-white' :
                        'bg-slate-200 text-slate-700'
                      }`}>
                        {idx + 1}
                      </div>
                      <div className="flex-1">
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-sm font-semibold text-slate-900">{driver.name}</span>
                          <span className="text-sm font-mono font-bold text-emerald-600">
                            {formatCurrency(driver.cost)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-indigo-500 to-blue-500"
                              style={{ width: `${driver.percentage}%` }}
                            />
                          </div>
                          <span className="text-xs font-semibold text-slate-600 min-w-[45px] text-right">
                            {formatPercent(driver.percentage)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Cost Sensitivity Analysis */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h3 className="text-lg font-bold text-slate-900 mb-6">Cost Sensitivity Analysis</h3>
              <div className="grid grid-cols-3 gap-4">
                <SensitivityCard
                  title="If Material Cost ↑ 10%"
                  impact={costAnalysis.breakdown.total * 1.1}
                  baseline={costAnalysis.breakdown.total}
                  isIncrease={true}
                />
                <SensitivityCard
                  title="If Scrap ↑ 5%"
                  impact={costAnalysis.breakdown.total * 1.05}
                  baseline={costAnalysis.breakdown.total}
                  isIncrease={true}
                />
                <SensitivityCard
                  title="If Material Cost ↓ 10%"
                  impact={costAnalysis.breakdown.total * 0.9}
                  baseline={costAnalysis.breakdown.total}
                  isIncrease={false}
                />
              </div>
            </div>
          </>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
            <DollarSign size={48} className="mx-auto text-slate-300 mb-4" />
            <p className="text-slate-500">Select a finished good to view cost analysis</p>
          </div>
        )}
      </div>
    </div>
  );
}

function SensitivityCard({ title, impact, baseline, isIncrease }) {
  const difference = impact - baseline;
  const percentChange = (difference / baseline) * 100;

  return (
    <div className={`rounded-xl border-2 p-4 ${
      isIncrease ? 'bg-red-50 border-red-200' : 'bg-emerald-50 border-emerald-200'
    }`}>
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-semibold text-slate-700">{title}</h4>
        {isIncrease ? (
          <TrendingUp size={16} className="text-red-600" />
        ) : (
          <TrendingDown size={16} className="text-emerald-600" />
        )}
      </div>
      <div className={`text-2xl font-bold mb-1 ${
        isIncrease ? 'text-red-700' : 'text-emerald-700'
      }`}>
        {formatCurrency(impact)}
      </div>
      <div className={`text-xs font-semibold ${
        isIncrease ? 'text-red-600' : 'text-emerald-600'
      }`}>
        {isIncrease ? '+' : ''}{formatPercent(percentChange)} change
      </div>
    </div>
  );
}