import { useState, useEffect } from 'react';
import { bomService } from '../services/bomService';

export function useBOMTree(materialId) {
  const [bomTree, setBomTree] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!materialId) {
      setLoading(false);
      return;
    }

    fetchBOMTree();
  }, [materialId]);

  const fetchBOMTree = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await bomService.getBOMTree(materialId);
      setBomTree(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const refresh = () => {
    fetchBOMTree();
  };

  return { bomTree, loading, error, refresh };
}