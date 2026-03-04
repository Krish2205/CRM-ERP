import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./context/AuthContext";

import Login           from "./pages/Login";
import DashboardLayout from "./layouts/DashboardLayout";
import Dashboard       from "./pages/Dashboard";
import Leads           from "./pages/Leads";
import Campaigns       from "./pages/Campaigns";
import Quotations      from "./pages/Quotations";
import Invoices        from "./pages/Invoices";
import FinishedGoods   from "./pages/Finishedgoods";

/* ── Guard: redirect to /login if not authenticated ── */
function PrivateRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return isAuthenticated ? children : <Navigate to="/login" replace />;
}

/* ── Guard: redirect to / if already logged in ── */
function PublicRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return null;
  return isAuthenticated ? <Navigate to="/" replace /> : children;
}

export default function App() {
  return (
    <Routes>
      {/* Public */}
      <Route
        path="/login"
        element={
          <PublicRoute>
            <Login />
          </PublicRoute>
        }
      />

      {/* Protected — all wrapped in the sidebar layout */}
      <Route
        path="/"
        element={
          <PrivateRoute>
            <DashboardLayout />
          </PrivateRoute>
        }
      >
        <Route index                  element={<Dashboard />} />
        <Route path="leads"           element={<Leads />} />
        <Route path="campaigns"       element={<Campaigns />} />
        <Route path="quotations"      element={<Quotations />} />
        <Route path="invoices"        element={<Invoices />} />
        <Route path="finished-goods"  element={<FinishedGoods />} />

        {/* Catch-all → home */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}