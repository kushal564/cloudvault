import React from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { formatBytes, formatUsagePercentage, getProgressBarWidth } from '../utils/formatters'
import {
  IconHardDrive,
  IconFolder,
  IconUpload,
  IconShare,
  IconChart,
  IconSparkles,
  IconGitBranch,
  IconKey,
  IconWebhook,
  IconLayers,
  IconTrash,
  IconShield,
  IconUsers,
  IconBuilding,
  IconLogOut,
  IconX,
} from './Icons'

export const Sidebar = ({ mobileOpen = false, onClose }) => {
  const { user, tenant, storageUsage, logout } = useAuth()
  const navigate = useNavigate()

  const usedBytes = storageUsage?.usedStorageBytes ?? tenant?.storageUsedBytes ?? 0
  const quotaBytes = storageUsage?.maxStorageBytes ?? tenant?.storageQuotaBytes ?? 1000000000
  const rawPct = storageUsage?.usagePercentage ?? tenant?.usagePercentage
  const usedPercentLabel = formatUsagePercentage(rawPct, usedBytes, quotaBytes)
  const progressBarWidth = getProgressBarWidth(rawPct, usedBytes, quotaBytes)

  const tenantName = tenant?.name || 'Organization'
  const tenantIdDisplay = tenant?.id ? `${tenant.id.substring(0, 8)}...` : '—'
  const planDisplay = tenant?.plan || 'FREE'

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
      {/* Brand Header */}
      <div className="sidebar-brand">
        <div className="sidebar-logo-icon">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <rect width="20" height="8" x="2" y="3" rx="2"></rect>
            <rect width="20" height="8" x="2" y="13" rx="2"></rect>
            <line x1="6" x2="6.01" y1="7" y2="7"></line>
            <line x1="6" x2="6.01" y1="17" y2="17"></line>
          </svg>
        </div>
        <div className="sidebar-title-group">
          <span className="sidebar-title">CloudVault</span>
          <span className="sidebar-subtitle">STORAGE ENGINE</span>
        </div>
        {onClose && (
          <button
            type="button"
            className="sidebar-close-btn"
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            <IconX size={16} />
          </button>
        )}
      </div>

      {/* Tenant Card Box */}
      <div
        className="sidebar-tenant-card"
        onClick={() => navigate('/account')}
        title="Manage Organization & Subscription"
        style={{ cursor: 'pointer' }}
      >
        <div className="sidebar-tenant-header">
          <div className="sidebar-tenant-label">
            <IconBuilding size={12} />
            <span>TENANT</span>
          </div>
          <span className="badge badge-free">{planDisplay}</span>
        </div>
        <div className="sidebar-tenant-name">{tenantName}</div>
        <div className="sidebar-tenant-id">ID: {tenantIdDisplay}</div>
        <div className="sidebar-storage-row">
          <span>Storage ({usedPercentLabel})</span>
          <span>{usedBytes === 0 ? '0 GB used' : formatBytes(usedBytes)} / {formatBytes(quotaBytes)}</span>
        </div>
        <div className="sidebar-progress-bg">
          <div className="sidebar-progress-fill" style={{ width: `${progressBarWidth}%` }}></div>
        </div>
      </div>

      {/* Navigation List */}
      <nav className="sidebar-nav">
        <NavLink to="/" end className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <IconHardDrive size={16} />
          <span>Overview</span>
        </NavLink>

        <NavLink to="/files" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <IconFolder size={16} />
          <span>Files & Folders</span>
        </NavLink>

        <NavLink to="/uploads" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <IconUpload size={16} />
          <span>Upload Sessions</span>
        </NavLink>

        <NavLink to="/ai-assistant" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <IconSparkles size={16} />
          <span>AI Document Assistant</span>
          <span className="sidebar-badge-rag">RAG</span>
        </NavLink>

        <NavLink to="/versions" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <IconGitBranch size={16} />
          <span>File Versions</span>
        </NavLink>

        <NavLink to="/shares" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <IconShare size={16} />
          <span>Shared Links</span>
        </NavLink>

        <NavLink to="/api-keys" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <IconKey size={16} />
          <span>API Keys</span>
        </NavLink>

        <NavLink to="/webhooks" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <IconWebhook size={16} />
          <span>Webhooks</span>
        </NavLink>

        <NavLink to="/analytics" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <IconChart size={16} />
          <span>Storage Analytics</span>
        </NavLink>

        <NavLink to="/subscription" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <IconLayers size={16} />
          <span>Subscription & Quota</span>
        </NavLink>

        <NavLink to="/lifecycle" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <IconTrash size={16} />
          <span>Lifecycle & Trash</span>
        </NavLink>

        <NavLink to="/audit-logs" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <IconShield size={16} />
          <span>Audit Logs</span>
        </NavLink>

        {/* Administration Section */}
        <div className="sidebar-section-title">ADMINISTRATION</div>

        <NavLink to="/account" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <IconBuilding size={16} />
          <span>Account & Organization</span>
        </NavLink>

        <NavLink to="/users" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <IconUsers size={16} />
          <span>User Management</span>
          <span className="sidebar-badge-admin">ADMIN</span>
        </NavLink>
      </nav>

      {/* Footer User Info */}
      <div className="sidebar-footer">
        <div
          className="sidebar-user-info"
          onClick={() => navigate('/account')}
          title="Manage Your Account Profile"
          style={{ cursor: 'pointer' }}
        >
          <div className="sidebar-status-dot"></div>
          <span className="sidebar-user-name">{user?.fullName || (user?.email ? user.email.split('@')[0] : 'User')}</span>
          <span className="sidebar-badge-admin">{user?.role || 'ADMIN'}</span>
        </div>
        <button
          onClick={handleLogout}
          title="Sign Out"
          className="sidebar-logout-btn"
        >
          <IconLogOut size={15} />
        </button>
      </div>
    </aside>
  )
}
