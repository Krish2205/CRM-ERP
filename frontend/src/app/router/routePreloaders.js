const routeImporters = {
  '/': () => import('@/features/crm/dashboard/pages/DashboardPage.jsx'),
  '/home': () => import('@/features/crm/home/pages/HomePage.jsx'),
  '/leads': () => import('@/features/crm/leads/pages/LeadsPage.jsx'),
  '/campaigns': () => import('@/features/crm/campaigns/pages/CampaignsPage.jsx'),
  '/quotations': () => import('@/features/crm/quotations/pages/QuotationsPage.jsx'),
  '/invoices': () => import('@/features/crm/invoices/pages/InvoicesPage.jsx'),
  '/security': () => import('@/features/auth/pages/SecurityCenterPage.jsx'),
  '/materials': () => import('@/features/manufacturing/materials/pages/MaterialMasterPage.jsx'),
  '/bom': () => import('@/features/manufacturing/bom/pages/BOMManagementPage.jsx'),
  '/admin/config': () => import('@/features/admin/configuration/pages/ConfigurationMasterPage.jsx'),
};

const warmedRoutes = new Set();

export function preloadRoute(routePath) {
  const importer = routeImporters[routePath];
  if (!importer || warmedRoutes.has(routePath)) {
    return;
  }

  warmedRoutes.add(routePath);
  importer().catch(() => {
    warmedRoutes.delete(routePath);
  });
}
