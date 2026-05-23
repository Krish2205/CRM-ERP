/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState } from 'react';

const BOMContext = createContext();

export function BOMProvider({ children }) {
  const [activeBOM, setActiveBOM] = useState(null);
  const [materials, setMaterials] = useState([]);
  const [finishedGoods, setFinishedGoods] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedTab, setSelectedTab] = useState('components');
  const [simulationDrawerOpen, setSimulationDrawerOpen] = useState(false);

  const value = {
    activeBOM,
    setActiveBOM,
    materials,
    setMaterials,
    finishedGoods,
    setFinishedGoods,
    loading,
    setLoading,
    error,
    setError,
    selectedTab,
    setSelectedTab,
    simulationDrawerOpen,
    setSimulationDrawerOpen,
  };

  return <BOMContext.Provider value={value}>{children}</BOMContext.Provider>;
}

export const useBOM = () => {
  const context = useContext(BOMContext);
  if (!context) {
    throw new Error('useBOM must be used within BOMProvider');
  }
  return context;
};
