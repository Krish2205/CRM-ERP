// ScrapRegrindTab.jsx
export default function ScrapRegrindTab({ bomId }) {
  const scrapTypes = [
    { id: 1, name: 'Startup Scrap', process: 'Extrusion', percentage: 2.5, recoverable: false },
    { id: 2, name: 'Edge Trim', process: 'Slitting', percentage: 3.8, recoverable: true, regrindMaterial: 'PP Regrind A-Grade', recoveryRate: 95 },
    { id: 3, name: 'Printing Scrap', process: 'Printing', percentage: 1.2, recoverable: false },
    { id: 4, name: 'Lamination Scrap', process: 'Lamination', percentage: 0.8, recoverable: false },
    { id: 5, name: 'Process Loss', process: 'General', percentage: 0.5, recoverable: false },
  ];

  const totalScrap = scrapTypes.reduce((sum, s) => sum + s.percentage, 0);
  const recoverableScrap = scrapTypes.filter(s => s.recoverable).reduce((sum, s) => sum + s.percentage, 0);

  return (
    <div className="space-y-6">
      {/* Header Stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-amber-600 to-orange-600 rounded-2xl p-6 text-white shadow-xl">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium opacity-90">Total Scrap</span>
            <AlertTriangle size={20} />
          </div>
          <div className="text-3xl font-bold">{totalScrap.toFixed(2)}%</div>
          <div className="text-xs opacity-75 mt-1">Across all processes</div>
        </div>

        <div className="bg-gradient-to-br from-emerald-600 to-teal-600 rounded-2xl p-6 text-white shadow-xl">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium opacity-90">Recoverable</span>
            <Recycle size={20} />
          </div>
          <div className="text-3xl font-bold">{recoverableScrap.toFixed(2)}%</div>
          <div className="text-xs opacity-75 mt-1">Edge trim regrind</div>
        </div>

        <div className="bg-gradient-to-br from-red-600 to-pink-600 rounded-2xl p-6 text-white shadow-xl">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium opacity-90">Net Loss</span>
            <TrendingDown size={20} />
          </div>
          <div className="text-3xl font-bold">{(totalScrap - recoverableScrap).toFixed(2)}%</div>
          <div className="text-xs opacity-75 mt-1">Actual material loss</div>
        </div>
      </div>

      {/* Scrap Configuration Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="bg-slate-50 border-b border-slate-200 px-6 py-4">
          <h3 className="font-bold text-slate-900">Scrap Configuration by Process</h3>
        </div>
        <table className="w-full">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <th className="px-6 py-4">Scrap Type</th>
              <th className="px-6 py-4">Process Stage</th>
              <th className="px-6 py-4">Scrap %</th>
              <th className="px-6 py-4">Recoverable</th>
              <th className="px-6 py-4">Regrind Material</th>
              <th className="px-6 py-4">Recovery Rate</th>
              <th className="px-6 py-4">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {scrapTypes.map((scrap) => (
              <tr key={scrap.id} className="hover:bg-slate-50">
                <td className="px-6 py-4 font-semibold text-slate-900">{scrap.name}</td>
                <td className="px-6 py-4">
                  <span className="inline-flex px-3 py-1 bg-blue-50 text-blue-700 rounded-lg text-xs font-semibold">
                    {scrap.process}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <span className="font-mono font-bold text-amber-600">{scrap.percentage}%</span>
                </td>
                <td className="px-6 py-4">
                  {scrap.recoverable ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-100 text-emerald-700 rounded-full text-xs font-semibold">
                      <Recycle size={12} /> Yes
                    </span>
                  ) : (
                    <span className="inline-flex px-3 py-1 bg-slate-100 text-slate-600 rounded-full text-xs font-semibold">
                      No
                    </span>
                  )}
                </td>
                <td className="px-6 py-4 text-sm text-slate-600">
                  {scrap.regrindMaterial || '—'}
                </td>
                <td className="px-6 py-4">
                  {scrap.recoveryRate ? (
                    <span className="font-mono font-bold text-emerald-600">{scrap.recoveryRate}%</span>
                  ) : '—'}
                </td>
                <td className="px-6 py-4">
                  <button className="p-2 hover:bg-slate-100 rounded-lg">
                    <Edit2 size={14} className="text-slate-400" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Regrind Recovery Flow */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-6">
          By-Product Recovery Flow
        </h3>
        <div className="flex items-center gap-3">
          <div className="flex-1 bg-amber-50 border-2 border-amber-200 rounded-xl p-4 text-center">
            <Scissors size={24} className="mx-auto text-amber-600 mb-2" />
            <div className="font-bold text-slate-900">Edge Trim</div>
            <div className="text-xs text-slate-500 mt-1">3.8% of production</div>
          </div>
          <ArrowRight size={24} className="text-slate-300" />
          <div className="flex-1 bg-blue-50 border-2 border-blue-200 rounded-xl p-4 text-center">
            <Factory size={24} className="mx-auto text-blue-600 mb-2" />
            <div className="font-bold text-slate-900">Regrind Process</div>
            <div className="text-xs text-slate-500 mt-1">Pelletizing unit</div>
          </div>
          <ArrowRight size={24} className="text-slate-300" />
          <div className="flex-1 bg-emerald-50 border-2 border-emerald-200 rounded-xl p-4 text-center">
            <Recycle size={24} className="mx-auto text-emerald-600 mb-2" />
            <div className="font-bold text-slate-900">PP Regrind A-Grade</div>
            <div className="text-xs text-slate-500 mt-1">95% recovery rate</div>
          </div>
          <ArrowRight size={24} className="text-slate-300" />
          <div className="flex-1 bg-indigo-50 border-2 border-indigo-200 rounded-xl p-4 text-center">
            <Package size={24} className="mx-auto text-indigo-600 mb-2" />
            <div className="font-bold text-slate-900">Reuse in Production</div>
            <div className="text-xs text-slate-500 mt-1">Back to extrusion</div>
          </div>
        </div>
      </div>
    </div>
  );
}