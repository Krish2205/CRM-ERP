import { useState, useEffect } from 'react';
import { Factory, Plus, Edit2, Trash2, Clock, Settings, Users } from 'lucide-react';
import { useMaterials } from '../../hooks/useMaterials';
import { routingService } from '../../services/routingService';
import Modal from '../../components/shared/Modal';
import StatusBadge from '../../components/shared/StatusBadge';

export default function ProductionRouting() {
  const { materials: finishedGoods } = useMaterials('FG');
  const [selectedFG, setSelectedFG] = useState(null);
  const [routingSteps, setRoutingSteps] = useState([]);
  const [workCenters, setWorkCenters] = useState([]);
  const [machines, setMachines] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);

  useEffect(() => {
    fetchWorkCenters();
    fetchMachines();
  }, []);

  useEffect(() => {
    if (selectedFG) {
      fetchRoutingSteps(selectedFG);
    }
  }, [selectedFG]);

  const fetchWorkCenters = async () => {
    try {
      const data = await routingService.getWorkCenters();
      setWorkCenters(data);
    } catch (error) {
      console.error('Error fetching work centers:', error);
    }
  };

  const fetchMachines = async () => {
    try {
      const data = await routingService.getMachines();
      setMachines(data);
    } catch (error) {
      console.error('Error fetching machines:', error);
    }
  };

  const fetchRoutingSteps = async (bomId) => {
    try {
      setLoading(true);
      const data = await routingService.getRoutingSteps(bomId);
      setRoutingSteps(data);
    } catch (error) {
      console.error('Error fetching routing steps:', error);
      setRoutingSteps([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 flex items-center justify-center shadow-lg">
              <Factory size={24} className="text-white" />
            </div>
            <div>
              <h1 className="text-4xl font-bold text-slate-900">Production Routing</h1>
              <p className="text-slate-500 text-sm">Configure manufacturing process sequences</p>
            </div>
          </div>
          {selectedFG && (
            <button
              onClick={() => setShowCreateModal(true)}
              className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all flex items-center gap-2"
            >
              <Plus size={16} /> Add Routing Step
            </button>
          )}
        </div>

        {/* Product Selector */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <label className="block text-sm font-semibold text-slate-700 mb-3">
            Select Finished Good
          </label>
          <select
            value={selectedFG || ''}
            onChange={(e) => setSelectedFG(Number(e.target.value))}
            className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">-- Select Product --</option>
            {finishedGoods.map(fg => (
              <option key={fg.id} value={fg.id}>
                {fg.code} - {fg.name}
              </option>
            ))}
          </select>
        </div>

        {/* Routing Steps */}
        {selectedFG && (
          <>
            {loading ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
                <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                <p className="text-slate-500">Loading routing steps...</p>
              </div>
            ) : routingSteps.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
                <Factory size={48} className="mx-auto text-slate-300 mb-4" />
                <p className="text-slate-500 mb-4">No routing steps configured</p>
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="px-4 py-2 bg-indigo-600 text-white rounded-xl font-semibold"
                >
                  Add First Step
                </button>
              </div>
            ) : (
              <>
                {/* Routing Steps Table */}
                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                  <table className="w-full">
                    <thead className="bg-slate-50 border-b border-slate-200">
                      <tr className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                        <th className="px-6 py-4">Step</th>
                        <th className="px-6 py-4">Work Center</th>
                        <th className="px-6 py-4">Machine</th>
                        <th className="px-6 py-4">Cycle Time</th>
                        <th className="px-6 py-4">Output Rate</th>
                        <th className="px-6 py-4">Setup Time</th>
                        <th className="px-6 py-4">Labor</th>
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
                          <td className="px-6 py-4 text-sm text-slate-600">
                            {step.work_center?.name || '—'}
                          </td>
                          <td className="px-6 py-4">
                            {step.machine ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-blue-50 text-blue-700 rounded-lg text-xs font-semibold">
                                <Settings size={12} /> {step.machine.name}
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-1.5">
                              <Clock size={14} className="text-slate-400" />
                              <span className="font-mono text-sm text-slate-700">{step.cycle_time} min</span>
                            </div>
                          </td>
                          <td className="px-6 py-4 font-mono text-sm font-bold text-emerald-600">
                            {step.output_rate} KG/hr
                          </td>
                          <td className="px-6 py-4 font-mono text-sm text-slate-600">
                            {step.setup_time} hr
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex -space-x-2">
                              {[...Array(step.labor_count || 0)].map((_, i) => (
                                <div
                                  key={i}
                                  className="w-7 h-7 rounded-full bg-gradient-to-br from-violet-500 to-purple-500 border-2 border-white flex items-center justify-center text-white text-xs font-bold"
                                >
                                  {i + 1}
                                </div>
                              ))}
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <StatusBadge status={step.is_active ? 'Completed' : 'Planned'} />
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex gap-2">
                              <button className="p-2 hover:bg-slate-100 rounded-lg transition-colors">
                                <Edit2 size={14} className="text-slate-400" />
                              </button>
                              <button className="p-2 hover:bg-red-50 rounded-lg transition-colors">
                                <Trash2 size={14} className="text-red-400" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Process Timeline */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6">
                  <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-6">
                    Process Timeline
                  </h3>
                  <div className="flex items-center gap-2 overflow-x-auto pb-4">
                    {routingSteps.map((step, idx) => (
                      <div key={step.id} className="flex items-center">
                        <div className="flex flex-col items-center gap-2 min-w-[100px]">
                          <div className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-sm ${
                            idx === 0 ? 'bg-gradient-to-br from-indigo-600 to-blue-600 text-white shadow-lg' :
                            idx === routingSteps.length - 1 ? 'bg-gradient-to-br from-emerald-600 to-teal-600 text-white shadow-lg' :
                            'bg-slate-100 text-slate-600'
                          }`}>
                            {step.sequence}
                          </div>
                          <span className="text-xs font-medium text-slate-600 text-center">{step.operation}</span>
                          <span className="text-[10px] text-slate-400">{step.cycle_time}m</span>
                        </div>
                        {idx < routingSteps.length - 1 && (
                          <div className="flex-1 h-0.5 bg-slate-200 min-w-[40px] mx-2" />
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Summary Stats */}
                <div className="grid grid-cols-4 gap-4">
                  <div className="bg-gradient-to-br from-indigo-600 to-blue-600 rounded-2xl p-6 text-white">
                    <div className="text-sm font-medium opacity-90 mb-2">Total Steps</div>
                    <div className="text-3xl font-bold">{routingSteps.length}</div>
                  </div>
                  <div className="bg-gradient-to-br from-emerald-600 to-teal-600 rounded-2xl p-6 text-white">
                    <div className="text-sm font-medium opacity-90 mb-2">Total Cycle Time</div>
                    <div className="text-3xl font-bold">
                      {routingSteps.reduce((sum, s) => sum + (s.cycle_time || 0), 0)} min
                    </div>
                  </div>
                  <div className="bg-gradient-to-br from-amber-600 to-orange-600 rounded-2xl p-6 text-white">
                    <div className="text-sm font-medium opacity-90 mb-2">Setup Time</div>
                    <div className="text-3xl font-bold">
                      {routingSteps.reduce((sum, s) => sum + (s.setup_time || 0), 0).toFixed(1)} hr
                    </div>
                  </div>
                  <div className="bg-gradient-to-br from-violet-600 to-purple-600 rounded-2xl p-6 text-white">
                    <div className="text-sm font-medium opacity-90 mb-2">Labor Required</div>
                    <div className="text-3xl font-bold">
                      {routingSteps.reduce((sum, s) => sum + (s.labor_count || 0), 0)} workers
                    </div>
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </div>

      {/* Create Routing Step Modal */}
      {showCreateModal && (
        <RoutingStepModal
          bomId={selectedFG}
          workCenters={workCenters}
          machines={machines}
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => {
            setShowCreateModal(false);
            fetchRoutingSteps(selectedFG);
          }}
        />
      )}
    </div>
  );
}

function RoutingStepModal({ bomId, workCenters, machines, onClose, onSuccess }) {
  const [formData, setFormData] = useState({
    bom_id: bomId,
    sequence: 1,
    operation: '',
    work_center_id: '',
    machine_id: '',
    cycle_time: 0,
    output_rate: 0,
    setup_time: 0,
    labor_count: 1,
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await routingService.createRoutingStep(formData);
      onSuccess();
    } catch (error) {
      alert('Error creating routing step: ' + error.message);
    }
  };

  const filteredMachines = formData.work_center_id
    ? machines.filter(m => m.work_center_id === Number(formData.work_center_id))
    : machines;

  return (
    <Modal isOpen={true} onClose={onClose} title="Add Routing Step" size="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Sequence <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              value={formData.sequence}
              onChange={(e) => setFormData({ ...formData, sequence: Number(e.target.value) })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Operation <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={formData.operation}
              onChange={(e) => setFormData({ ...formData, operation: e.target.value })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
              placeholder="Extrusion"
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Work Center <span className="text-red-500">*</span>
            </label>
            <select
              value={formData.work_center_id}
              onChange={(e) => setFormData({ ...formData, work_center_id: e.target.value, machine_id: '' })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
              required
            >
              <option value="">Select Work Center</option>
              {workCenters.map(wc => (
                <option key={wc.id} value={wc.id}>{wc.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Machine</label>
            <select
              value={formData.machine_id}
              onChange={(e) => setFormData({ ...formData, machine_id: e.target.value })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
              disabled={!formData.work_center_id}
            >
              <option value="">Select Machine</option>
              {filteredMachines.map(m => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Cycle Time (min)
            </label>
            <input
              type="number"
              step="0.1"
              value={formData.cycle_time}
              onChange={(e) => setFormData({ ...formData, cycle_time: parseFloat(e.target.value) })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Output Rate (KG/hr)
            </label>
            <input
              type="number"
              step="0.1"
              value={formData.output_rate}
              onChange={(e) => setFormData({ ...formData, output_rate: parseFloat(e.target.value) })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Setup Time (hr)
            </label>
            <input
              type="number"
              step="0.1"
              value={formData.setup_time}
              onChange={(e) => setFormData({ ...formData, setup_time: parseFloat(e.target.value) })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-2">
            Labor Count
          </label>
          <input
            type="number"
            value={formData.labor_count}
            onChange={(e) => setFormData({ ...formData, labor_count: Number(e.target.value) })}
            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
          />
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
            Add Routing Step
          </button>
        </div>
      </form>
    </Modal>
  );
}
