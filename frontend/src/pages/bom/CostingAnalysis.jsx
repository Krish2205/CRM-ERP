import { useState, useEffect } from 'react';
import { DollarSign, TrendingUp, TrendingDown, PieChart, BarChart3, Calculator, Target, Percent } from 'lucide-react';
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
  const [activeView, setActiveView] = useState('overview');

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
      
      const analysis = performAdvancedCostAnalysis(tree);
      setCostAnalysis(analysis);
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };

  const performAdvancedCostAnalysis = (tree) => {
    // Material Cost Breakdown
    const breakdown = {
      rawMaterial: 0,
      semiFinished: 0,
      directLabor: 0,
      manufacturing: 0,
      overhead: 0,
      total: 0,
    };

    const costDrivers = [];
    const levelCosts = {};

    const analyzeNode = (node, level = 0) => {
      if (!levelCosts[level]) {
        levelCosts[level] = 0;
      }

      if (!node.components || node.components.length === 0) {
        const cost = node.standardCost || 0;
        if (node.materialType === 'RM') {
          breakdown.rawMaterial += cost;
        } else if (node.materialType === 'SF') {
          breakdown.semiFinished += cost;
        }
        levelCosts[level] += cost;
        return cost;
      }

      let totalCost = 0;
      node.components.forEach(comp => {
        const compCost = analyzeNode(comp, level + 1);
        const scrapMultiplier = 1 + (comp.scrapPercent || 0) / 100;
        const extendedCost = compCost * comp.quantity * scrapMultiplier;
        totalCost += extendedCost;

        costDrivers.push({
          name: comp.name,
          code: comp.code,
          cost: extendedCost,
          type: comp.materialType,
          level: level + 1,
        });
      });

      levelCosts[level] += totalCost;
      return totalCost;
    };

    // Manufacturing & Overhead (Mock - 15% of material cost)
    const materialTotal = analyzeNode(tree);
    breakdown.manufacturing = materialTotal * 0.10; // 10% manufacturing cost
    breakdown.overhead = materialTotal * 0.05; // 5% overhead
    breakdown.total = materialTotal + breakdown.manufacturing + breakdown.overhead;

    // Calculate percentages
    const percentages = {
      rawMaterial: (breakdown.rawMaterial / breakdown.total) * 100,
      semiFinished: (breakdown.semiFinished / breakdown.total) * 100,
      manufacturing: (breakdown.manufacturing / breakdown.total) * 100,
      overhead: (breakdown.overhead / breakdown.total) * 100,
    };

    // Top cost drivers
    const topDrivers = costDrivers
      .sort((a, b) => b.cost - a.cost)
      .slice(0, 10)
      .map(driver => ({
        ...driver,
        percentage: (driver.cost / breakdown.total) * 100,
      }));

    // Cost per unit calculations
    const costPerUnit = breakdown.total / (tree.outputQty || 1);
    const targetCost = costPerUnit * 0.85; // Target is 15% less
    const variance = costPerUnit - targetCost;
    const variancePercent = (variance / targetCost) * 100;

    // Profit margin analysis (assuming selling price)
    const assumedSellingPrice = costPerUnit * 1.25; // 25% markup
    const grossMargin = assumedSellingPrice - costPerUnit;
    const marginPercent = (grossMargin / assumedSellingPrice) * 100;

    return {
      breakdown,
      percentages,
      topDrivers,
      levelCosts,
      costPerUnit,
      targetCost,
      variance,
      variancePercent,
      assumedSellingPrice,
      grossMargin,
      marginPercent,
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
              <h1 className="text-4xl font-bold text-slate-900">Professional Costing Analysis</h1>
              <p className="text-slate-500 text-sm">Industry-standard cost management & analysis</p>
            </div>
          </div>
        </div>

        {/* Product Selector */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <label className="block text-sm font-semibold text-slate-700 mb-3">
            Select Finished Good for Analysis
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

        {/* View Tabs */}
        {selectedFG && costAnalysis && (
          <div className="bg-white rounded-2xl border border-slate-200 p-2 flex gap-2">
            {[
              { id: 'overview', label: 'Cost Overview', icon: DollarSign },
              { id: 'breakdown', label: 'Cost Breakdown', icon: PieChart },
              { id: 'drivers', label: 'Cost Drivers', icon: TrendingUp },
              { id: 'variance', label: 'Variance Analysis', icon: Target },
              { id: 'profitability', label: 'Profitability', icon: Percent },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveView(tab.id)}
                className={`flex-1 px-4 py-2 rounded-xl font-semibold transition-all flex items-center justify-center gap-2 ${
                  activeView === tab.id
                    ? 'bg-indigo-600 text-white shadow-lg'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <tab.icon size={16} />
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {/* Analysis Results */}
        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
            <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-slate-500">Analyzing costs...</p>
          </div>
        ) : selectedFG && costAnalysis ? (
          <>
            {activeView === 'overview' && <CostOverview analysis={costAnalysis} bomTree={bomTree} />}
            {activeView === 'breakdown' && <CostBreakdown analysis={costAnalysis} />}
            {activeView === 'drivers' && <CostDrivers analysis={costAnalysis} />}
            {activeView === 'variance' && <VarianceAnalysis analysis={costAnalysis} />}
            {activeView === 'profitability' && <ProfitabilityAnalysis analysis={costAnalysis} />}
          </>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
            <DollarSign size={48} className="mx-auto text-slate-300 mb-4" />
            <p className="text-slate-500">Select a finished good to view professional cost analysis</p>
          </div>
        )}
      </div>
    </div>
  );
}

// Cost Overview Dashboard
function CostOverview({ analysis, bomTree }) {
  return (
    <div className="space-y-6">
      {/* Key Metrics Cards */}
      <div className="grid grid-cols-4 gap-4">
        <MetricCard
          label="Total Cost"
          value={formatCurrency(analysis.breakdown.total)}
          icon={DollarSign}
          color="indigo"
        />
        <MetricCard
          label="Cost per Unit"
          value={formatCurrency(analysis.costPerUnit)}
          icon={Calculator}
          color="emerald"
        />
        <MetricCard
          label="Gross Margin"
          value={formatPercent(analysis.marginPercent)}
          icon={TrendingUp}
          color="blue"
          trend={analysis.marginPercent > 20 ? 'up' : 'down'}
        />
        <MetricCard
          label="Cost Variance"
          value={formatPercent(analysis.variancePercent)}
          icon={Target}
          color={analysis.variancePercent < 0 ? 'emerald' : 'amber'}
          trend={analysis.variancePercent < 0 ? 'down' : 'up'}
        />
      </div>

      {/* Cost Structure */}
      <div className="grid grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h3 className="text-lg font-bold text-slate-900 mb-6">Cost Structure</h3>
          <div className="space-y-4">
            <CostBar label="Raw Materials" amount={analysis.breakdown.rawMaterial} percent={analysis.percentages.rawMaterial} color="amber" />
            <CostBar label="Semi-Finished" amount={analysis.breakdown.semiFinished} percent={analysis.percentages.semiFinished} color="violet" />
            <CostBar label="Manufacturing" amount={analysis.breakdown.manufacturing} percent={analysis.percentages.manufacturing} color="blue" />
            <CostBar label="Overhead" amount={analysis.breakdown.overhead} percent={analysis.percentages.overhead} color="slate" />
          </div>
          <div className="mt-6 pt-6 border-t-2 border-slate-300">
            <div className="flex justify-between items-center">
              <span className="text-lg font-bold text-slate-900">Total Cost</span>
              <span className="text-2xl font-bold text-indigo-600">{formatCurrency(analysis.breakdown.total)}</span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h3 className="text-lg font-bold text-slate-900 mb-6">Profitability Snapshot</h3>
          <div className="space-y-6">
            <div>
              <div className="flex justify-between text-sm text-slate-600 mb-1">
                <span>Selling Price (Est.)</span>
                <span className="font-mono">{formatCurrency(analysis.assumedSellingPrice)}</span>
              </div>
              <div className="flex justify-between text-sm text-slate-600 mb-1">
                <span>Total Cost</span>
                <span className="font-mono">{formatCurrency(analysis.costPerUnit)}</span>
              </div>
              <div className="h-px bg-slate-200 my-2" />
              <div className="flex justify-between items-center">
                <span className="font-semibold text-slate-900">Gross Margin</span>
                <span className="text-xl font-bold text-emerald-600">{formatCurrency(analysis.grossMargin)}</span>
              </div>
            </div>

            <div className="bg-gradient-to-r from-emerald-50 to-teal-50 rounded-xl p-4 border border-emerald-200">
              <div className="text-sm font-semibold text-emerald-900 mb-1">Margin %</div>
              <div className="text-3xl font-bold text-emerald-700">{formatPercent(analysis.marginPercent)}</div>
              <div className="text-xs text-emerald-600 mt-1">Industry standard: 20-30%</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Cost Breakdown View
function CostBreakdown({ analysis }) {
  return (
    <div className="grid grid-cols-2 gap-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <h3 className="text-lg font-bold text-slate-900 mb-6">Material Cost Analysis</h3>
        
        <div className="space-y-4">
          <BreakdownItem
            label="Raw Materials"
            amount={analysis.breakdown.rawMaterial}
            percent={analysis.percentages.rawMaterial}
            total={analysis.breakdown.total}
            color="from-amber-500 to-orange-500"
          />
          <BreakdownItem
            label="Semi-Finished Goods"
            amount={analysis.breakdown.semiFinished}
            percent={analysis.percentages.semiFinished}
            total={analysis.breakdown.total}
            color="from-violet-500 to-purple-500"
          />
        </div>

        <div className="mt-6 pt-6 border-t border-slate-200">
          <div className="flex justify-between items-center">
            <span className="font-semibold text-slate-700">Total Material Cost</span>
            <span className="text-xl font-bold text-indigo-600">
              {formatCurrency(analysis.breakdown.rawMaterial + analysis.breakdown.semiFinished)}
            </span>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <h3 className="text-lg font-bold text-slate-900 mb-6">Manufacturing & Overhead</h3>
        
        <div className="space-y-4">
          <BreakdownItem
            label="Manufacturing Cost"
            amount={analysis.breakdown.manufacturing}
            percent={analysis.percentages.manufacturing}
            total={analysis.breakdown.total}
            color="from-blue-500 to-indigo-500"
          />
          <BreakdownItem
            label="Overhead Allocation"
            amount={analysis.breakdown.overhead}
            percent={analysis.percentages.overhead}
            total={analysis.breakdown.total}
            color="from-slate-500 to-slate-600"
          />
        </div>

        <div className="mt-6 p-4 bg-indigo-50 rounded-xl border border-indigo-200">
          <div className="text-sm font-semibold text-indigo-900 mb-1">Total Production Cost</div>
          <div className="text-2xl font-bold text-indigo-700">
            {formatCurrency(analysis.breakdown.manufacturing + analysis.breakdown.overhead)}
          </div>
          <div className="text-xs text-indigo-600 mt-1">
            {formatPercent(analysis.percentages.manufacturing + analysis.percentages.overhead)} of total cost
          </div>
        </div>
      </div>
    </div>
  );
}

// Cost Drivers Analysis
function CostDrivers({ analysis }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      <div className="bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-4">
        <h3 className="text-lg font-bold text-white">Top 10 Cost Drivers</h3>
        <p className="text-sm text-indigo-100">Materials with highest impact on total cost</p>
      </div>

      <div className="divide-y divide-slate-100">
        {analysis.topDrivers.map((driver, idx) => (
          <div key={idx} className="px-6 py-4 hover:bg-slate-50 transition-colors">
            <div className="flex items-center gap-4">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm ${
                idx === 0 ? 'bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-lg' :
                idx === 1 ? 'bg-gradient-to-br from-slate-400 to-slate-500 text-white shadow-md' :
                idx === 2 ? 'bg-gradient-to-br from-orange-600 to-red-600 text-white shadow-md' :
                'bg-slate-100 text-slate-600'
              }`}>
                {idx + 1}
              </div>

              <div className="flex-1">
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <div className="font-semibold text-slate-900">{driver.name}</div>
                    <div className="text-xs text-slate-500">{driver.code} • Level {driver.level}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono font-bold text-emerald-600">{formatCurrency(driver.cost)}</div>
                    <div className="text-xs text-slate-500">{formatPercent(driver.percentage)} of total</div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${
                        idx === 0 ? 'bg-gradient-to-r from-amber-500 to-orange-500' :
                        'bg-gradient-to-r from-indigo-500 to-blue-500'
                      }`}
                      style={{ width: `${Math.min(driver.percentage, 100)}%` }}
                    />
                  </div>
                  <StatusBadge status={driver.type} />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Variance Analysis
function VarianceAnalysis({ analysis }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <div className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-2">
            Actual Cost
          </div>
          <div className="text-3xl font-bold text-slate-900 mb-1">
            {formatCurrency(analysis.costPerUnit)}
          </div>
          <div className="text-xs text-slate-500">Per unit actual production cost</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <div className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-2">
            Target Cost
          </div>
          <div className="text-3xl font-bold text-emerald-600 mb-1">
            {formatCurrency(analysis.targetCost)}
          </div>
          <div className="text-xs text-slate-500">15% reduction target</div>
        </div>

        <div className={`rounded-2xl border-2 p-6 ${
          analysis.variance < 0
            ? 'bg-gradient-to-br from-emerald-50 to-teal-50 border-emerald-200'
            : 'bg-gradient-to-br from-red-50 to-orange-50 border-red-200'
        }`}>
          <div className="text-sm font-semibold uppercase tracking-wider mb-2 flex items-center gap-2">
            {analysis.variance < 0 ? (
              <TrendingDown size={16} className="text-emerald-600" />
            ) : (
              <TrendingUp size={16} className="text-red-600" />
            )}
            <span className={analysis.variance < 0 ? 'text-emerald-700' : 'text-red-700'}>
              Variance
            </span>
          </div>
          <div className={`text-3xl font-bold mb-1 ${
            analysis.variance < 0 ? 'text-emerald-700' : 'text-red-700'
          }`}>
            {analysis.variance < 0 ? '' : '+'}{formatCurrency(analysis.variance)}
          </div>
          <div className={`text-xs font-semibold ${
            analysis.variance < 0 ? 'text-emerald-600' : 'text-red-600'
          }`}>
            {analysis.variance < 0 ? '' : '+'}{formatPercent(analysis.variancePercent)} from target
          </div>
        </div>
      </div>

      {/* Variance Breakdown */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <h3 className="text-lg font-bold text-slate-900 mb-6">Variance Analysis by Category</h3>
        
        <div className="space-y-4">
          <VarianceBar
            label="Material Variance"
            actual={analysis.breakdown.rawMaterial + analysis.breakdown.semiFinished}
            target={(analysis.breakdown.rawMaterial + analysis.breakdown.semiFinished) * 0.85}
          />
          <VarianceBar
            label="Manufacturing Variance"
            actual={analysis.breakdown.manufacturing}
            target={analysis.breakdown.manufacturing * 0.90}
          />
          <VarianceBar
            label="Overhead Variance"
            actual={analysis.breakdown.overhead}
            target={analysis.breakdown.overhead * 0.95}
          />
        </div>
      </div>
    </div>
  );
}

// Profitability Analysis
function ProfitabilityAnalysis({ analysis }) {
  const breakEvenUnits = Math.ceil(10000 / analysis.grossMargin); // Assuming 10000 fixed cost

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h3 className="text-lg font-bold text-slate-900 mb-6">Margin Analysis</h3>
          
          <div className="space-y-6">
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span className="text-slate-600">Selling Price</span>
                <span className="font-mono font-bold text-slate-900">{formatCurrency(analysis.assumedSellingPrice)}</span>
              </div>
              <div className="flex justify-between text-sm mb-2">
                <span className="text-slate-600">Cost of Goods</span>
                <span className="font-mono font-bold text-red-600">-{formatCurrency(analysis.costPerUnit)}</span>
              </div>
              <div className="h-px bg-slate-200 my-3" />
              <div className="flex justify-between items-center">
                <span className="font-bold text-slate-900">Gross Profit</span>
                <span className="text-2xl font-bold text-emerald-600">{formatCurrency(analysis.grossMargin)}</span>
              </div>
            </div>

            <div className="bg-gradient-to-r from-emerald-50 to-teal-50 rounded-xl p-4 border border-emerald-200">
              <div className="flex justify-between items-center">
                <span className="text-sm font-semibold text-emerald-900">Gross Margin %</span>
                <span className="text-3xl font-bold text-emerald-700">{formatPercent(analysis.marginPercent)}</span>
              </div>
              <div className="mt-3">
                <div className="h-3 bg-white rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 to-teal-500"
                    style={{ width: `${Math.min(analysis.marginPercent, 100)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h3 className="text-lg font-bold text-slate-900 mb-6">Break-Even Analysis</h3>
          
          <div className="space-y-4">
            <div className="bg-indigo-50 rounded-xl p-4 border border-indigo-200">
              <div className="text-sm font-semibold text-indigo-900 mb-1">Break-Even Point</div>
              <div className="text-4xl font-bold text-indigo-700">{breakEvenUnits}</div>
              <div className="text-xs text-indigo-600 mt-1">units to break even</div>
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">Contribution Margin</span>
                <span className="font-mono font-semibold">{formatCurrency(analysis.grossMargin)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Fixed Cost (Est.)</span>
                <span className="font-mono font-semibold">{formatCurrency(10000)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Profitability Scenarios */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <h3 className="text-lg font-bold text-slate-900 mb-6">Profitability Scenarios</h3>
        
        <div className="grid grid-cols-3 gap-4">
          <ScenarioCard
            title="Conservative"
            price={analysis.costPerUnit * 1.15}
            cost={analysis.costPerUnit}
            volume={1000}
          />
          <ScenarioCard
            title="Expected"
            price={analysis.assumedSellingPrice}
            cost={analysis.costPerUnit}
            volume={2000}
            highlighted
          />
          <ScenarioCard
            title="Optimistic"
            price={analysis.costPerUnit * 1.35}
            cost={analysis.costPerUnit}
            volume={3000}
          />
        </div>
      </div>
    </div>
  );
}

// Helper Components
function MetricCard({ label, value, icon: Icon, color, trend }) {
  const colorClasses = {
    indigo: 'from-indigo-600 to-blue-600',
    emerald: 'from-emerald-600 to-teal-600',
    blue: 'from-blue-600 to-indigo-600',
    amber: 'from-amber-600 to-orange-600',
  };

  return (
    <div className={`bg-gradient-to-br ${colorClasses[color]} rounded-2xl p-6 text-white shadow-lg`}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium opacity-90">{label}</span>
        <Icon size={20} />
      </div>
      <div className="flex items-end justify-between">
        <div className="text-3xl font-bold">{value}</div>
        {trend && (
          trend === 'up' ? <TrendingUp size={20} /> : <TrendingDown size={20} />
        )}
      </div>
    </div>
  );
}

function CostBar({ label, amount, percent, color }) {
  const colorClasses = {
    amber: 'from-amber-500 to-orange-500',
    violet: 'from-violet-500 to-purple-500',
    blue: 'from-blue-500 to-indigo-500',
    slate: 'from-slate-500 to-slate-600',
  };

  return (
    <div>
      <div className="flex justify-between text-sm mb-2">
        <span className="font-semibold text-slate-700">{label}</span>
        <span className="font-mono text-slate-900">{formatCurrency(amount)}</span>
      </div>
      <div className="flex items-center gap-3">
        <div className="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden">
          <div
            className={`h-full bg-gradient-to-r ${colorClasses[color]}`}
            style={{ width: `${Math.min(percent, 100)}%` }}
          />
        </div>
        <span className="text-xs font-semibold text-slate-600 min-w-[45px] text-right">
          {formatPercent(percent)}
        </span>
      </div>
    </div>
  );
}

function BreakdownItem({ label, amount, percent, total, color }) {
  return (
    <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
      <div className="flex justify-between items-center mb-3">
        <span className="font-semibold text-slate-900">{label}</span>
        <span className="font-mono font-bold text-lg text-slate-900">{formatCurrency(amount)}</span>
      </div>
      <div className="flex items-center gap-2">
        <div className="flex-1 h-2 bg-white rounded-full overflow-hidden">
          <div
            className={`h-full bg-gradient-to-r ${color}`}
            style={{ width: `${Math.min(percent, 100)}%` }}
          />
        </div>
        <span className="text-xs font-semibold text-slate-600">{formatPercent(percent)}</span>
      </div>
    </div>
  );
}

function VarianceBar({ label, actual, target }) {
  const variance = actual - target;
  const isUnfavorable = variance > 0;

  return (
    <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
      <div className="flex justify-between items-center mb-2">
        <span className="font-semibold text-slate-900">{label}</span>
        <div className="flex items-center gap-3">
          <span className="text-sm text-slate-600">Target: {formatCurrency(target)}</span>
          <span className={`text-sm font-bold ${isUnfavorable ? 'text-red-600' : 'text-emerald-600'}`}>
            {isUnfavorable ? '+' : ''}{formatCurrency(variance)}
          </span>
        </div>
      </div>
      <div className="flex gap-2">
        <div className="flex-1 h-2 bg-emerald-200 rounded-full overflow-hidden">
          <div className="h-full bg-emerald-500" style={{ width: `${(target / actual) * 100}%` }} />
        </div>
        <div className="flex-1 h-2 bg-red-200 rounded-full overflow-hidden">
          <div className="h-full bg-red-500" style={{ width: `${(actual / target - 1) * 100}%` }} />
        </div>
      </div>
    </div>
  );
}

function ScenarioCard({ title, price, cost, volume, highlighted }) {
  const profit = (price - cost) * volume;
  const margin = ((price - cost) / price) * 100;

  return (
    <div className={`rounded-xl p-4 border-2 ${
      highlighted
        ? 'bg-gradient-to-br from-indigo-50 to-blue-50 border-indigo-300'
        : 'bg-white border-slate-200'
    }`}>
      <div className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-3">{title}</div>
      <div className="space-y-2 text-sm">
        <div className="flex justify-between">
          <span className="text-slate-600">Price</span>
          <span className="font-mono font-semibold">{formatCurrency(price)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-600">Volume</span>
          <span className="font-mono font-semibold">{volume.toLocaleString()}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-600">Margin</span>
          <span className="font-semibold text-indigo-600">{formatPercent(margin)}</span>
        </div>
      </div>
      <div className="mt-3 pt-3 border-t border-slate-200">
        <div className="flex justify-between items-center">
          <span className="text-sm font-semibold text-slate-700">Total Profit</span>
          <span className="text-lg font-bold text-emerald-600">{formatCurrency(profit)}</span>
        </div>
      </div>
    </div>
  );
}
