import { useState } from 'react';
import { costingService } from '../services/costingService';

export function useCostSimulation(bomId) {
  const [simulating, setSimulating] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const simulate = async (simulationParams) => {
    try {
      setSimulating(true);
      setError(null);
      const data = await costingService.simulateCost(bomId, simulationParams);
      setResult(data);
      return data;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setSimulating(false);
    }
  };

  const reset = () => {
    setResult(null);
    setError(null);
  };

  return { simulating, result, error, simulate, reset };
}