import { X, Plus, Edit2, Save } from 'lucide-react';

export default function CharacteristicsDisplay({ characteristics = {}, variant = null }) {
  if (!characteristics || Object.keys(characteristics).length === 0) {
    return (
      <div className="bg-white rounded-card shadow-raised border border-slate-200 p-5">
        <h3 className="text-lg font-bold text-slate-900 mb-4">📋 Characteristics</h3>
        <div className="text-center py-8">
          <p className="text-slate-500 text-sm">No characteristics selected for this BOM</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-card shadow-raised border border-slate-200 p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-bold text-slate-900">📋 Characteristics</h3>
        {variant && (
          <span className="px-3 py-1 bg-indigo-100 text-indigo-700 text-xs font-semibold rounded-full">
            {variant}
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {Object.entries(characteristics).map(([charName, charValue]) => (
          <div key={charName} className="bg-gradient-to-br from-slate-50 to-slate-100 rounded-xl p-4 border border-slate-200 hover:border-indigo-300 hover:shadow-md transition-all">
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-1">
              {charName}
            </div>
            <div className="text-lg font-bold text-slate-900 break-words">
              {charValue}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
