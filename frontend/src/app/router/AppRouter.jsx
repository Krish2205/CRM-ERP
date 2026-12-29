import { Suspense, lazy, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { BOMProvider } from '@/features/manufacturing/bom/state/BOMProvider.jsx';
import { AuthProvider, useAuth } from '@/features/auth/state/AuthProvider.jsx';
import RouteErrorBoundary from '@/shared/ui/feedback/RouteErrorBoundary.jsx';

const DashboardLayout = lazy(() => import('@/app/layouts/DashboardLayout.jsx'));

const LoginPage = lazy(() => import('@/features/auth/pages/LoginPage.jsx'));
const SSOCallbackPage = lazy(() => import('@/features/auth/pages/SSOCallbackPage.jsx'));
const AccessDeniedPage = lazy(() => import('@/features/auth/pages/AccessDeniedPage.jsx'));
const SecurityCenterPage = lazy(() => import('@/features/auth/pages/SecurityCenterPage.jsx'));
const FirstLoginPasswordChangePage = lazy(() => import('@/features/auth/pages/FirstLoginPasswordChangePage.jsx'));
const DashboardPage = lazy(() => import('@/features/crm/dashboard/pages/DashboardPage.jsx'));
const HomePage = lazy(() => import('@/features/crm/home/pages/HomePage.jsx'));
const LeadsPage = lazy(() => import('@/features/crm/leads/pages/LeadsPage.jsx'));
const CampaignsPage = lazy(() => import('@/features/crm/campaigns/pages/CampaignsPage.jsx'));
const QuotationsPage = lazy(() => import('@/features/crm/quotations/pages/QuotationsPage.jsx'));
const InvoicesPage = lazy(() => import('@/features/crm/invoices/pages/InvoicesPage.jsx'));
const SalesOrdersPage = lazy(() => import('@/features/crm/sales-orders/pages/SalesOrdersPage.jsx'));

const MaterialMasterPage = lazy(() => import('@/features/manufacturing/materials/pages/MaterialMasterPage.jsx'));
const InventoryPage = lazy(() => import('@/features/manufacturing/inventory/pages/InventoryPage.jsx'));
const ProcurementPage = lazy(() => import('@/features/procurement/pages/ProcurementPage.jsx'));
const BOMManagementPage = lazy(() => import('@/features/manufacturing/bom/pages/BOMManagementPage.jsx'));
const BOMDetailsPage = lazy(() => import('@/features/manufacturing/bom/pages/BOMDetailsPage.jsx'));

const ConfigurationMasterPage = lazy(() => import('@/features/admin/configuration/pages/ConfigurationMasterPage.jsx'));


function ProtectedRoute({ children, requiredPermission = null }) {
  const { hasPermission, isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (!isAuthenticated()) {
    return <Navigate to="/login" replace />;
  }

  if (user?.must_change_password && location.pathname !== '/first-login-password') {
    return <Navigate to="/first-login-password" replace />;
  }

  if (!user?.must_change_password && location.pathname === '/first-login-password') {
    return <Navigate to="/" replace />;
  }

  if (requiredPermission && !hasPermission(requiredPermission)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children;
}

function RouteLoadingFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-slate-500">Loading workspace...</p>
      </div>
    </div>
  );
}

function AppRoutes() {
  const { workspaceSettings } = useAuth();

  useEffect(() => {
    document.documentElement.lang = workspaceSettings?.locale || 'en-IN';
  }, [workspaceSettings?.locale]);

  const withBoundary = (element) => (
    <RouteErrorBoundary>{element}</RouteErrorBoundary>
  );

  return (
      <BOMProvider>
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            <Route path="/login" element={withBoundary(<LoginPage />)} />
            <Route path="/auth/sso/callback" element={withBoundary(<SSOCallbackPage />)} />
            <Route path="/first-login-password" element={
              <ProtectedRoute>
                {withBoundary(<FirstLoginPasswordChangePage />)}
              </ProtectedRoute>
            } />
            <Route path="/" element={
              <ProtectedRoute>
                {withBoundary(<DashboardLayout />)}
              </ProtectedRoute>
            }>
              <Route index element={<ProtectedRoute requiredPermission="dashboard:read">{withBoundary(<DashboardPage />)}</ProtectedRoute>} />
              <Route path="home" element={<ProtectedRoute requiredPermission="dashboard:read">{withBoundary(<HomePage />)}</ProtectedRoute>} />
              <Route path="security" element={<ProtectedRoute requiredPermission="dashboard:read">{withBoundary(<SecurityCenterPage />)}</ProtectedRoute>} />
              <Route path="unauthorized" element={withBoundary(<AccessDeniedPage />)} />
              <Route path="leads" element={<ProtectedRoute requiredPermission="leads:read">{withBoundary(<LeadsPage />)}</ProtectedRoute>} />
              <Route path="campaigns" element={<ProtectedRoute requiredPermission="campaigns:read">{withBoundary(<CampaignsPage />)}</ProtectedRoute>} />
              <Route path="quotations" element={<ProtectedRoute requiredPermission="quotations:read">{withBoundary(<QuotationsPage />)}</ProtectedRoute>} />
              <Route path="sales-orders" element={<ProtectedRoute requiredPermission="quotations:read">{withBoundary(<SalesOrdersPage />)}</ProtectedRoute>} />
              <Route path="invoices" element={<ProtectedRoute requiredPermission="invoices:read">{withBoundary(<InvoicesPage />)}</ProtectedRoute>} />

              {/* BOM/ERP Routes */}
              <Route path="materials" element={<ProtectedRoute requiredPermission="materials:read">{withBoundary(<MaterialMasterPage />)}</ProtectedRoute>} />
              <Route path="inventory" element={<ProtectedRoute requiredPermission="materials:read">{withBoundary(<InventoryPage />)}</ProtectedRoute>} />
              <Route path="procurement" element={<ProtectedRoute requiredPermission="materials:read">{withBoundary(<ProcurementPage />)}</ProtectedRoute>} />
              <Route path="bom" element={<ProtectedRoute requiredPermission="bom:read">{withBoundary(<BOMManagementPage />)}</ProtectedRoute>} />
              <Route path="bom/:id" element={<ProtectedRoute requiredPermission="bom:read">{withBoundary(<BOMDetailsPage />)}</ProtectedRoute>} />

              {/* Admin Routes */}
              <Route path="admin/config" element={<ProtectedRoute requiredPermission="config:read">{withBoundary(<ConfigurationMasterPage />)}</ProtectedRoute>} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BOMProvider>
  );
}

function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}

export default App;
