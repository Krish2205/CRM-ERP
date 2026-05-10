import { useState, useEffect } from 'react';
import { Layers, Plus, Package, CheckCircle, Clock, AlertCircle, Trash2, Edit2 } from 'lucide-react';
import api from '../../services/api';
import BOMCreationDialog from '../../components/bom/BOMCreationDialog';
import BOMAssemblyBuilder from '../../components/bom/BOMAssemblyBuilder';
import StatusBadge from '../../components/shared/StatusBadge';
import { formatCurrency } from '../../utils/formatters';

export default function BOMManagement() {
  const [boms, setBoms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [selectedBomForBuilder, setSelectedBomForBuilder] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchBOMs();
  }, []);

  const fetchBOMs = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await api.get('/bom/');
      setBoms(response.data || []);
    } catch (err) {
      console.error('Error fetching BOMs:', err);
      setError('Failed to load Bill of Materials');
    } finally {
      setLoading(false);
    }
  };

  const handleBOMCreated = (bomId) => {
    setShowCreateDialog(false);
    setSelectedBomForBuilder(bomId);
    fetchBOMs();
  };

  const handleDeleteBOM = async (bomId) => {
    const bom = boms.find(b => b.id === bomId);
    const isInactive = bom?.status === 'Inactive' || bom?.is_active === false;
    
    const msg = isInactive
      ? 'This BOM is already archived. Do you want to PERMANENTLY PURGE it from the database? This is required if you want to delete the associated Material.'
      : 'Are you sure you want to archive this BOM?';
    
    if (!confirm(msg)) return;

    try {
      const url = isInactive ? `/bom/${bomId}?permanent=true` : `/bom/${bomId}`;
      await api.delete(url);
      if (isInactive) {
        setBoms(boms.filter(b => b.id !== bomId));
      } else {
        fetchBOMs(); // Refresh to show inactive status
      }
    } catch (err) {
      const errorMsg = err.response?.data?.detail || 'Failed to delete BOM';
      alert('❌ Delete Error: ' + errorMsg);
      console.error('Error deleting BOM:', err);
    }
  };

  const filteredBoms = boms.filter(bom =>
    bom.bom_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
    bom.bom_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    bom.material_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const statusColors = {
    'Draft': 'bg-yellow-100 text-yellow-800',
    'Active': 'bg-green-100 text-green-800',
    'Inactive': 'bg-slate-100 text-slate-800',
    'Archived': 'bg-red-100 text-red-800'
  };

  // LOADING STATE
  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-500">Loading Bill of Materials...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 flex items-center justify-center shadow-lg">
              <Layers size={24} className="text-white" />
            </div>
            <div>
              <h1 className="text-4xl font-bold text-slate-900">Bill of Materials</h1>
              <p className="text-slate-500 text-sm">Assembly-based multi-level BOM management</p>
            </div>
          </div>
          <button
            onClick={() => setShowCreateDialog(true)}
            className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all flex items-center gap-2"
          >
            <Plus size={20} />
            Create BOM
          </button>
        </div>

        {/* Statistics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-slate-600 text-sm font-medium">Total BOMs</p>
                <p className="text-3xl font-bold text-slate-900 mt-1">{boms.length}</p>
              </div>
              <div className="w-12 h-12 rounded-lg bg-blue-100 flex items-center justify-center">
                <Layers size={24} className="text-blue-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-slate-600 text-sm font-medium">Active BOMs</p>
                <p className="text-3xl font-bold text-slate-900 mt-1">
                  {boms.filter(b => b.status === 'Active').length}
                </p>
              </div>
              <div className="w-12 h-12 rounded-lg bg-green-100 flex items-center justify-center">
                <CheckCircle size={24} className="text-green-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-slate-600 text-sm font-medium">Draft BOMs</p>
                <p className="text-3xl font-bold text-slate-900 mt-1">
                  {boms.filter(b => b.status === 'Draft').length}
                </p>
              </div>
              <div className="w-12 h-12 rounded-lg bg-yellow-100 flex items-center justify-center">
                <Clock size={24} className="text-yellow-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-slate-600 text-sm font-medium">Products</p>
                <p className="text-3xl font-bold text-slate-900 mt-1">
                  {new Set(boms.map(b => b.material_id)).size}
                </p>
              </div>
              <div className="w-12 h-12 rounded-lg bg-purple-100 flex items-center justify-center">
                <Package size={24} className="text-purple-600" />
              </div>
            </div>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-lg">
            <AlertCircle size={20} className="text-red-600 flex-shrink-0" />
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        {/* Search Bar */}
        <div className="flex gap-4">
          <div className="flex-1 relative">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search BOM by number, name, or material..."
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
          </div>
        </div>

        {/* BOM List */}
        {filteredBoms.length === 0 ? (
          <div className="bg-white rounded-2xl border-2 border-dashed border-slate-300 p-16 text-center">
            <div className="max-w-md mx-auto">
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-indigo-100 to-blue-100 flex items-center justify-center mx-auto mb-6">
                <Layers size={40} className="text-indigo-600" />
              </div>
              
              <h2 className="text-2xl font-bold text-slate-900 mb-3">
                {searchTerm ? 'No BOMs Found' : 'No BOMs Yet'}
              </h2>
              
              <p className="text-slate-600 mb-6">
                {searchTerm 
                  ? 'Try adjusting your search criteria'
                  : 'Create your first BOM to get started with assembly-based manufacturing management'
                }
              </p>

              {!searchTerm && (
                <button
                  onClick={() => setShowCreateDialog(true)}
                  className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold inline-flex items-center gap-2"
                >
                  <Plus size={18} />
                  Create First BOM
                </button>
              )}
            </div>
          </div>
        ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">BOM Info</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-center">Status</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Material</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-center">Output</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-center">Created</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredBoms.map(bom => (
                <tr 
                  key={bom.id}
                  className="hover:bg-slate-50 transition-colors group"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-indigo-100 flex items-center justify-center text-indigo-600">
                        <Layers size={20} />
                      </div>
                      <div>
                        <p className="font-bold text-slate-900">
                          {bom.bom_name || bom.bom_number}
                        </p>
                        <p className="text-xs text-slate-500">{bom.bom_number}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-center">
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${statusColors[bom.status] || statusColors['Draft']}`}>
                      {bom.status || 'Draft'}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <p className="font-mono text-sm text-indigo-600 font-semibold">{bom.material_code}</p>
                    <p className="text-xs text-slate-500">{bom.material_name}</p>
                  </td>
                  <td className="px-6 py-4 text-center font-medium text-slate-700">
                    {bom.output_qty} {bom.output_uom}
                  </td>
                  <td className="px-6 py-4 text-center text-slate-500 text-sm">
                    {new Date(bom.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => setSelectedBomForBuilder(bom.id)}
                        className="p-2 hover:bg-indigo-100 rounded-lg text-indigo-600 transition-colors"
                        title="Edit BOM"
                      >
                        <Edit2 size={18} />
                      </button>
                      <button
                        onClick={() => handleDeleteBOM(bom.id)}
                        className="p-2 hover:bg-red-100 rounded-lg text-red-600 transition-colors"
                        title="Delete BOM"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        )}
      </div>

      {/* Create BOM Dialog */}
      <BOMCreationDialog
        isOpen={showCreateDialog}
        onClose={() => setShowCreateDialog(false)}
        onBOMCreated={handleBOMCreated}
      />

      {/* BOM Assembly Builder */}
      {selectedBomForBuilder && (
        <BOMAssemblyBuilder
          bomId={selectedBomForBuilder}
          onClose={() => {
            setSelectedBomForBuilder(null);
            fetchBOMs();
          }}
        />
      )}
    </div>
  );
}
