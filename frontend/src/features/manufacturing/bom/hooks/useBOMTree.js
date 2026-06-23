import { useState, useEffect } from 'react';
import { bomService } from '@/features/manufacturing/bom/api/bomApi.js';

export function useBOMTree(materialId) {
  const [bomTree, setBomTree] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchBOMTree = async () => {
      if (!materialId) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);
        console.log('Fetching BOM tree for material:', materialId);
        
        const data = await bomService.getBOMTree(materialId);
        console.log('BOM tree fetched:', data);
        
        setBomTree(data);
      } catch (err) {
        console.error('Error fetching BOM tree:', err);
        setError(err);
        setBomTree(null);
      } finally {
        setLoading(false);
      }
    };

    fetchBOMTree();
  }, [materialId]);

  return { bomTree, loading, error };
}