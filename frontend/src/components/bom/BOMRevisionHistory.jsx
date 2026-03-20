import { useState, useEffect } from 'react';
import { ChevronDown, Clock, GitCompare, User, MessageCircle } from 'lucide-react';
import { bomService } from '../../services/bomService';
import { formatCurrency } from '../../utils/formatters';

export default function BOMRevisionHistory({ bomId, currentRevision, refreshKey }) {
  const [revisions, setRevisions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [expandedRevision, setExpandedRevision] = useState(null);
  const [compareWith, setCompareWith] = useState(null);
  const [comparisonData, setComparisonData] = useState(null);

  // Load revision history on mount and when bomId or refreshKey changes
  useEffect(() => {
    loadRevisions();
  }, [bomId, refreshKey]);

  // Load revision history
  const loadRevisions = async () => {
    setLoading(true);
    try {
      const history = await bomService.getRevisionHistory(bomId);
      setRevisions(history || []);
    } catch (err) {
      console.error('Error loading revisions:', err);
    } finally {
      setLoading(false);
    }
  };

  // Compare two revisions
  const handleCompare = async (rev1, rev2) => {
    try {
      const comparison = await bomService.compareBOMRevisions(bomId, rev1.revision, rev2.revision);
      setComparisonData(comparison);
      setCompareWith(rev2.revision);
    } catch (err) {
      console.error('Error comparing revisions:', err);
      alert('Error comparing revisions');
    }
  };

  // Format date
  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Revision History</h2>
          <p className="text-sm text-slate-600">Current: Revision {currentRevision}</p>
        </div>
        <button
          onClick={loadRevisions}
          className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg font-medium hover:bg-slate-200 transition-colors"
        >
          Refresh
        </button>
      </div>

      {/* Revisions List */}
      {loading ? (
        <div className="text-center py-12">
          <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-500">Loading revisions...</p>
        </div>
      ) : revisions.length === 0 ? (
        <div className="bg-slate-50 rounded-2xl border-2 border-dashed border-slate-300 p-12 text-center">
          <Clock size={40} className="text-slate-400 mx-auto mb-4" />
          <p className="text-slate-600">No revision history yet. Revisions are created when you modify BOM components.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {revisions.map((revision, idx) => (
            <div key={revision.id || idx} className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              {/* Revision Header */}
              <button
                onClick={() => setExpandedRevision(expandedRevision === idx ? null : idx)}
                className="w-full px-6 py-4 flex items-center gap-4 hover:bg-slate-50 transition-colors"
              >
                <ChevronDown
                  size={20}
                  className={`text-slate-400 transition-transform ${expandedRevision === idx ? 'rotate-180' : ''}`}
                />

                {/* Revision Badge */}
                <div className="flex-1 flex items-center gap-3">
                  <div className={`px-3 py-1 rounded-full font-bold text-sm ${
                    revision.revision === currentRevision
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-indigo-100 text-indigo-700'
                  }`}>
                    Rev {revision.revision}
                  </div>

                  <div className="text-left">
                    <p className="font-medium text-slate-900">{revision.change_description || 'BOM Update'}</p>
                    <p className="text-sm text-slate-500">{formatDate(revision.created_at)}</p>
                  </div>
                </div>

                {/* Author */}
                <div className="flex items-center gap-2 text-slate-600">
                  <User size={16} />
                  <span className="text-sm">{revision.created_by_name || 'System'}</span>
                </div>

                {/* Current Badge */}
                {revision.revision === currentRevision && (
                  <div className="px-3 py-1 bg-emerald-50 text-emerald-700 rounded-lg text-xs font-semibold">
                    CURRENT
                  </div>
                )}
              </button>

              {/* Expanded Details */}
              {expandedRevision === idx && (
                <div className="border-t border-slate-200 bg-slate-50 p-6 space-y-6">
                  {/* Change Summary */}
                  <div className="grid grid-cols-3 gap-4">
                    <div className="bg-white rounded-lg p-4 border border-slate-200">
                      <p className="text-xs text-slate-600 font-semibold uppercase">Components</p>
                      <p className="text-2xl font-bold text-slate-900">
                        {revision.component_count || 0}
                      </p>
                    </div>
                    <div className="bg-white rounded-lg p-4 border border-slate-200">
                      <p className="text-xs text-slate-600 font-semibold uppercase">Total Cost</p>
                      <p className="text-2xl font-bold text-slate-900">
                        {formatCurrency(revision.total_cost || 0)}
                      </p>
                    </div>
                    <div className="bg-white rounded-lg p-4 border border-slate-200">
                      <p className="text-xs text-slate-600 font-semibold uppercase">Avg Scrap %</p>
                      <p className="text-2xl font-bold text-slate-900">
                        {(revision.avg_scrap_percent || 0).toFixed(1)}%
                      </p>
                    </div>
                  </div>

                  {/* Change Notes */}
                  {revision.change_description && (
                    <div className="bg-white rounded-lg p-4 border border-slate-200">
                      <div className="flex items-start gap-3">
                        <MessageCircle size={18} className="text-indigo-600 flex-shrink-0 mt-1" />
                        <div>
                          <p className="text-sm font-medium text-slate-900 mb-1">Change Notes</p>
                          <p className="text-slate-700">{revision.change_description}</p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Compare Button */}
                  <div className="flex gap-2">
                    {idx <revisions.length - 1 && (
                      <button
                        onClick={() => handleCompare(revision, revisions[idx + 1])}
                        className="flex-1 px-4 py-2 border border-slate-300 text-slate-700 rounded-lg font-medium hover:bg-white transition-colors flex items-center justify-center gap-2"
                      >
                        <GitCompare size={16} /> Compare with Previous
                      </button>
                    )}
                    <button
                      onClick={() => {
                        console.log('Restore to revision:', revision.revision);
                        alert('Restore feature coming soon');
                      }}
                      className="flex-1 px-4 py-2 border border-indigo-300 text-indigo-700 rounded-lg font-medium hover:bg-indigo-50 transition-colors"
                    >
                      Restore This Version
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Comparison View */}
      {comparisonData && (
        <BOMComparisonView
          comparison={comparisonData}
          onClose={() => {
            setComparisonData(null);
            setCompareWith(null);
          }}
        />
      )}
    </div>
  );
}

// BOM Comparison Component
function BOMComparisonView({ comparison, onClose }) {
  return (
    <div className="bg-white rounded-2xl border-2 border-indigo-300 p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-xl font-bold text-slate-900">Changes in This Revision</h3>
        <button
          onClick={onClose}
          className="text-slate-400 hover:text-slate-600 font-bold text-xl"
        >
          ✕
        </button>
      </div>

      <div className="space-y-6">
        {/* Added Components */}
        {comparison.added_components && comparison.added_components.length > 0 && (
          <div>
            <h4 className="text-sm font-bold text-emerald-700 uppercase mb-3">Added Components</h4>
            <div className="space-y-2">
              {comparison.added_components.map((comp, idx) => (
                <div key={idx} className="bg-emerald-50 border border-emerald-200 rounded-lg p-3">
                  <p className="font-medium text-emerald-900">+ {comp.component_name}</p>
                  <p className="text-sm text-emerald-700">{comp.quantity} {comp.uom}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Removed Components */}
        {comparison.removed_components && comparison.removed_components.length > 0 && (
          <div>
            <h4 className="text-sm font-bold text-red-700 uppercase mb-3">Removed Components</h4>
            <div className="space-y-2">
              {comparison.removed_components.map((comp, idx) => (
                <div key={idx} className="bg-red-50 border border-red-200 rounded-lg p-3">
                  <p className="font-medium text-red-900">- {comp.component_name}</p>
                  <p className="text-sm text-red-700">{comp.quantity} {comp.uom}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Modified Components */}
        {comparison.modified_components && comparison.modified_components.length > 0 && (
          <div>
            <h4 className="text-sm font-bold text-blue-700 uppercase mb-3">Modified Components</h4>
            <div className="space-y-3">
              {comparison.modified_components.map((change, idx) => (
                <div key={idx} className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <p className="font-medium text-blue-900">{change.component_name}</p>
                  <div className="mt-2 space-y-1 text-sm">
                    {change.changes.map((field, fidx) => (
                      <div key={fidx} className="flex items-center gap-2">
                        <span className="text-blue-700 font-medium">{field.field}:</span>
                        <span className="text-red-600 line-through">{field.old_value}</span>
                        <span className="text-emerald-600 font-medium">→ {field.new_value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {!comparison.added_components?.length && !comparison.removed_components?.length && !comparison.modified_components?.length && (
          <p className="text-slate-600 text-center py-4">No changes between these revisions</p>
        )}
      </div>
    </div>
  );
}
