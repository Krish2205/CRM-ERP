import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { BOMProvider } from './context/BOMContext';
import { AuthProvider } from './context/AuthContext'; // Import AuthProvider
import DashboardLayout from './layouts/DashboardLayout';

// Existing pages
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Home from './pages/Home';
import Leads from './pages/Leads';
import Campaigns from './pages/Campaigns';
import Campaigns2 from './pages/Campaigns2';
import Quotations from './pages/Quotations';
import Invoices from './pages/invoices';

// BOM/ERP Pages
import MaterialMaster from './pages/bom/MaterialMaster';
import BOMManagement from './pages/bom/BOMManagement';
import BOMManagementSimple from './pages/bom/BOMManagementSimple';
import BOMDetails from './pages/bom/BOMDetails';
import ProductionRouting from './pages/bom/ProductionRouting';
import CostingAnalysis from './pages/bom/CostingAnalysis';
import ProductionOrders from './pages/bom/ProductionOrders';

// Admin Pages
import CharacteristicsManager from './pages/admin/CharacteristicsManager';
import CharacteristicClassManager from './pages/admin/CharacteristicClassManager';


function ProtectedRoute({ children }) {
  const token = localStorage.getItem('auth_token');
  return token ? children : <Navigate to="/login" replace />;
}

function App() {
  return (
    <AuthProvider>
      <BOMProvider>
        {/* REMOVED <BrowserRouter> - it's in main.jsx instead */}
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={
              <DashboardLayout />
          }>
            <Route index element={<Dashboard />} />
            <Route path="home" element={<Home />} />
            <Route path="leads" element={<Leads />} />
            <Route path="campaigns" element={<Campaigns />} />
            <Route path="campaigns2" element={<Campaigns2 />} />
            <Route path="quotations" element={<Quotations />} />
            <Route path="invoices" element={<Invoices />} />
            
            {/* BOM/ERP Routes */}
            <Route path="materials" element={<MaterialMaster />} />
            <Route path="bom" element={<BOMManagementSimple />} />
            <Route path="bom-old" element={<BOMManagement />} />
            <Route path="bom/:id" element={<BOMDetails />} />
            <Route path="routing" element={<ProductionRouting />} />
            <Route path="costing" element={<CostingAnalysis />} />
            <Route path="production" element={<ProductionOrders />} />
            
            {/* Admin Routes */}
            <Route path="admin/characteristics" element={<CharacteristicsManager />} />
            <Route path="admin/characteristic-classes" element={<CharacteristicClassManager />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        {/* REMOVED </BrowserRouter> */}
      </BOMProvider>
    </AuthProvider>
  );
}

export default App;