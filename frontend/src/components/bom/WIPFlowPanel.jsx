import { CheckCircle2, CircleDot, Factory, Package, Printer, Scissors } from 'lucide-react';

export default function WIPFlowPanel({ productionOrder }) {
  const wipQty = productionOrder?.wip_qty || '1,180 KG';

  const stages = [
    { id: 'rm', name: 'Raw Material', status: 'completed', qty: '1,250 KG', icon: Package },
    { id: 'extrusion', name: 'Extrusion', status: 'completed', qty: '1,200 KG', icon: Factory },
    { id: 'mtr', name: 'Mother Roll (WIP)', status: 'in-progress', qty: '1,180 KG', icon: CircleDot },
    { id: 'slitting', name: 'Slitting', status: 'pending', qty: '—', icon: Scissors },
    { id: 'printing', name: 'Printing', status: 'pending', qty: '—', icon: Printer },
    { id: 'fg', name: 'Finished Goods', status: 'pending', qty: '—', icon: CheckCircle2 },
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6">
      <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-6">
        Work In Progress Flow
      </h3>
      
      <div className="relative">
        {/* Progress Line */}
        <div className="absolute top-8 left-0 right-0 h-1 bg-slate-100">
          <div className="h-full bg-gradient-to-r from-indigo-600 to-blue-600" style={{ width: '40%' }} />
        </div>

        {/* Stages */}
        <div className="relative flex justify-between">
          {stages.map((stage) => {
            const Icon = stage.icon;
            return (
              <div key={stage.id} className="flex flex-col items-center gap-2">
                <div className={`w-16 h-16 rounded-xl flex items-center justify-center shadow-lg ${
                  stage.status === 'completed' ? 'bg-gradient-to-br from-emerald-600 to-teal-600 text-white' :
                  stage.status === 'in-progress' ? 'bg-gradient-to-br from-indigo-600 to-blue-600 text-white animate-pulse' :
                  'bg-slate-100 text-slate-400'
                }`}>
                  <Icon size={24} />
                </div>
                <div className="text-center">
                  <div className="text-xs font-semibold text-slate-900">{stage.name}</div>
                  <div className="text-[10px] text-slate-500 mt-0.5">{stage.qty}</div>
                </div>
                {stage.status === 'in-progress' && (
                  <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-indigo-100 text-indigo-700 rounded-full text-[9px] font-bold uppercase">
                    Active
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* WIP Inventory Cards */}
      <div className="grid grid-cols-3 gap-4 mt-8">
        <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Total WIP</div>
          <div className="text-2xl font-bold text-slate-900">{wipQty}</div>
          <div className="text-xs text-slate-500 mt-1">Mother rolls in queue</div>
        </div>
        <div className="bg-blue-50 rounded-xl p-4 border border-blue-200">
          <div className="text-xs font-semibold text-blue-600 uppercase tracking-wider mb-2">Processing</div>
          <div className="text-2xl font-bold text-blue-900">3 Rolls</div>
          <div className="text-xs text-blue-600 mt-1">Currently on machines</div>
        </div>
        <div className="bg-amber-50 rounded-xl p-4 border border-amber-200">
          <div className="text-xs font-semibold text-amber-600 uppercase tracking-wider mb-2">Avg Cycle Time</div>
          <div className="text-2xl font-bold text-amber-900">4.2 hrs</div>
          <div className="text-xs text-amber-600 mt-1">Per production stage</div>
        </div>
      </div>
    </div>
  );
}
