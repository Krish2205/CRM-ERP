import { useState, useEffect } from 'react';
import { materialService } from '../services/materialService';

export function useMaterials(type = null) {
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchMaterials();
  }, [type]);

  const fetchMaterials = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await materialService.getMaterials(type);
      setMaterials(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const createMaterial = async (materialData) => {
    const newMaterial = await materialService.createMaterial(materialData);
    setMaterials([...materials, newMaterial]);
    return newMaterial;
  };

  const updateMaterial = async (materialId, updates) => {
    const updated = await materialService.updateMaterial(materialId, updates);
    setMaterials(materials.map(m => m.id === materialId ? updated : m));
    return updated;
  };

  const deleteMaterial = async (materialId) => {
    await materialService.deleteMaterial(materialId);
    setMaterials(materials.filter(m => m.id !== materialId));
  };

  return {
    materials,
    loading,
    error,
    refresh: fetchMaterials,
    createMaterial,
    updateMaterial,
    deleteMaterial,
  };
}