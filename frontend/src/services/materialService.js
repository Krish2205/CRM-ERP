import api from './api';

export const materialService = {
  async getMaterials(materialType = null, includeInactive = true) {
    const params = {
      ...(materialType && { material_type: materialType }),
      include_inactive: includeInactive
    };
    const response = await api.get('/materials', { params });
    return response.data;
  },

  async createMaterial(materialData) {
    // IMPORTANT: Do NOT include components here
    // Components are only for BOM creation
    const cleanData = {
      code: String(materialData.code).trim().toUpperCase(),
      name: String(materialData.name).trim(),
      material_type: String(materialData.material_type),
      category: materialData.category ? String(materialData.category).trim() : null,
      base_uom: String(materialData.base_uom).toUpperCase(),
      standard_cost: parseFloat(materialData.standard_cost) || 0,
      scrap_percent: parseFloat(materialData.scrap_percent) || 0,
      lead_time_days: parseInt(materialData.lead_time_days) || 0,
      image_url: materialData.image_url || null,
      notes: materialData.notes || null,
      characteristic_class_id: materialData.characteristic_class_id || null,
      is_configurable: materialData.is_configurable || false,
      characteristic: materialData.characteristic || null,
      characteristic_value: materialData.characteristic_value || null,
    };

    console.log('Material service - sending:', cleanData);
    
    const response = await api.post('/materials', cleanData);
    return response.data;
  },

 async updateMaterial(id, materialData) {
    const cleanData = {
      code: String(materialData.code).trim().toUpperCase(),
      name: String(materialData.name).trim(),
      material_type: String(materialData.material_type),
      category: materialData.category ? String(materialData.category).trim() : null,
      base_uom: String(materialData.base_uom).toUpperCase(),
      standard_cost: parseFloat(materialData.standard_cost) || 0,
      scrap_percent: parseFloat(materialData.scrap_percent) || 0,
      lead_time_days: parseInt(materialData.lead_time_days) || 0,
      image_url: materialData.image_url || null,
      notes: materialData.notes || null,
      characteristic_class_id: materialData.characteristic_class_id || null,
      is_configurable: materialData.is_configurable || false,
      characteristic: materialData.characteristic || null,
      characteristic_value: materialData.characteristic_value || null,
    };

    console.log('Material service - updating:', id, cleanData);

    const response = await api.put(`/materials/${id}`, cleanData);
    return response.data;
  },

  async deleteMaterial(id, permanent = false) {
    const response = await api.delete(`/materials/${id}`, { params: { permanent } });
    return response.data;
  },

  async restoreMaterial(id) {
    const response = await api.patch(`/materials/${id}/restore`);
    return response.data;
  },
};