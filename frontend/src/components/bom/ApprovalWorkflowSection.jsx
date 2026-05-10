import { CheckCircle2, Clock, Edit2, Lock, XCircle } from 'lucide-react';

export default function ApprovalWorkflowSection({ bom }) {
  const statusConfig = {
    Draft: {
      icon: Edit2,
      bannerClass: 'bg-gradient-to-r from-slate-700 to-slate-800',
    },
    'Under Review': {
      icon: Clock,
      bannerClass: 'bg-gradient-to-r from-amber-600 to-amber-700',
    },
    Approved: {
      icon: CheckCircle2,
      bannerClass: 'bg-gradient-to-r from-emerald-600 to-emerald-700',
    },
    Locked: {
      icon: Lock,
      bannerClass: 'bg-gradient-to-r from-indigo-700 to-indigo-800',
    },
  };

  const currentStatus = statusConfig[bom.status] || statusConfig.Draft;
  const { icon: StatusIcon, bannerClass } = currentStatus;

  return (
    <div className="space-y-6">
      {/* Current Status Banner */}
      <div className={`${bannerClass} rounded-2xl p-6 text-white shadow-xl`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-xl bg-white/20 flex items-center justify-center">
              <StatusIcon size={28} />
            </div>
            <div>
              <div className="text-sm font-medium opacity-90 mb-1">Current Status</div>
              <div className="text-3xl font-bold">{bom.status}</div>
              <div className="text-sm opacity-75 mt-1">BOM Version {bom.version}</div>
            </div>
          </div>
          
          {bom.status === 'Draft' && (
            <button className="px-6 py-3 bg-white text-slate-900 font-bold rounded-xl hover:shadow-xl transition-all">
              Submit for Review
            </button>
          )}
          {bom.status === 'Under Review' && (
            <div className="flex gap-2">
              <button className="px-6 py-3 bg-emerald-500 text-white font-bold rounded-xl hover:bg-emerald-600">
                Approve
              </button>
              <button className="px-6 py-3 bg-red-500 text-white font-bold rounded-xl hover:bg-red-600">
                Reject
              </button>
            </div>
          )}
          {bom.status === 'Locked' && (
            <div className="px-6 py-3 bg-white/20 rounded-xl font-bold flex items-center gap-2">
              <Lock size={18} /> Editing Disabled
            </div>
          )}
        </div>
      </div>

      {/* Approval Timeline */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-6">Approval History</h3>
        
        <div className="space-y-4">
          {bom.approvalLog.map((log) => (
            <div key={log.id} className="flex items-start gap-4">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0 ${
                log.action === 'approved' ? 'bg-emerald-100 text-emerald-700' :
                log.action === 'rejected' ? 'bg-red-100 text-red-700' :
                'bg-blue-100 text-blue-700'
              }`}>
                {log.user.charAt(0).toUpperCase()}
              </div>
              
              <div className="flex-1 bg-slate-50 rounded-xl p-4 border border-slate-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-slate-900">{log.user}</span>
                  <span className="text-xs text-slate-500">{log.timestamp}</span>
                </div>
                <div className="flex items-center gap-2 mb-1">
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                    log.action === 'approved' ? 'bg-emerald-100 text-emerald-700' :
                    log.action === 'rejected' ? 'bg-red-100 text-red-700' :
                    'bg-blue-100 text-blue-700'
                  }`}>
                    {log.action === 'approved' && <CheckCircle2 size={12} />}
                    {log.action === 'rejected' && <XCircle size={12} />}
                    {log.action.charAt(0).toUpperCase() + log.action.slice(1)}
                  </span>
                  <span className="text-sm text-slate-600">— {log.role}</span>
                </div>
                {log.comments && (
                  <p className="text-sm text-slate-700 mt-2 italic">"{log.comments}"</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Revision History */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="bg-slate-50 border-b border-slate-200 px-6 py-4">
          <h3 className="font-bold text-slate-900">Revision History</h3>
        </div>
        <table className="w-full">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <th className="px-6 py-3">Version</th>
              <th className="px-6 py-3">Effective Date</th>
              <th className="px-6 py-3">Changed By</th>
              <th className="px-6 py-3">Changes</th>
              <th className="px-6 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {bom.revisions.map((rev) => (
              <tr key={rev.version} className="hover:bg-slate-50">
                <td className="px-6 py-4 font-mono font-bold text-indigo-600">{rev.version}</td>
                <td className="px-6 py-4 text-sm text-slate-600">{rev.effectiveDate}</td>
                <td className="px-6 py-4 text-sm text-slate-700">{rev.changedBy}</td>
                <td className="px-6 py-4 text-sm text-slate-600">{rev.changes}</td>
                <td className="px-6 py-4">
                  <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold ${
                    rev.status === 'Active' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'
                  }`}>
                    {rev.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
