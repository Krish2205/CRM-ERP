import { Package, Edit2, Save, X } from 'lucide-react';
import StatusBadge from '../shared/StatusBadge';

export default function BOMHeader({ bom, editable = false, onEdit, onSave, onCancel }) {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 flex items-center justify-center shadow-lg">
            <Package size={32} className="text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-slate-900 mb-1">{bom.name}</h2>
            <p className="text-sm text-slate-500 mb-3">
              Product Code: <span className="font-mono font-semibold text-slate-700">{bom.code}</span>
              {bom.bomNumber && <> • BOM: <span className="font-mono font-semibold text-slate-700">{bom.bomNumber}</span></>}
            </p>
            <div className="flex items-center gap-4 text-sm">
              <div className="flex items-center gap-2">
                <span className="text-slate-500">Output:</span>
                <span className="font-bold text-indigo-600">{bom.outputQty} {bom.outputUOM}</span>
              </div>
              <div className="h-4 w-px bg-slate-200" />
              <div className="flex items-center gap-2">
                <span className="text-slate-500">Version:</span>
                <span className="font-mono font-semibold text-slate-700">{bom.version || '1.0'}</span>
              </div>
              {bom.status && (
                <>
                  <div className="h-4 w-px bg-slate-200" />
                  <StatusBadge status={bom.status} />
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          {!editable ? (
            <button
              onClick={onEdit}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-sm font-semibold transition-colors flex items-center gap-2"
            >
              <Edit2 size={14} /> Edit
            </button>
          ) : (
            <>
              <button
                onClick={onCancel}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-sm font-semibold transition-colors flex items-center gap-2"
              >
                <X size={14} /> Cancel
              </button>
              <button
                onClick={onSave}
                className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-xl text-sm font-semibold shadow-lg shadow-indigo-200 hover:shadow-xl transition-all flex items-center gap-2"
              >
                <Save size={14} /> Save Changes
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}