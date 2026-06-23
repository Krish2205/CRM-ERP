import { useState, useEffect, useCallback } from 'react';
import { materialService } from '@/features/manufacturing/materials/api/materialApi.js';

export function useMaterials(materialType = null) {
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchMaterials = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      const data = await materialService.getMaterials(materialType);
      
      setMaterials(data || []);
    } catch (err) {
      console.error('Error fetching materials:', err);
      setError(err);
      setMaterials([]);
    } finally {
      setLoading(false);
    }
  }, [materialType]);

  useEffect(() => {
    fetchMaterials();
  }, [fetchMaterials]);

  const createMaterial = async (materialData) => {
    try {
      const newMaterial = await materialService.createMaterial(materialData);
      await fetchMaterials();
      return newMaterial;
    } catch (err) {
      console.error('Error creating material:', err);
      throw err;
    }
  };

  const updateMaterial = async (id, materialData) => {
    try {
      const updated = await materialService.updateMaterial(id, materialData);
      await fetchMaterials();
      return updated;
    } catch (err) {
      console.error('Error updating material:', err);
      throw err;
    }
  };
  const deleteMaterial = async (id, permanent = false) => {
    try {
      await materialService.deleteMaterial(id, permanent);
      await fetchMaterials();
    } catch (err) {
      console.error('Error deleting material:', err);
      throw err;
    }
  };

  const restoreMaterial = async (id) => {
    try {
      await materialService.restoreMaterial(id);
      await fetchMaterials();
    } catch (err) {
      console.error('Error restoring material:', err);
      throw err;
    }
  };

  return {
    materials,
    loading,
    error,
    createMaterial,
    updateMaterial,
    deleteMaterial,
    restoreMaterial,
    refresh: fetchMaterials,
  };
}
