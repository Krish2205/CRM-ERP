import { useState } from 'react';
import { AlertCircle, CheckCircle2, Settings } from 'lucide-react';

export default function LayerCompositionTab({ bomId }) {
  const [layers, setLayers] = useState([
    { layer: 'A', material: 'PP Homopolymer', percentage: 40, calculatedWeight: 0 },
    { layer: 'B', material: 'PP Copolymer', percentage: 35, calculatedWeight: 0 },
    { layer: 'C', material: 'PP + Masterbatch', percentage: 25, calculatedWeight: 0 },
  ]);

  const updateLayer = (index, key, value) => {
    setLayers((prevLayers) =>
      prevLayers.map((layer, layerIndex) =>
        layerIndex === index ? { ...layer, [key]: value } : layer
      )
    );
  };

  const totalPercentage = layers.reduce((sum, l) => sum + l.percentage, 0);
  const isValid = totalPercentage === 100;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-violet-800 to-purple-700 rounded-2xl p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-white mb-1">Multi-Layer Film Composition</h2>
            <p className="text-violet-200 text-sm">Configure A/B/C layer material distribution for BOM #{bomId}</p>
          </div>
          <div className={`px-6 py-3 rounded-xl font-bold ${
            isValid ? 'bg-emerald-500 text-white' : 'bg-red-500 text-white animate-pulse'
          }`}>
            Total: {totalPercentage}%
            {isValid && <CheckCircle2 size={18} className="inline ml-2" />}
            {!isValid && <AlertCircle size={18} className="inline ml-2" />}
          </div>
        </div>
      </div>

      {/* Layer Configuration Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {layers.map((layer, idx) => (
          <div key={layer.layer} className={`bg-white rounded-2xl border-2 p-6 ${
            idx === 0 ? 'border-blue-300' : idx === 1 ? 'border-violet-300' : 'border-amber-300'
          }`}>
            <div className="flex items-center justify-between mb-4">
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-lg ${
                idx === 0 ? 'bg-blue-100 text-blue-700' :
                idx === 1 ? 'bg-violet-100 text-violet-700' :
                'bg-amber-100 text-amber-700'
              }`}>
                {layer.layer}
              </div>
              <button className="p-2 hover:bg-slate-100 rounded-lg">
                <Settings size={16} className="text-slate-400" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                  Material
                </label>
                <select className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-500">
                  <option>{layer.material}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                  Composition %
                </label>
                <div className="relative">
                  <input
                    type="number"
                    value={layer.percentage}
                    onChange={(e) => updateLayer(idx, 'percentage', Number(e.target.value))}
                    className="w-full px-3 py-2.5 pr-10 border border-slate-200 rounded-xl text-lg font-bold focus:ring-2 focus:ring-indigo-500"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold">%</span>
                </div>
                {/* Visual percentage bar */}
                <div className="mt-2 h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${idx === 0 ? 'bg-blue-500' : idx === 1 ? 'bg-violet-500' : 'bg-amber-500'}`}
                    style={{ width: `${layer.percentage}%` }}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                  Calculated Weight (KG/Roll)
                </label>
                <div className="px-4 py-3 bg-slate-50 rounded-xl">
                  <span className="text-xl font-bold text-slate-900">{layer.calculatedWeight}</span>
                  <span className="text-sm text-slate-500 ml-2">KG</span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Validation Message */}
      {!isValid && (
        <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4 flex items-center gap-3">
          <AlertCircle size={20} className="text-red-600 flex-shrink-0" />
          <p className="text-sm font-semibold text-red-800">
            Layer composition must total exactly 100%. Current: {totalPercentage}%
          </p>
        </div>
      )}

      {/* Layer Distribution Visualization */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">
          Layer Distribution
        </h3>
        <div className="h-16 rounded-xl overflow-hidden flex">
          {layers.map((layer, idx) => (
            <div
              key={layer.layer}
              className={`flex items-center justify-center font-bold text-white ${
                idx === 0 ? 'bg-blue-500' : idx === 1 ? 'bg-violet-500' : 'bg-amber-500'
              }`}
              style={{ width: `${layer.percentage}%` }}
            >
              {layer.percentage}%
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
