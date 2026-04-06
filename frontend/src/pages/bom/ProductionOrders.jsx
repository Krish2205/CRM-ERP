import { useState, useEffect } from 'react';
import { ClipboardList, Plus, Play, Pause, CheckCircle2, XCircle, Search, Filter } from 'lucide-react';
import { productionService } from '../../services/productionService';
import { useMaterials } from '../../hooks/useMaterials';
import Modal from '../../components/shared/Modal';
import StatusBadge from '../../components/shared/StatusBadge';
import { formatCurrency, formatDateTime } from '../../utils/formatters';
import DynamicConfigurator from '../../components/shared/DynamicConfigurator';

export default function ProductionOrders() {
  const [orders, setOrders] = useState([]);
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);

  useEffect(() => {
    fetchOrders();
  }, [filterStatus]);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const status = filterStatus === 'ALL' ? null : filterStatus;
      const data = await productionService.getProductionOrders(status);
      setOrders(data);
    } catch (error) {
      console.error('Error fetching orders:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredOrders = orders.filter(order =>
    order.po_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
    order.bom?.product_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleStatusUpdate = async (orderId, newStatus) => {
    try {
      await productionService.updateOrderStatus(orderId, newStatus);
      fetchOrders();
    } catch (error) {
      alert('Error updating status: ' + error.message);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 flex items-center justify-center shadow-lg">
              <ClipboardList size={24} className="text-white" />
            </div>
            <div>
              <h1 className="text-4xl font-bold text-slate-900">Production Orders</h1>
              <p className="text-slate-500 text-sm">Manage and track production orders</p>
            </div>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all flex items-center gap-2"
          >
            <Plus size={16} /> Create Order
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-4 gap-4">
          <StatCard
            label="Total Orders"
            value={orders.length}
            color="indigo"
            icon={ClipboardList}
          />
          <StatCard
            label="In Progress"
            value={orders.filter(o => o.status === 'In-Progress').length}
            color="amber"
            icon={Play}
          />
          <StatCard
            label="Completed"
            value={orders.filter(o => o.status === 'Completed').length}
            color="emerald"
            icon={CheckCircle2}
          />
          <StatCard
            label="Planned"
            value={orders.filter(o => o.status === 'Planned').length}
            color="slate"
            icon={Pause}
          />
        </div>

        {/* Filters */}
        <div className="flex gap-4">
          {/* Status Filter */}
          <div className="bg-white rounded-2xl border border-slate-200 p-2 flex gap-2">
            {['ALL', 'Planned', 'Released', 'In-Progress', 'Completed'].map((status) => (
              <button
                key={status}
                onClick={() => setFilterStatus(status)}
                className={`px-4 py-2 rounded-xl font-semibold transition-all ${
                  filterStatus === status
                    ? 'bg-indigo-600 text-white shadow-lg'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="flex-1 relative">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search orders..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
          </div>
        </div>

        {/* Orders Table */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          {loading ? (
            <div className="p-16 text-center">
              <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              <p className="text-slate-500">Loading orders...</p>
            </div>
          ) : (
            <table className="w-full">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="px-6 py-4">PO Number</th>
                  <th className="px-6 py-4">Product</th>
                  <th className="px-6 py-4">Quantity</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Planned Start</th>
                  <th className="px-6 py-4">Planned End</th>
                  <th className="px-6 py-4">Progress</th>
                  <th className="px-6 py-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="px-6 py-8 text-center text-slate-500">
                      No production orders found
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-4 font-mono font-semibold text-indigo-600">
                        {order.po_number}
                      </td>
                      <td className="px-6 py-4">
                        <div>
                          <div className="font-semibold text-slate-900">
                            {order.bom?.product_name || 'Unknown'}
                          </div>
                          <div className="text-xs text-slate-500">
                            {order.bom?.bom_number}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 font-mono font-bold text-slate-900">
                        {order.quantity} {order.uom}
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge status={order.status} />
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-600">
                        {formatDateTime(order.planned_start)}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-600">
                        {formatDateTime(order.planned_end)}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full ${
                                order.status === 'Completed' ? 'bg-emerald-500' :
                                order.status === 'In-Progress' ? 'bg-amber-500' :
                                'bg-slate-300'
                              }`}
                              style={{ width: `${order.progress || 0}%` }}
                            />
                          </div>
                          <span className="text-xs font-semibold text-slate-600 min-w-[35px]">
                            {order.progress || 0}%
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex gap-2">
                          {order.status === 'Planned' && (
                            <button
                              onClick={() => handleStatusUpdate(order.id, 'Released')}
                              className="p-2 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg transition-colors"
                              title="Release"
                            >
                              <Play size={14} />
                            </button>
                          )}
                          {order.status === 'Released' && (
                            <button
                              onClick={() => handleStatusUpdate(order.id, 'In-Progress')}
                              className="p-2 bg-amber-50 hover:bg-amber-100 text-amber-600 rounded-lg transition-colors"
                              title="Start"
                            >
                              <Play size={14} />
                            </button>
                          )}
                          {order.status === 'In-Progress' && (
                            <button
                              onClick={() => handleStatusUpdate(order.id, 'Completed')}
                              className="p-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-600 rounded-lg transition-colors"
                              title="Complete"
                            >
                              <CheckCircle2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Create Order Modal */}
      {showCreateModal && (
        <CreateOrderModal
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => {
            setShowCreateModal(false);
            fetchOrders();
          }}
        />
      )}
    </div>
  );
}

function StatCard({ label, value, color, icon: Icon }) {
  const colorClasses = {
    indigo: 'from-indigo-600 to-blue-600',
    amber: 'from-amber-600 to-orange-600',
    emerald: 'from-emerald-600 to-teal-600',
    slate: 'from-slate-600 to-slate-700',
  };

  return (
    <div className={`bg-gradient-to-br ${colorClasses[color]} rounded-2xl p-6 text-white shadow-lg`}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium opacity-90">{label}</span>
        <Icon size={20} />
      </div>
      <div className="text-3xl font-bold">{value}</div>
    </div>
  );
}

function CreateOrderModal({ onClose, onSuccess }) {
  const { materials: finishedGoods } = useMaterials('FG');
  const [formData, setFormData] = useState({
    bom_id: '',
    quantity: 1,
    uom: 'KG',
    planned_start: '',
    planned_end: '',
    config_data: {},
  });

  const selectedFG = finishedGoods.find(fg => fg.id === parseInt(formData.bom_id));
  const classId = selectedFG?.characteristic_class_id;

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      // Include configuration data as stringified JSON if present
      const submissionData = {
        ...formData,
        notes: Object.keys(formData.config_data || {}).length > 0 
          ? `Configuration: ${JSON.stringify(formData.config_data)}` 
          : undefined
      };
      await productionService.createProductionOrder(submissionData);
      onSuccess();
    } catch (error) {
      alert('Error creating order: ' + error.message);
    }
  };

  return (
    <Modal isOpen={true} onClose={onClose} title="Create Production Order" size="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-2">
            Finished Good <span className="text-red-500">*</span>
          </label>
          <select
            value={formData.bom_id}
            onChange={(e) => setFormData({ ...formData, bom_id: e.target.value })}
            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            required
          >
            <option value="">Select Product</option>
            {finishedGoods.map(fg => (
              <option key={fg.id} value={fg.id}>
                {fg.code} - {fg.name}
              </option>
            ))}
          </select>
        </div>

        {/* Dynamic Configurator */}
        {classId && (
          <DynamicConfigurator 
            classId={classId} 
            onConfigurationChange={(data) => setFormData(prev => ({ ...prev, config_data: data }))} 
          />
        )}

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Quantity <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              step="0.01"
              value={formData.quantity}
              onChange={(e) => setFormData({ ...formData, quantity: parseFloat(e.target.value) })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              UOM <span className="text-red-500">*</span>
            </label>
            <select
              value={formData.uom}
              onChange={(e) => setFormData({ ...formData, uom: e.target.value })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
              required
            >
              <option value="KG">KG</option>
              <option value="Meter">Meter</option>
              <option value="NOS">NOS</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Planned Start
            </label>
            <input
              type="datetime-local"
              value={formData.planned_start}
              onChange={(e) => setFormData({ ...formData, planned_start: e.target.value })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Planned End
            </label>
            <input
              type="datetime-local"
              value={formData.planned_end}
              onChange={(e) => setFormData({ ...formData, planned_end: e.target.value })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="flex gap-3 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-4 py-3 border border-slate-300 rounded-xl text-sm font-semibold hover:bg-slate-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="flex-1 px-4 py-3 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-xl text-sm font-semibold shadow-lg hover:shadow-xl transition-all"
          >
            Create Order
          </button>
        </div>
      </form>
    </Modal>
  );
}
