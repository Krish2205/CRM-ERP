import { useState, useEffect } from 'react';
import { materialService } from '../services/materialService';

export function useMaterials(materialType = null) {
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchMaterials = async () => {
    try {
      setLoading(true);
      setError(null);
      console.log('Fetching materials with type:', materialType);
      
      const data = await materialService.getMaterials(materialType);
      console.log('Materials fetched:', data);
      
      setMaterials(data || []);
    } catch (err) {
      console.error('Error fetching materials:', err);
      setError(err);
      setMaterials([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMaterials();
  }, [materialType]);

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
      console.log('useMaterials hook - updating material:', id, materialData);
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