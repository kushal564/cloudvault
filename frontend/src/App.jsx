import React from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Layout } from './components/Layout'
import { ProtectedRoute } from './components/ProtectedRoute'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { DashboardPage } from './pages/DashboardPage'
import { FileExplorerPage } from './pages/FileExplorerPage'
import { UploadPage } from './pages/UploadPage'
import { AiAssistantPage } from './pages/AiAssistantPage'
import { VersionsPage } from './pages/VersionsPage'
import { SharingPage } from './pages/SharingPage'
import { PublicSharePage } from './pages/PublicSharePage'
import { ApiKeysPage } from './pages/ApiKeysPage'
import { WebhooksPage } from './pages/WebhooksPage'
import { StorageAnalyticsPage } from './pages/StorageAnalyticsPage'
import { SubscriptionPage } from './pages/SubscriptionPage'
import { LifecyclePage } from './pages/LifecyclePage'
import { AuditLogsPage } from './pages/AuditLogsPage'
import { UserManagementPage } from './pages/UserManagementPage'
import { SettingsPage } from './pages/SettingsPage'
import { AccountPage } from './pages/AccountPage'

export const App = () => {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/shares/public/:token" element={<PublicSharePage />} />

        {/* Protected Authenticated Routes */}
        <Route element={<ProtectedRoute />}>
          <Route element={<Layout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/files" element={<FileExplorerPage />} />
            <Route path="/uploads" element={<UploadPage />} />
            <Route path="/ai-assistant" element={<AiAssistantPage />} />
            <Route path="/versions" element={<VersionsPage />} />
            <Route path="/shares" element={<SharingPage />} />
            <Route path="/api-keys" element={<ApiKeysPage />} />
            <Route path="/webhooks" element={<WebhooksPage />} />
            <Route path="/analytics" element={<StorageAnalyticsPage />} />
            <Route path="/subscription" element={<SubscriptionPage />} />
            <Route path="/lifecycle" element={<LifecyclePage />} />
            <Route path="/audit-logs" element={<AuditLogsPage />} />
            <Route path="/users" element={<UserManagementPage />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/settings" element={<AccountPage />} />
          </Route>
        </Route>

        {/* Fallback route */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
