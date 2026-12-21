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
  DiagnosticsPage,
} from './pages/patient/CostPages';
import { HealthcareCostEstimatorPage } from './pages/patient/HealthcareCostEstimatorPage';
import { BudgetPlannerPage } from './pages/patient/BudgetPlannerPage';
import { BillAnalyzerPage } from './pages/patient/BillAnalyzerPage';
import { MyReportsPage, ReportSimplifierPage } from './pages/patient/ReportSimplifierPage';
import { MedicinesPage } from './pages/patient/MedicinesPage';
import { MedicineComparePage, MedicineDetailPage } from './pages/patient/MedicineDetailPage';
import { NotificationsPage, ProfilePage } from './pages/patient/ProfileAndNotifications';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminPatientsPage } from './pages/admin/AdminPatientsPage';
import {
  AdminDataSourcesPage,
  AdminDoctorsPage,
  AdminHospitalsPage,
  AdminMedicinesPage,
  AdminPricingPage,
  AdminSpecialtiesPage,
  AdminTreatmentsPage,
} from './pages/admin/AdminCatalogPages';
import {
  AdminAiMonitoringPage,
  AdminBillJobsPage,
  AdminNotificationsPage,
  AdminVerificationQueuePage,
} from './pages/admin/AdminOperationsPages';
import {
  AdminAdministratorsPage,
  AdminAuditLogsPage,
  AdminSettingsPage,
} from './pages/admin/AdminSystemPages';
import { AdminHospitalApplicationsPage } from './pages/admin/AdminHospitalApplicationsPage';
import { AdminHospitalLocationsPage } from './pages/admin/AdminHospitalLocationsPage';
import {
  HospitalCompareMapPage,
  HospitalDetailMapPage,
  PublicHospitalDiscoveryPage,
} from './pages/public/HospitalMapPages';
import {
  HospitalInviteAcceptPage,
  HospitalPortalLandingPage,
  HospitalRegisterPage,
  HospitalStatusPage,
  HospitalVerifyPage,
} from './pages/hospital/HospitalOnboardingPages';
import {
  HospitalDashboardPage,
  HospitalForgotPasswordPage,
  HospitalLoginPage,
  HospitalProfilePage,
  HospitalResetPasswordPage,
  HospitalStaffPage,
} from './pages/hospital/HospitalAuthAndPortalPages';
import './styles/index.css';
import './i18n';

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
            <Route path="/hospitals" element={<PublicHospitalDiscoveryPage />} />
            <Route path="/hospitals/compare" element={<HospitalCompareMapPage />} />
            <Route path="/hospitals/:id" element={<HospitalDetailMapPage />} />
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
            <Route path="/patient/cost-estimator" element={<ProtectedRoute><HealthcareCostEstimatorPage /></ProtectedRoute>} />
            <Route path="/patient/compare" element={<ProtectedRoute><CompareHospitalsPage /></ProtectedRoute>} />
            <Route path="/patient/diagnostics" element={<ProtectedRoute><DiagnosticsPage /></ProtectedRoute>} />
            <Route path="/patient/budget" element={<ProtectedRoute><BudgetPlannerPage /></ProtectedRoute>} />
            <Route path="/patient/bill-analyzer" element={<ProtectedRoute><BillAnalyzerPage /></ProtectedRoute>} />
            <Route path="/patient/report-simplifier" element={<ProtectedRoute><ReportSimplifierPage /></ProtectedRoute>} />
            <Route path="/patient/my-reports" element={<ProtectedRoute><MyReportsPage /></ProtectedRoute>} />
            <Route path="/patient/medicines" element={<ProtectedRoute><MedicinesPage /></ProtectedRoute>} />
            <Route path="/patient/medicines/:medicineId" element={<ProtectedRoute><MedicineDetailPage /></ProtectedRoute>} />
            <Route path="/patient/medicines/:medicineId/compare" element={<ProtectedRoute><MedicineComparePage /></ProtectedRoute>} />
            <Route path="/patient/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
            <Route path="/patient/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />

            <Route path="/admin/dashboard" element={<AdminRoute><AdminDashboardPage /></AdminRoute>} />
            <Route path="/admin/patients" element={<AdminRoute><AdminPatientsPage /></AdminRoute>} />
            <Route path="/admin/hospitals" element={<AdminRoute><AdminHospitalsPage /></AdminRoute>} />
            <Route path="/admin/doctors" element={<AdminRoute><AdminDoctorsPage /></AdminRoute>} />
            <Route path="/admin/specialties" element={<AdminRoute><AdminSpecialtiesPage /></AdminRoute>} />
            <Route path="/admin/treatments" element={<AdminRoute><AdminTreatmentsPage /></AdminRoute>} />
            <Route path="/admin/pricing" element={<AdminRoute><AdminPricingPage /></AdminRoute>} />
            <Route path="/admin/medicines" element={<AdminRoute><AdminMedicinesPage /></AdminRoute>} />
            <Route path="/admin/data-sources" element={<AdminRoute><AdminDataSourcesPage /></AdminRoute>} />
            <Route path="/admin/verification" element={<AdminRoute><AdminVerificationQueuePage /></AdminRoute>} />
            <Route path="/admin/bills" element={<AdminRoute><AdminBillJobsPage /></AdminRoute>} />
            <Route path="/admin/ai-monitoring" element={<AdminRoute><AdminAiMonitoringPage /></AdminRoute>} />
            <Route path="/admin/notifications" element={<AdminRoute><AdminNotificationsPage /></AdminRoute>} />
            <Route path="/admin/administrators" element={<AdminRoute><AdminAdministratorsPage /></AdminRoute>} />
            <Route path="/admin/audit-logs" element={<AdminRoute><AdminAuditLogsPage /></AdminRoute>} />
            <Route path="/admin/settings" element={<AdminRoute><AdminSettingsPage /></AdminRoute>} />
            <Route path="/admin/hospital-applications" element={<AdminRoute><AdminHospitalApplicationsPage /></AdminRoute>} />
            <Route path="/admin/hospital-locations" element={<AdminRoute><AdminHospitalLocationsPage /></AdminRoute>} />
            <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />

            {/* Hospital Portal Routes */}
            <Route path="/hospital" element={<HospitalPortalLandingPage />} />
            <Route path="/hospital/register" element={<HospitalRegisterPage />} />
            <Route path="/hospital/verify" element={<HospitalVerifyPage />} />
            <Route path="/hospital/login" element={<HospitalLoginPage />} />
            <Route path="/hospital/forgot-password" element={<HospitalForgotPasswordPage />} />
            <Route path="/hospital/reset-password" element={<HospitalResetPasswordPage />} />
            <Route path="/hospital/status" element={<HospitalStatusPage />} />
            <Route path="/hospital/invite/accept" element={<HospitalInviteAcceptPage />} />
            <Route path="/hospital/dashboard" element={<HospitalDashboardPage />} />
            <Route path="/hospital/profile" element={<HospitalProfilePage />} />
            <Route path="/hospital/staff" element={<HospitalStaffPage />} />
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
