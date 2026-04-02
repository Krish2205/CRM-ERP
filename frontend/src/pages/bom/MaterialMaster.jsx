import { useState, useEffect } from 'react';
import api from '../../services/api';
import { Package, Plus, Edit2, Trash2, Search, ChevronDown, ChevronRight } from 'lucide-react';
import { useMaterials } from '../../hooks/useMaterials';
import Modal from '../../components/shared/Modal';
import StatusBadge from '../../components/shared/StatusBadge';
import { formatCurrency } from '../../utils/formatters';
import { bomService } from '../../services/bomService';

export default function MaterialMaster() {
  console.log('MaterialMaster rendering');
  const [filterType, setFilterType] = useState('ALL');
  const { materials, loading, error, createMaterial, updateMaterial, deleteMaterial, refresh } = useMaterials(filterType === 'ALL' ? null : filterType);
  
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedMaterial, setSelectedMaterial] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [editModalData, setEditModalData] = useState(null);

  const filteredMaterials = materials.filter(m =>
    m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    m.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleCreate = async (materialData) => {
  try {
    console.log('Creating material with data:', materialData);
    
    // Create material only - NO auto-BOM creation
    const materialPayload = {
      code: materialData.code,
      name: materialData.name,
      material_type: materialData.material_type,
      category: materialData.category,
      base_uom: materialData.base_uom,
      standard_cost: materialData.standard_cost,
      scrap_percent: materialData.scrap_percent,
      lead_time_days: materialData.lead_time_days,
      image_url: materialData.image_url,
      notes: materialData.notes,
      characteristic_class_id: materialData.material_type === 'FG' ? materialData.characteristic_class_id : null,
      is_configurable: materialData.material_type === 'FG',
    };
    
    console.log('Sending material payload:', materialPayload);
    
    // Create the material
    const newMaterial = await createMaterial(materialPayload);
    
    // Add characteristic values if defined
    const charValuesToSave = materialData.selectedCharacteristicValues || {};
    const charsList = materialData.characteristics || [];
    if (materialData.material_type !== 'FG' && charsList.length > 0 && newMaterial && newMaterial.id) {
      for (const char of charsList) {
        const valObj = charValuesToSave[char.id];
        if (valObj && (valObj.value_id || valObj.custom_value != null)) {
          try {
            await api.post(`/materials/${newMaterial.id}/characteristics`, {
              characteristic_id: char.id,
              value_id: valObj.value_id || null,
              custom_value: valObj.custom_value != null ? String(valObj.custom_value) : null
            });
          } catch(e) {
            console.error('Error saving characteristic', e);
          }
        }
      }
    }
    
    await refresh();
    alert('✅ Material created successfully!');
    setShowCreateModal(false);
  } catch (error) {
    console.error('Material creation error:', error);
    const errorMessage = error.response?.data?.detail 
      || error.response?.data?.message 
      || error.message 
      || 'Unknown error occurred';
    
    alert('❌ Error creating material:\n' + errorMessage);
  }
};

const handleUpdate = async (materialData) => {
  try {
    const materialPayload = {
      code: materialData.code,
      name: materialData.name,
      material_type: materialData.material_type,
      category: materialData.category,
      base_uom: materialData.base_uom,
      standard_cost: parseFloat(materialData.standard_cost) || 0,
      scrap_percent: parseFloat(materialData.scrap_percent) || 0,
      lead_time_days: parseInt(materialData.lead_time_days) || 0,
      image_url: materialData.image_url,
      notes: materialData.notes,
      characteristic_class_id: materialData.material_type === 'FG' ? materialData.characteristic_class_id : null,
      is_configurable: materialData.material_type === 'FG',
    };
    
    console.log('Updating material:', selectedMaterial.id, materialPayload);
    
    // Update the material
    await updateMaterial(selectedMaterial.id, materialPayload);

    const charValuesToSave = materialData.selectedCharacteristicValues || {};
    const charsList = materialData.characteristics || [];
    
    if (materialData.material_type !== 'FG') {
      // Find deleted ones
      const originalCharIds = (selectedMaterial.characteristic_values || []).map(cv => cv.characteristic.id);
      const newCharIds = charsList.map(c => c.id);
      const deletedIds = originalCharIds.filter(id => !newCharIds.includes(id));
      
      for (const dId of deletedIds) {
        try {
          await api.delete(`/materials/${selectedMaterial.id}/characteristics/${dId}`);
        } catch(e) {
          console.error('Error deleting characteristic', e);
        }
      }
      
      if (charsList.length > 0 && selectedMaterial.id) {
        for (const char of charsList) {
        const valObj = charValuesToSave[char.id];
        if (valObj && (valObj.value_id || valObj.custom_value != null)) {
          try {
            await api.post(`/materials/${selectedMaterial.id}/characteristics`, {
              characteristic_id: char.id,
              value_id: valObj.value_id || null,
              custom_value: valObj.custom_value != null ? String(valObj.custom_value) : null
            });
          } catch(e) {
            console.error('Error saving characteristic', e);
          }
        }
      }
      }
    }
    
    // Close modal and clear state FIRST
    setShowEditModal(false);
    setSelectedMaterial(null);
    
    // Refresh UI to fetch all the characteristic values
    await refresh();
    
    // Show success message
    alert('✅ Material updated successfully!');
    
  } catch (error) {
    console.error('Material update error:', error);
    const errorMessage = error.response?.data?.detail 
      || error.message 
      || 'Unknown error occurred';
    alert('❌ Error updating material: ' + errorMessage);
  }
};


const handleEdit = (material) => {
  console.log('Editing material:', material);
  
  // Always load fresh data from the materials array
  const freshMaterial = materials.find(m => m.id === material.id) || material;
  
  // Create safe copy of material data
  const safeData = {
    id: freshMaterial.id,
    code: freshMaterial.code || '',
    name: freshMaterial.name || '',
    material_type: freshMaterial.material_type || 'RM',
    category: freshMaterial.category || '',
    base_uom: freshMaterial.base_uom || 'KG',
    standard_cost: parseFloat(freshMaterial.standard_cost) || 0,
    scrap_percent: parseFloat(freshMaterial.scrap_percent) || 0,
    lead_time_days: parseInt(freshMaterial.lead_time_days) || 0,
    image_url: freshMaterial.image_url || '',
    notes: freshMaterial.notes || '',
    characteristic_class_id: freshMaterial.characteristic_class_id || null,
    characteristic_values: freshMaterial.characteristic_values || [],
    components: [], // Components loaded from BOM, not from material
  };
  
  console.log('Opening edit modal with data:', safeData);
  
  setSelectedMaterial(safeData);
  setShowEditModal(true);
};


  const handleDelete = async (materialId) => {
    if (!confirm('Are you sure you want to delete this material?')) return;
    
    try {
      await deleteMaterial(materialId);
    } catch (error) {
      alert('Error deleting material: ' + error.message);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 flex items-center justify-center shadow-lg">
              <Package size={24} className="text-white" />
            </div>
            <div>
              <h1 className="text-4xl font-bold text-slate-900">Material Master</h1>
              <p className="text-slate-500 text-sm">Manage raw materials, semi-finished & finished goods</p>
            </div>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all flex items-center gap-2"
          >
            <Plus size={16} /> New Material
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-4 gap-4">
          <StatCard label="Total Materials" value={materials.length} color="indigo" />
          <StatCard 
            label="Raw Materials" 
            value={materials.filter(m => m.material_type === 'RM').length} 
            color="slate" 
          />
          <StatCard 
            label="Semi-Finished" 
            value={materials.filter(m => m.material_type === 'SF').length} 
            color="blue" 
          />
          <StatCard 
            label="Finished Goods" 
            value={materials.filter(m => m.material_type === 'FG').length} 
            color="emerald" 
          />
        </div>

        {/* Filter & Search */}
        <div className="flex gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-2 flex gap-2">
            {['ALL', 'RM', 'SF', 'FG'].map((type) => (
              <button
                key={type}
                onClick={() => setFilterType(type)}
                className={`px-4 py-2 rounded-xl font-semibold transition-all ${
                  filterType === type
                    ? 'bg-indigo-600 text-white shadow-lg'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                {type === 'ALL' ? 'All' : 
                 type === 'RM' ? 'Raw Materials' :
                 type === 'SF' ? 'Semi-Finished' : 'Finished Goods'}
              </button>
            ))}
          </div>

          <div className="flex-1 relative">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search materials..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
          </div>
        </div>

        {/* Materials Table with Hierarchy */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          {loading ? (
            <div className="p-16 text-center text-slate-500">
              <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              Loading materials...
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredMaterials.length === 0 ? (
                <div className="p-8 text-center text-slate-500">No materials found</div>
              ) : (
                filteredMaterials.map((material) => (
                  <MaterialRow
                    key={material.id}
                    material={material}
                    allMaterials={materials}
                    onEdit={(m) => {
                      setSelectedMaterial(m);
                      setShowEditModal(true);
                    }}
                    onDelete={handleDelete}
                  />
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <MaterialFormModal
          title="Create New Material"
          allMaterials={materials}
          onSubmit={handleCreate}
          onClose={() => setShowCreateModal(false)}
        />
      )}

      {/* Edit Modal */}
      {showEditModal && selectedMaterial && (
        <MaterialFormModal
          title="Edit Material"
          initialData={selectedMaterial}
          allMaterials={materials}
          onSubmit={handleUpdate}
          onClose={() => {
            setShowEditModal(false);
            setSelectedMaterial(null);
          }}
        />
      )}
    </div>
  );
}

function MaterialRow({ material, allMaterials, onEdit, onDelete }) {
  // Safety check
  if (!material) return null;

  return (
    <div className="flex items-center hover:bg-slate-50 transition-colors border-b border-slate-100 last:border-0">
      <div className="flex-1 grid grid-cols-10 gap-4 px-6 py-4 items-center">
        <div className="font-mono font-semibold text-indigo-600">
          {material.code}
        </div>
        <div className="col-span-2 font-semibold text-slate-900">
          {material.name}
        </div>
        <div>
          <StatusBadge status={material.material_type} />
        </div>
        <div className="text-slate-600 text-sm">
          {material.category || '—'}
        </div>
        <div className="text-slate-600">{material.base_uom}</div>
        <div className="font-mono font-bold text-emerald-600">
          {formatCurrency(material.standard_cost)}
        </div>
        
        {/* Characteristics Info Field */}
        <div className="col-span-2 text-xs">
          {material.material_type === 'FG' ? (
            material.characteristic_class_id ? (
              <span className="inline-flex items-center bg-indigo-50 text-indigo-700 px-2 py-1 rounded font-medium border border-indigo-100">
                Class #{material.characteristic_class_id}
              </span>
            ) : (
              <span className="text-slate-400 italic">No Class</span>
            )
          ) : (
            <div className="flex flex-wrap gap-1 max-h-12 overflow-y-auto">
              {material.characteristic_values?.length > 0 ? (
                material.characteristic_values.map(cv => (
                  <span key={cv.id} className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded border border-slate-200">
                    {cv.characteristic.name}: <span className="font-semibold">{cv.value ? cv.value.value : (cv.custom_value || '—')}</span>
                  </span>
                ))
              ) : (
                <span className="text-slate-400 italic">No characteristics</span>
              )}
            </div>
          )}
        </div>

        <div className="flex gap-2 justify-end pr-4">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit(material);
            }}
            className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
            title="Edit material"
          >
            <Edit2 size={14} className="text-slate-400" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete(material.id);
            }}
            className="p-2 hover:bg-red-50 rounded-lg transition-colors"
            title="Delete material"
          >
            <Trash2 size={14} className="text-red-400" />
          </button>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, color }) {
  const colorClasses = {
    indigo: 'from-indigo-600 to-blue-600',
    slate: 'from-slate-600 to-slate-700',
    blue: 'from-blue-600 to-indigo-600',
    emerald: 'from-emerald-600 to-teal-600',
  };

  return (
    <div className={`bg-gradient-to-br ${colorClasses[color]} rounded-2xl p-6 text-white shadow-lg`}>
      <div className="text-sm font-medium opacity-90 mb-2">{label}</div>
      <div className="text-3xl font-bold">{value}</div>
    </div>
  );
}

function MaterialFormModal({ title, initialData, allMaterials, onSubmit, onClose }) {
  const [formData, setFormData] = useState({
    code: initialData?.code || '',
    name: initialData?.name || '',
    material_type: initialData?.material_type || 'RM',
    category: initialData?.category || '',
    base_uom: initialData?.base_uom || 'KG',
    standard_cost: initialData?.standard_cost || 0,
    scrap_percent: initialData?.scrap_percent || 0,
    lead_time_days: initialData?.lead_time_days || 0,
    image_url: initialData?.image_url || '',
    notes: initialData?.notes || '',
    components: initialData?.components || [],
    characteristic_class_id: initialData?.characteristic_class_id || null,
  });

  const [characteristicClasses, setCharacteristicClasses] = useState([]);
  const [allCharacteristics, setAllCharacteristics] = useState([]);
  const [characteristics, setCharacteristics] = useState([]); 
  const [selectedCharacteristicValues, setSelectedCharacteristicValues] = useState({});

  useEffect(() => {
    const fetchDropdowns = async () => {
      try {
        const [clsRes, charRes] = await Promise.all([
          api.get(`/config/characteristic-classes`),
          api.get(`/config/characteristics`)
        ]);
        setCharacteristicClasses(clsRes.data || []);
        
        const allChars = charRes.data || [];
        setAllCharacteristics(allChars);
        
        // If editing RM/SF, initialize the characteristics from initialData mapped with fetched full models
        if (initialData?.characteristic_values && initialData?.material_type !== 'FG') {
          const loadedChars = [];
          const loadedVals = {};
          
          initialData.characteristic_values.forEach(cv => {
            const fullChar = allChars.find(c => c.id === cv.characteristic.id);
            if (fullChar) {
              loadedChars.push(fullChar);
              loadedVals[fullChar.id] = {
                value_id: cv.value?.id || null,
                custom_value: cv.custom_value
              };
            }
          });
          
          setCharacteristics(loadedChars);
          setSelectedCharacteristicValues(loadedVals);
        }
      } catch(e) {
        console.error('Failed to load characteristic configs', e);
      }
    };
    fetchDropdowns();
  }, []);

  useEffect(() => {
    const fetchClassCharacteristics = async () => {
      if (formData.material_type !== 'FG' || !formData.characteristic_class_id) {
        if (formData.material_type === 'FG') {
          setCharacteristics([]);
          setSelectedCharacteristicValues({});
        }
        return;
      }
      try {
        const res = await api.get(`/config/characteristic-classes/${formData.characteristic_class_id}/characteristics`);
        setCharacteristics(res.data || []);
        const initialValues = {};
        res.data?.forEach(char => {
          initialValues[char.id] = null;
        });
        setSelectedCharacteristicValues(initialValues);
      } catch (err) {
        console.error('Failed to load class characteristics:', err);
      }
    };
    fetchClassCharacteristics();
  }, [formData.characteristic_class_id, formData.material_type]);

  const addIndividualCharacteristic = (charId) => {
    if (!charId) return;
    const char = allCharacteristics.find(c => c.id === Number(charId));
    if (char && !characteristics.find(c => c.id === char.id)) {
      setCharacteristics([...characteristics, char]);
      setSelectedCharacteristicValues({
        ...selectedCharacteristicValues,
        [char.id]: null
      });
    }
  };

  const removeCharacteristic = (charId) => {
    setCharacteristics(characteristics.filter(c => c.id !== charId));
    const newVals = { ...selectedCharacteristicValues };
    delete newVals[charId];
    setSelectedCharacteristicValues(newVals);
  };

  const handleCharChange = (charId, value, isCustom = false) => {
    setSelectedCharacteristicValues({
      ...selectedCharacteristicValues,
      [charId]: isCustom ? { custom_value: value } : { value_id: value ? Number(value) : null }
    });
  };

  const [showComponentSelector, setShowComponentSelector] = useState(false);

  // Get available components based on material type
  const availableComponents = allMaterials.filter(m => {
    // FG can only use SF
    if (formData.material_type === 'FG') {
      return m.material_type === 'SF';
    }
    // SF can use RM OR other SF (multi-level allowed)
    else if (formData.material_type === 'SF') {
      return m.material_type === 'RM' || m.material_type === 'SF';
    }
    // RM cannot have components
    return false;
  });

  const addComponent = (component) => {
    // Prevent adding self as component
    if (initialData && component.id === initialData.id) {
      alert('Cannot add material as its own component!');
      return;
    }
    
    if (!formData.components.find(c => c.id === component.id)) {
      setFormData({
        ...formData,
        components: [...formData.components, { ...component, quantity: 1, uom: component.base_uom }]
      });
    }
  };

  const removeComponent = (componentId) => {
    setFormData({
      ...formData,
      components: formData.components.filter(c => c.id !== componentId)
    });
  };

  const updateComponentQty = (componentId, quantity) => {
    setFormData({
      ...formData,
      components: formData.components.map(c =>
        c.id === componentId ? { ...c, quantity: parseFloat(quantity) } : c
      )
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit({
      ...formData,
      selectedCharacteristicValues,
      characteristics
    });
  };

  // Get component type label
  const getComponentTypeLabel = () => {
    if (formData.material_type === 'FG') {
      return 'Semi-Finished Materials';
    } else if (formData.material_type === 'SF') {
      return 'Raw Materials or Semi-Finished Materials';
    }
    return 'Components';
  };

  return (
    <Modal isOpen={true} onClose={onClose} title={title} size="xl">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Basic Info */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Material Code <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={formData.code}
              onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
              placeholder="RM-001, SF-FILM-001, FG-BAG-001"
              required
              disabled={!!initialData}
              pattern="[A-Za-z0-9\-_.]+"
              title="Use letters, numbers, hyphens (-), underscores (_), or dots (.)"
            />
            <p className="text-xs text-slate-500 mt-1">
              ✓ Valid: RM-001, SF-FILM-001, FG-BAG-001
            </p>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Material Type <span className="text-red-500">*</span>
            </label>
            <select
              value={formData.material_type}
              onChange={(e) => setFormData({ ...formData, material_type: e.target.value, components: [] })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
              required
            >
              <option value="RM">Raw Material</option>
              <option value="SF">Semi-Finished</option>
              <option value="FG">Finished Good</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-2">
            Material Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            placeholder="PP Homopolymer, BOPP Film, Laminated Bag"
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Category</label>
            <input
              type="text"
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
              placeholder="Polymers, Films, Bags"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Base UOM <span className="text-red-500">*</span>
            </label>
            <select
              value={formData.base_uom}
              onChange={(e) => setFormData({ ...formData, base_uom: e.target.value })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
              required
            >
              <option value="KG">KG</option>
              <option value="Meter">Meter</option>
              <option value="NOS">NOS</option>
              <option value="Liter">Liter</option>
              <option value="MT">MT</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Standard Cost (₹)</label>
            <input
              type="number"
              step="0.01"
              value={formData.standard_cost}
              onChange={(e) => setFormData({ ...formData, standard_cost: parseFloat(e.target.value) })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Scrap %</label>
            <input
              type="number"
              step="0.1"
              value={formData.scrap_percent}
              onChange={(e) => setFormData({ ...formData, scrap_percent: parseFloat(e.target.value) })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Lead Time (days)</label>
            <input
              type="number"
              value={formData.lead_time_days}
              onChange={(e) => setFormData({ ...formData, lead_time_days: parseInt(e.target.value) })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Components Section - Only for SF and FG */}
        {(formData.material_type === 'SF' || formData.material_type === 'FG') && (
          <div className="border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between mb-3">
              <div>
                <label className="text-sm font-semibold text-slate-700 uppercase tracking-wider">
                  Components Required
                </label>
                <p className="text-xs text-slate-500 mt-1">
                  {formData.material_type === 'FG' ? 
                    'Select Semi-Finished materials' : 
                    'Select Raw Materials or other Semi-Finished materials'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowComponentSelector(true)}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
              >
                <Plus size={14} /> Add Component
              </button>
            </div>

            {formData.components.length === 0 ? (
              <div className="bg-slate-50 rounded-xl p-6 text-center text-sm text-slate-500">
                No components added yet. Click "Add Component" to select materials.
              </div>
            ) : (
              <div className="space-y-2">
                {formData.components.map((comp) => (
                  <div key={comp.id} className="flex items-center gap-3 bg-slate-50 p-3 rounded-xl">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">{comp.name}</span>
                        <StatusBadge status={comp.material_type} />
                      </div>
                      <div className="text-xs text-slate-500">{comp.code}</div>
                    </div>
                    <input
                      type="number"
                      step="0.001"
                      value={comp.quantity}
                      onChange={(e) => updateComponentQty(comp.id, e.target.value)}
                      className="w-24 px-3 py-2 border border-slate-300 rounded-lg text-sm"
                      placeholder="Qty"
                    />
                    <span className="text-sm text-slate-600">{comp.uom}</span>
                    <button
                      type="button"
                      onClick={() => removeComponent(comp.id)}
                      className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Component Selector Modal */}
            {showComponentSelector && (
              <Modal isOpen={true} onClose={() => setShowComponentSelector(false)} title={`Select ${getComponentTypeLabel()}`} size="md">
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {availableComponents.length === 0 ? (
                    <p className="text-center text-slate-500 py-8">
                      No materials available. Create {getComponentTypeLabel()} first.
                    </p>
                  ) : (
                    availableComponents.map((mat) => (
                      <button
                        key={mat.id}
                        type="button"
                        onClick={() => {
                          addComponent(mat);
                          setShowComponentSelector(false);
                        }}
                        className="w-full flex items-center justify-between p-3 border border-slate-200 rounded-xl hover:bg-indigo-50 hover:border-indigo-300 transition-colors text-left disabled:opacity-50 disabled:cursor-not-allowed"
                        disabled={formData.components.find(c => c.id === mat.id) || (initialData && mat.id === initialData.id)}
                      >
                        <div>
                          <div className="font-semibold text-slate-900">{mat.name}</div>
                          <div className="text-xs text-slate-500">{mat.code}</div>
                        </div>
                        <StatusBadge status={mat.material_type} />
                      </button>
                    ))
                  )}
                </div>
              </Modal>
            )}
          </div>
        )}

        {/* Characteristics Section */}
        <div className="border-t border-slate-200 pt-4">
          <label className="text-sm font-semibold text-slate-700 uppercase tracking-wider mb-3 block">
            Characteristics Configuration
          </label>
          
          {formData.material_type === 'FG' ? (
            <div className="mb-4">
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Characteristic Class <span className="text-red-500">*</span>
              </label>
              <select 
                value={formData.characteristic_class_id || ""}
                onChange={e => setFormData({ ...formData, characteristic_class_id: e.target.value ? Number(e.target.value) : null })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                required
              >
                <option value="">Select a characteristic class...</option>
                {characteristicClasses.map(klass => (
                  <option key={klass.id} value={klass.id}>
                    {klass.name} ({klass.code})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="mb-4 bg-slate-50 border border-slate-200 rounded-lg p-4">
              <p className="text-sm font-bold text-slate-700 mb-2">Associate Characteristics</p>
              <div className="flex gap-2">
                <select 
                  onChange={(e) => { addIndividualCharacteristic(e.target.value); e.target.value = ""; }}
                  className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
                  defaultValue=""
                >
                  <option value="" disabled>+ Pick a characteristic to add...</option>
                  {allCharacteristics.filter(c => !characteristics.find(sc => sc.id === c.id)).map(char => (
                    <option key={char.id} value={char.id}>{char.name} ({char.data_type})</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {formData.material_type !== 'FG' && characteristics.length > 0 && (
            <div className="mt-4 p-3 bg-indigo-50 border border-indigo-200 rounded-lg">
              <p className="text-xs font-semibold text-indigo-900 mb-3">Characteristic Values</p>
              
              {characteristics.length > 0 ? (
                <div className="space-y-3">
                  {characteristics.map(char => (
                    <div key={char.id}>
                      <label className="text-xs font-medium text-slate-700 block mb-1">{char.name}</label>
                      {char.data_type === 'ENUM' || (char.data_type === 'STRING' && char.values && char.values.length > 0) ? (
                        <select
                          value={selectedCharacteristicValues[char.id]?.value_id || ""}
                          onChange={e => handleCharChange(char.id, e.target.value, false)}
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                        >
                          <option value="">Select {char.name}...</option>
                          {char.values?.map(value => (
                            <option key={value.id} value={value.id}>{value.value}</option>
                          ))}
                        </select>
                      ) : char.data_type === 'BOOLEAN' ? (
                        <div className="flex items-center mt-2">
                          <input
                            type="checkbox"
                            checked={selectedCharacteristicValues[char.id]?.custom_value === 'true'}
                            onChange={e => handleCharChange(char.id, e.target.checked ? 'true' : 'false', true)}
                            className="w-4 h-4 rounded border-slate-300 text-indigo-600"
                          />
                          <span className="ml-2 text-sm text-slate-600">Yes</span>
                        </div>
                      ) : (
                        <input
                          type={char.data_type === 'NUMBER' ? "number" : "text"}
                          value={selectedCharacteristicValues[char.id]?.custom_value || ""}
                          onChange={e => handleCharChange(char.id, e.target.value, true)}
                          placeholder={`Enter ${char.name}...`}
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                        />
                      )}
                      {formData.material_type !== 'FG' && (
                        <button 
                          type="button" 
                          onClick={() => removeCharacteristic(char.id)}
                          className="text-xs text-red-500 hover:text-red-700 font-semibold mt-1"
                        >
                          Remove Characteristic
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">No characteristics found</p>
              )}
            </div>
          )}
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-2">Notes</label>
          <textarea
            rows={2}
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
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
            {initialData ? 'Update Material' : 'Create Material'}
          </button>
        </div>
      </form>
    </Modal>
  );
}