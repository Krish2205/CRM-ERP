import React, { useState, useEffect } from 'react';
import { Layers, Plus, AlertCircle, Loader } from 'lucide-react';
import api from '../../services/api';

export default function BOMCreationDialog({ isOpen, onClose, onBOMCreated }) {
  const [finishedGoods, setFinishedGoods] = useState([]);
  const [selectedFG, setSelectedFG] = useState(null);
  const [bomName, setBomName] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetchingFG, setFetchingFG] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      fetchFinishedGoods();
    }
  }, [isOpen]);

  const fetchFinishedGoods = async () => {
    try {
      setFetchingFG(true);
      setError('');
      const response = await api.get('/materials?type=FG');
      setFinishedGoods(response.data || []);
    } catch (err) {
      setError('Failed to load finished goods');
      console.error('Error fetching FG:', err);
    } finally {
      setFetchingFG(false);
    }
  };

  const handleCreateBOM = async (e) => {
    e.preventDefault();
    if (!selectedFG) {
      setError('Please select a finished good');
      return;
    }

    try {
      setLoading(true);
      setError('');
      
      const response = await api.post(`/bom/${selectedFG}/create-empty`, {
        bom_name: bomName || undefined
      });

      if (response.data?.id) {
        onBOMCreated(response.data.id);
        setBomName('');
        setSelectedFG(null);
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create BOM');
      console.error('Error creating BOM:', err);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 to-blue-600 p-6 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center">
            <Layers size={24} className="text-white" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">Create New BOM</h2>
            <p className="text-indigo-100 text-sm">Select a finished good to begin</p>
          </div>
        </div>

        <form onSubmit={handleCreateBOM} className="p-6 space-y-4">
          {/* Finished Good Selection */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Finished Good *
            </label>
            {fetchingFG ? (
              <div className="flex items-center justify-center py-8">
                <Loader size={20} className="text-indigo-600 animate-spin" />
              </div>
            ) : (
              <select
                value={selectedFG || ''}
                onChange={(e) => setSelectedFG(Number(e.target.value) || null)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              >
                <option value="">-- Select a Finished Good --</option>
                {finishedGoods.map(fg => (
                  <option key={fg.id} value={fg.id}>
                    {fg.code} - {fg.name}
                  </option>
                ))}
              </select>
            )}
            {finishedGoods.length === 0 && !fetchingFG && (
              <p className="text-sm text-slate-500 mt-2 flex items-center gap-2">
                <AlertCircle size={16} />
                No finished goods found. Create one first in Materials section.
              </p>
            )}
          </div>

          {/* BOM Name */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              BOM Name (Optional)
            </label>
            <input
              type="text"
              value={bomName}
              onChange={(e) => setBomName(e.target.value)}
              placeholder="e.g., Premium Model v1"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
          </div>

          {/* Error */}
          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
              <AlertCircle size={18} className="text-red-600 flex-shrink-0" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          {/* Buttons */}
          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !selectedFG}
              className="flex-1 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader size={18} className="animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Plus size={18} />
                  Create BOM
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
