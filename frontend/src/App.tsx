import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthContext, useAuthProvider, useAuth } from "./hooks/useAuth";

import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import DashboardPage from "./pages/DashboardPage";
import UploadPage from "./pages/UploadPage";
import PreviewPage from "./pages/PreviewPage";
import SalesAnalyticsPage from "./pages/SalesAnalyticsPage";
import ProductsPage from "./pages/ProductsPage";
import CustomersPage from "./pages/CustomersPage";
import AIInsightsPage from "./pages/AIInsightsPage";
import AIChatPage from "./pages/AIChatPage";
import AnomalyPage from "./pages/AnomalyPage";
import SimulatorPage from "./pages/SimulatorPage";
import ReportStudioPage from "./pages/ReportStudioPage";
import ReportsPage from "./pages/ReportsPage";
import HistoryPage from "./pages/HistoryPage";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminUsers from "./pages/admin/AdminUsers";

function PrivateRoute({ children }: { children: React.ReactElement }) {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? children : <Navigate to="/login" replace />;
}

function AdminRoute({ children }: { children: React.ReactElement }) {
  const { isAuthenticated, isAdmin } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!isAdmin) return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  const authValue = useAuthProvider();

  return (
    <AuthContext.Provider value={authValue}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          <Route path="/dashboard" element={<PrivateRoute><DashboardPage /></PrivateRoute>} />
          <Route path="/upload" element={<PrivateRoute><UploadPage /></PrivateRoute>} />
          <Route path="/upload/:id/preview" element={<PrivateRoute><PreviewPage /></PrivateRoute>} />
          <Route path="/analytics/sales" element={<PrivateRoute><SalesAnalyticsPage /></PrivateRoute>} />
          <Route path="/analytics/products" element={<PrivateRoute><ProductsPage /></PrivateRoute>} />
          <Route path="/analytics/customers" element={<PrivateRoute><CustomersPage /></PrivateRoute>} />
          <Route path="/ai/insights" element={<PrivateRoute><AIInsightsPage /></PrivateRoute>} />
          <Route path="/ai/chat" element={<PrivateRoute><AIChatPage /></PrivateRoute>} />
          <Route path="/ai/anomalies" element={<PrivateRoute><AnomalyPage /></PrivateRoute>} />
          <Route path="/ai/simulator" element={<PrivateRoute><SimulatorPage /></PrivateRoute>} />
          <Route path="/ai/reports" element={<PrivateRoute><ReportStudioPage /></PrivateRoute>} />
          <Route path="/reports" element={<PrivateRoute><ReportsPage /></PrivateRoute>} />
          <Route path="/history" element={<PrivateRoute><HistoryPage /></PrivateRoute>} />

          <Route path="/admin" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
          <Route path="/admin/users" element={<AdminRoute><AdminUsers /></AdminRoute>} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthContext.Provider>
  );
}
