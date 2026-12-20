import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './context/AuthContext';
import { AdminRoute, ProtectedRoute } from './routes/Guards';
import { LandingPage } from './pages/public/LandingPage';
import {
  AdminLoginPage,
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
} from './pages/auth/AuthPages';
import { PatientDashboardPage } from './pages/patient/DashboardPage';
import { AssistantPage } from './pages/patient/AssistantPage';
import { SymptomNavigationPage } from './pages/patient/SymptomNavigationPage';
import { DoctorsPage, HospitalsPage } from './pages/patient/DiscoveryPages';
import {
  CompareHospitalsPage,
  CostEstimatorPage,
  DiagnosticsPage,
} from './pages/patient/CostPages';
import { BudgetPlannerPage } from './pages/patient/BudgetPlannerPage';
import { BillAnalyzerPage } from './pages/patient/BillAnalyzerPage';
import { MedicinesPage } from './pages/patient/MedicinesPage';
import { NotificationsPage, ProfilePage } from './pages/patient/ProfileAndNotifications';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import './styles/index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            <Route path="/patient/dashboard" element={<ProtectedRoute><PatientDashboardPage /></ProtectedRoute>} />
            <Route path="/patient/assistant" element={<ProtectedRoute><AssistantPage /></ProtectedRoute>} />
            <Route path="/patient/symptom-navigation" element={<ProtectedRoute><SymptomNavigationPage /></ProtectedRoute>} />
            <Route path="/patient/hospitals" element={<ProtectedRoute><HospitalsPage /></ProtectedRoute>} />
            <Route path="/patient/doctors" element={<ProtectedRoute><DoctorsPage /></ProtectedRoute>} />
            <Route path="/patient/cost-estimator" element={<ProtectedRoute><CostEstimatorPage /></ProtectedRoute>} />
            <Route path="/patient/compare" element={<ProtectedRoute><CompareHospitalsPage /></ProtectedRoute>} />
            <Route path="/patient/diagnostics" element={<ProtectedRoute><DiagnosticsPage /></ProtectedRoute>} />
            <Route path="/patient/budget" element={<ProtectedRoute><BudgetPlannerPage /></ProtectedRoute>} />
            <Route path="/patient/bill-analyzer" element={<ProtectedRoute><BillAnalyzerPage /></ProtectedRoute>} />
            <Route path="/patient/medicines" element={<ProtectedRoute><MedicinesPage /></ProtectedRoute>} />
            <Route path="/patient/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
            <Route path="/patient/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />

            <Route path="/admin/dashboard" element={<AdminRoute><AdminDashboardPage /></AdminRoute>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
