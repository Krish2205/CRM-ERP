import { useState } from 'react';
import { TrendingUp, TrendingDown, Calculator } from 'lucide-react';
import Drawer from '../shared/Drawer';
import { useCostSimulation } from '../../hooks/useCostSimulation';
import { formatCurrency, formatPercent } from '../../utils/formatters';

export default function CostSimulationDrawer({ isOpen, onClose, bomData }) {
  const { simulating, result, simulate } = useCostSimulation(bomData?.bomId);
  
  const [params, setParams] = useState({
    materialRates: {},
    scrapPercent: bomData?.scrapPercent || 0,
    micron: bomData?.micron || 25,
    outputQty: bomData?.outputQty || 1,
  });

  const handleSimulate = async () => {
    try {
      await simulate(params);
    } catch (error) {
      console.error('Simulation failed:', error);
    }
  };

  return (
    <Drawer isOpen={isOpen} onClose={onClose} title="Cost Simulation">
      <div className="space-y-6">
        
        {/* Material Rates */}
        <div>
          <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">
            Raw Material Rates
          </h3>
          <div className="space-y-3">
            <div className="flex items-center gap-4">
              <label className="flex-1 text-sm font-medium text-slate-700">
                PP Homopolymer (₹/KG)
              </label>
              <input
                type="number"
                step="0.01"
                defaultValue={92.50}
                onChange={(e) => setParams({
                  ...params,
                  materialRates: { ...params.materialRates, 'RM-PP001': Number(e.target.value) }
                })}
                className="w-32 px-3 py-2 border border-slate-200 rounded-lg font-mono font-bold text-right focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>
        </div>

        {/* Process Parameters */}
        <div>
          <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">
            Process Parameters
          </h3>
          <div className="space-y-3">
            <div className="flex items-center gap-4">
              <label className="flex-1 text-sm font-medium text-slate-700">Total Scrap %</label>
              <input
                type="number"
                step="0.1"
                value={params.scrapPercent}
                onChange={(e) => setParams({ ...params, scrapPercent: Number(e.target.value) })}
                className="w-32 px-3 py-2 border border-slate-200 rounded-lg font-mono font-bold text-right focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="flex items-center gap-4">
              <label className="flex-1 text-sm font-medium text-slate-700">Film Micron</label>
              <input
                type="number"
                value={params.micron}
                onChange={(e) => setParams({ ...params, micron: Number(e.target.value) })}
                className="w-32 px-3 py-2 border border-slate-200 rounded-lg font-mono font-bold text-right focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>
        </div>

        {/* Simulate Button */}
        <button
          onClick={handleSimulate}
          disabled={simulating}
          className="w-full py-3 bg-gradient-to-r from-indigo-600 to-blue-600 text-white font-bold rounded-xl hover:shadow-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {simulating ? (
            <>
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Calculating...
            </>
          ) : (
            <>
              <Calculator size={18} />
              Calculate Simulated Cost
            </>
          )}
        </button>

        {/* Results */}
        {result && (
          <div className="bg-gradient-to-br from-slate-50 to-indigo-50 rounded-2xl p-6 border-2 border-indigo-200">
            <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">
              Simulation Results
            </h3>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-slate-700">Cost per KG</span>
                <span className="text-2xl font-bold text-indigo-900">
                  {formatCurrency(result.costPerKG)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-slate-700">Cost per Roll</span>
                <span className="text-xl font-bold text-slate-900">
                  {formatCurrency(result.costPerRoll)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-slate-700">Machine Hours</span>
                <span className="text-lg font-bold text-slate-900">
                  {result.machineHours?.toFixed(1)} hrs
                </span>
              </div>
              <div className={`flex justify-between items-center pt-3 border-t border-indigo-200 ${
                result.marginImpact >= 0 ? 'text-emerald-700' : 'text-red-700'
              }`}>
                <span className="text-sm font-semibold">Margin Impact</span>
                <span className="text-xl font-bold flex items-center gap-1">
                  {result.marginImpact >= 0 ? <TrendingUp size={18} /> : <TrendingDown size={18} />}
                  {result.marginImpact > 0 ? '+' : ''}{formatPercent(result.marginImpact)}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </Drawer>
  );
}