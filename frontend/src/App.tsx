import React from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { ThemeProvider } from './contexts/ThemeContext'
import { Layout } from './components/Layout'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { DashboardPage } from './pages/DashboardPage'
import { FileExplorerPage } from './pages/FileExplorerPage'
import { UploadPage } from './pages/UploadPage'
import { AiAssistantPage } from './pages/AiAssistantPage'
import { VersionsPage } from './pages/VersionsPage'
import { SharingPage } from './pages/SharingPage'
import { ApiKeysPage } from './pages/ApiKeysPage'
import { WebhooksPage } from './pages/WebhooksPage'
import { StorageAnalyticsPage } from './pages/StorageAnalyticsPage'
import { LifecyclePage } from './pages/LifecyclePage'
import { AuditLogsPage } from './pages/AuditLogsPage'
import { PublicSharePage } from './pages/PublicSharePage'
import { ProfilePage } from './pages/ProfilePage'
import { SubscriptionPage } from './pages/SubscriptionPage'
import { UserManagementPage } from './pages/UserManagementPage'
import { SettingsPage } from './pages/SettingsPage'

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth()

  if (isLoading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-surface dark:bg-slate-950 text-slate-600 dark:text-slate-400">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-mono uppercase tracking-wider">Verifying session...</p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}

const AdminRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth()

  if (user?.role !== 'ADMIN') {
    return <Navigate to="/" replace />
  }

  return <>{children}</>
}

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <Routes>
            {/* Public Authentication & External Transfer Routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/share/:token" element={<PublicSharePage />} />

            {/* Protected Console Layout Routes */}
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route index element={<DashboardPage />} />
              <Route path="files" element={<FileExplorerPage />} />
              <Route path="uploads" element={<UploadPage />} />
              <Route path="ai" element={<AiAssistantPage />} />
              <Route path="versions" element={<VersionsPage />} />
              <Route path="sharing" element={<SharingPage />} />
              <Route path="api-keys" element={<ApiKeysPage />} />
              <Route path="webhooks" element={<WebhooksPage />} />
              <Route path="storage" element={<StorageAnalyticsPage />} />
              <Route path="lifecycle" element={<LifecyclePage />} />
              <Route path="audit-logs" element={<AuditLogsPage />} />

              {/* Account, Profile & Organization Routes */}
              <Route path="profile" element={<ProfilePage />} />
              <Route path="subscription" element={<SubscriptionPage />} />
              <Route
                path="users"
                element={
                  <AdminRoute>
                    <UserManagementPage />
                  </AdminRoute>
                }
              />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="settings/security" element={<SettingsPage />} />
              <Route path="settings/notifications" element={<SettingsPage />} />
            </Route>

            {/* Catch-all redirect */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  )
}

export default App
