import { Navigate, Route, Routes } from 'react-router-dom'
import LandingPage from '@/pages/LandingPage'
import LoginPage from '@/pages/auth/LoginPage'
import RegisterPage from '@/pages/auth/RegisterPage'
import VerifyEmailPage from '@/pages/auth/VerifyEmailPage'
import ForgotPasswordPage from '@/pages/auth/ForgotPasswordPage'
import ResetPasswordPage from '@/pages/auth/ResetPasswordPage'
import OverviewPage from '@/pages/app/OverviewPage'
import LiveMonitoringPage from '@/pages/app/LiveMonitoringPage'
import DevicesPage from '@/pages/app/DevicesPage'
import DeviceDetailPage from '@/pages/app/DeviceDetailPage'
import FacilitiesPage from '@/pages/app/FacilitiesPage'
import FacilityDetailPage from '@/pages/app/FacilityDetailPage'
import AlertsPage from '@/pages/app/AlertsPage'
import IncidentDetailPage from '@/pages/app/IncidentDetailPage'
import HistoryPage from '@/pages/app/HistoryPage'
import AnalyticsPage from '@/pages/app/AnalyticsPage'
import ReportsPage from '@/pages/app/ReportsPage'
import TeamPage from '@/pages/app/TeamPage'
import ProfilePage from '@/pages/app/ProfilePage'
import SettingsPage from '@/pages/app/SettingsPage'
import NotificationSettingsPage from '@/pages/app/NotificationSettingsPage'
import DemoSimulatorPage from '@/pages/app/DemoSimulatorPage'
import NotFoundPage from '@/pages/NotFoundPage'
import { AppShell } from '@/components/layout/AppShell'
import { RequireAuth, RequirePermission } from '@/components/layout/ProtectedRoute'
import { ErrorBoundary } from '@/components/layout/ErrorBoundary'

export default function App() {
  return (
    <ErrorBoundary>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        <Route element={<RequireAuth><AppShell /></RequireAuth>}>
          <Route path="/app" element={<OverviewPage />} />
          <Route path="/app/monitoring" element={<LiveMonitoringPage />} />
          <Route path="/app/devices" element={<DevicesPage />} />
          <Route path="/app/devices/:id" element={<DeviceDetailPage />} />
          <Route path="/app/facilities" element={<FacilitiesPage />} />
          <Route path="/app/facilities/:id" element={<FacilityDetailPage />} />
          <Route path="/app/alerts" element={<AlertsPage />} />
          <Route path="/app/incidents/:id" element={<IncidentDetailPage />} />
          <Route path="/app/history" element={<HistoryPage />} />
          <Route path="/app/analytics" element={<AnalyticsPage />} />
          <Route path="/app/reports" element={<ReportsPage />} />
          <Route
            path="/app/team"
            element={
              <RequirePermission permission="team.manage">
                <TeamPage />
              </RequirePermission>
            }
          />
          <Route path="/app/profile" element={<ProfilePage />} />
          <Route path="/app/settings" element={<SettingsPage />} />
          <Route path="/app/settings/notifications" element={<NotificationSettingsPage />} />
          <Route
            path="/app/demo"
            element={
              <RequirePermission permission="simulator.control">
                <DemoSimulatorPage />
              </RequirePermission>
            }
          />
          <Route path="/app/*" element={<NotFoundPage />} />
        </Route>

        <Route path="/404" element={<NotFoundPage />} />
        <Route path="*" element={<Navigate to="/404" replace />} />
      </Routes>
    </ErrorBoundary>
  )
}
