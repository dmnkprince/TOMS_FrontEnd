// src/App.jsx
import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './components/ui/Toast';
import { DialogProvider } from './components/ui/DialogContext';
import DashboardLayout from './components/layout/DashboardLayout';
import PWAPrompts from './components/pwa/PWAPrompts';
import SessionTimeoutModal from './components/auth/SessionTimeoutModal';

// Pages
import Login from './pages/Login';
import ForgotPassword from './pages/ForgotPassword';
import Dashboard from './pages/Dashboard';
import IncidentRegister from './pages/IncidentRegister';
import VehicleSeizure from './pages/VehicleSeizure';
import VehicleRelease from './pages/VehicleRelease';
import IncidentRecords from './pages/IncidentRecords';
import AdminUserManagement from './pages/AdminUserManagement';
import ExportReports from './pages/ExportReports';
import UserProfile from './pages/UserProfile';


function ProtectedRoute({ children, allowedRoles }) {
  const { isAuthenticated, loading, user } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#052e16]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-emerald-500/20 border-t-emerald-400 rounded-full animate-spin" />
          <span className="text-xs uppercase tracking-widest text-emerald-200 font-bold">
            Authenticating Terminal...
          </span>
        </div>
      </div>
    );
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (allowedRoles && !allowedRoles.includes(String(user?.role || '').toLowerCase())) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />

      {/* Authenticated Application Terminal */}
        {/* Export Profiles Route */}
        <Route
          path="/admin/export-reports"
          element={
            <ProtectedRoute>
              <DashboardLayout>
                <ExportReports />
              </DashboardLayout>
            </ProtectedRoute>
          }
        />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardLayout>
              <Dashboard />
            </DashboardLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/incidents/register"
        element={
          <ProtectedRoute allowedRoles={['agent', 'field_agent', 'supervisor']}>
            <DashboardLayout>
              <IncidentRegister />
            </DashboardLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/impounds/seizure"
        element={
          <ProtectedRoute allowedRoles={['field_agent', 'supervisor', 'admin']}>
            <DashboardLayout>
              <VehicleSeizure />
            </DashboardLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/impounds/release"
        element={
          <ProtectedRoute allowedRoles={['field_agent', 'supervisor', 'admin']}>
            <DashboardLayout>
              <VehicleRelease />
            </DashboardLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/incidents"
        element={
          <ProtectedRoute>
            <DashboardLayout>
              <IncidentRecords />
            </DashboardLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/users"
        element={
          <ProtectedRoute>
            <DashboardLayout>
              <AdminUserManagement />
            </DashboardLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <DashboardLayout>
              <UserProfile />
            </DashboardLayout>
          </ProtectedRoute>
        }
      />

      {/* Wildcard redirect to dashboard */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <DialogProvider>
          <BrowserRouter>
            <AppRoutes />
            <PWAPrompts />
            <SessionTimeoutModal />
          </BrowserRouter>
        </DialogProvider>
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;
