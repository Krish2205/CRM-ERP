import React from 'react';
import { Edit2, Factory, Plus, Settings } from 'lucide-react';

export default function ProductionRoutingTab({ bomId }) {
  const routingSteps = [
    { id: 1, sequence: 10, operation: 'Extrusion', workCenter: 'WC-EXT-01', machine: 'EXT-2200', cycleTime: 18, outputRate: 320, setupTime: 1.5, laborCount: 2, isActive: true },
    { id: 2, sequence: 20, operation: 'Lamination', workCenter: 'WC-LAM-02', machine: 'LAM-1800', cycleTime: 14, outputRate: 290, setupTime: 1.0, laborCount: 2, isActive: true },
    { id: 3, sequence: 30, operation: 'Slitting', workCenter: 'WC-SLT-03', machine: 'SLT-1600', cycleTime: 11, outputRate: 260, setupTime: 0.75, laborCount: 1, isActive: true },
  ];

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="bg-gradient-to-r from-slate-800 to-slate-700 rounded-2xl p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-indigo-600 flex items-center justify-center">
              <Factory size={20} className="text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Production Routing</h2>
              <p className="text-slate-300 text-sm">Manufacturing process sequence for BOM #{bomId}</p>
            </div>
          </div>
          <button className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold flex items-center gap-2">
            <Plus size={16} /> Add Step
          </button>
        </div>
      </div>

      {/* Routing Steps Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <table className="w-full">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <th className="px-6 py-4">Step</th>
              <th className="px-6 py-4">Work Center</th>
              <th className="px-6 py-4">Machine</th>
              <th className="px-6 py-4">Cycle Time (min)</th>
              <th className="px-6 py-4">Output Rate (KG/hr)</th>
              <th className="px-6 py-4">Setup Time (hr)</th>
              <th className="px-6 py-4">Labor Req.</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {routingSteps.map((step) => (
              <tr key={step.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-sm">
                      {step.sequence}
                    </div>
                    <span className="font-semibold text-slate-900">{step.operation}</span>
                  </div>
                </td>
                <td className="px-6 py-4 text-sm text-slate-600">{step.workCenter}</td>
                <td className="px-6 py-4">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-blue-50 text-blue-700 rounded-lg text-xs font-semibold">
                    <Settings size={12} /> {step.machine}
                  </span>
                </td>
                <td className="px-6 py-4 font-mono text-sm text-slate-700">{step.cycleTime}</td>
                <td className="px-6 py-4 font-mono text-sm font-bold text-emerald-600">{step.outputRate}</td>
                <td className="px-6 py-4 font-mono text-sm text-slate-600">{step.setupTime}</td>
                <td className="px-6 py-4">
                  <div className="flex -space-x-2">
                    {[...Array(step.laborCount)].map((_, i) => (
                      <div key={i} className="w-7 h-7 rounded-full bg-gradient-to-br from-violet-500 to-purple-500 border-2 border-white flex items-center justify-center text-white text-xs font-bold">
                        {i + 1}
                      </div>
                    ))}
                  </div>
                </td>
                <td className="px-6 py-4">
                  <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold ${
                    step.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'
                  }`}>
                    {step.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <button className="p-2 hover:bg-slate-100 rounded-lg transition-colors">
                    <Edit2 size={14} className="text-slate-400" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Process Timeline */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">Process Timeline</h3>
        <div className="flex items-center gap-2">
          {routingSteps.map((step, idx) => (
            <React.Fragment key={step.id}>
              <div className="flex flex-col items-center gap-2">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-sm ${
                  idx === 0 ? 'bg-gradient-to-br from-indigo-600 to-blue-600 text-white shadow-lg' :
                  idx === routingSteps.length - 1 ? 'bg-gradient-to-br from-emerald-600 to-teal-600 text-white shadow-lg' :
                  'bg-slate-100 text-slate-600'
                }`}>
                  {step.sequence}
                </div>
                <span className="text-xs font-medium text-slate-600 text-center max-w-[80px]">{step.operation}</span>
                <span className="text-[10px] text-slate-400">{step.cycleTime}m</span>
              </div>
              {idx < routingSteps.length - 1 && (
                <div className="flex-1 h-0.5 bg-slate-200 min-w-[40px]" />
              )}
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
}
