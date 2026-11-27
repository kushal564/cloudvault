import React, { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { userApi, tenantApi } from '../services/api'
import { formatBytes, formatDate, formatUsagePercentage, getProgressBarWidth } from '../utils/formatters'
import {
  IconUser,
  IconBuilding,
  IconLayers,
  IconLock,
  IconCheck,
  IconCheckCircle,
  IconAlertCircle,
  IconRefresh,
  IconShield,
  IconX,
} from '../components/Icons'

export const AccountPage = () => {
  const { user, tenant, refreshUserData, refreshStorageUsage } = useAuth()
  const { toast } = useToast()

  const [activeTab, setActiveTab] = useState('profile') // 'profile' | 'organization' | 'subscription'

  // Profile Edit State
  const [fullName, setFullName] = useState(user?.fullName || '')
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false)

  // Organization State
  const [orgDetails, setOrgDetails] = useState(null)
  const [orgName, setOrgName] = useState('')
  const [isUpdatingOrg, setIsUpdatingOrg] = useState(false)
  const [isLoadingOrg, setIsLoadingOrg] = useState(false)

  // Password Change State
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false)

  // Subscription State
  const [subData, setSubData] = useState(null)
  const [isLoadingSub, setIsLoadingSub] = useState(false)
  const [planToChange, setPlanToChange] = useState(null)
  const [isChangingPlan, setIsChangingPlan] = useState(false)

  const isAdmin = user?.role === 'ADMIN'

  // Calculate initials for avatar
  const displayName = user?.fullName || (user?.email ? user.email.split('@')[0] : 'User')
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .substring(0, 2)
    .toUpperCase() || 'U'

  // Load organization details
  const loadOrgDetails = async () => {
    setIsLoadingOrg(true)
    try {
      const res = await tenantApi.getDetails()
      if (res?.data?.data) {
        setOrgDetails(res.data.data)
        setOrgName(res.data.data.name || '')
      }
    } catch (err) {
      console.warn('Could not load tenant details:', err)
      if (tenant) {
        setOrgDetails(tenant)
        setOrgName(tenant.name || '')
      }
    } finally {
      setIsLoadingOrg(false)
    }
  }

  // Load subscription details
  const loadSubscription = async () => {
    setIsLoadingSub(true)
    try {
      const res = await tenantApi.getSubscription()
      if (res?.data?.data) {
        setSubData(res.data.data)
      }
    } catch (err) {
      console.warn('Could not load subscription details:', err)
    } finally {
      setIsLoadingSub(false)
    }
  }

  useEffect(() => {
    if (user?.fullName) {
      setFullName(user.fullName)
    }
    loadOrgDetails()
    loadSubscription()
  }, [user, tenant])

  // Profile Update Handler
  const handleUpdateProfile = async (e) => {
    e.preventDefault()
    if (!fullName.trim()) return
    setIsUpdatingProfile(true)
    try {
      await userApi.updateProfile({ fullName: fullName.trim() })
      await refreshUserData()
      toast.success('PROFILE UPDATED', 'Your personal account profile has been saved.')
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to update profile'
      toast.error('PROFILE UPDATE FAILED', msg)
    } finally {
      setIsUpdatingProfile(false)
    }
  }

  // Organization Update Handler
  const handleUpdateOrganization = async (e) => {
    e.preventDefault()
    if (!isAdmin) {
      toast.error('ACCESS DENIED', 'Only organization ADMINs can modify workspace details.')
      return
    }
    if (!orgName.trim()) return
    setIsUpdatingOrg(true)
    try {
      const res = await tenantApi.updateDetails({ name: orgName.trim() })
      if (res?.data?.data) {
        setOrgDetails(res.data.data)
      }
      await refreshUserData()
      toast.success('ORGANIZATION UPDATED', `Company name updated to "${orgName.trim()}".`)
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to update organization'
      toast.error('UPDATE FAILED', msg)
    } finally {
      setIsUpdatingOrg(false)
    }
  }

  // Password Change Handler
  const handleChangePassword = async (e) => {
    e.preventDefault()
    if (newPassword.length < 8) {
      toast.error('PASSWORD TOO SHORT', 'New password must be at least 8 characters long.')
      return
    }
    if (newPassword !== confirmPassword) {
      toast.error('PASSWORDS DO NOT MATCH', 'New password and confirmation password must match.')
      return
    }
    setIsUpdatingPassword(true)
    try {
      await userApi.changePassword({ currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      toast.success('PASSWORD CHANGED', 'Your account password has been updated successfully.')
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to change password'
      toast.error('PASSWORD CHANGE FAILED', msg)
    } finally {
      setIsUpdatingPassword(false)
    }
  }

  // Plan Change Handler
  const handleConfirmPlanChange = async () => {
    if (!planToChange || !isAdmin) return
    setIsChangingPlan(true)
    try {
      await tenantApi.updateSubscription({ plan: planToChange.plan })
      await loadSubscription()
      await refreshUserData()
      await refreshStorageUsage()
      toast.success('PLAN UPDATED', `Organization subscription switched to ${planToChange.name}.`)
      setPlanToChange(null)
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to update subscription'
      toast.error('SUBSCRIPTION FAILED', msg)
    } finally {
      setIsChangingPlan(false)
    }
  }

  return (
    <div>
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Account & Organization</h1>
          <p className="page-subtitle">Manage personal identity, company workspace settings, subscription plans, and security</p>
        </div>
        <div className="page-actions">
          <button
            onClick={() => {
              loadOrgDetails()
              loadSubscription()
              toast.info('DATA REFRESHED', 'Account and organization metrics reloaded.')
            }}
            className="btn btn-secondary btn-sm"
          >
            <IconRefresh size={14} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Account Navigation Tabs */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '24px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '12px' }}>
        <button
          onClick={() => setActiveTab('profile')}
          className={`btn btn-sm ${activeTab === 'profile' ? 'btn-primary' : 'btn-secondary'}`}
        >
          <IconUser size={14} />
          <span>Profile & Security</span>
        </button>
        <button
          onClick={() => setActiveTab('organization')}
          className={`btn btn-sm ${activeTab === 'organization' ? 'btn-primary' : 'btn-secondary'}`}
        >
          <IconBuilding size={14} />
          <span>Organization Workspace</span>
        </button>
        <button
          onClick={() => setActiveTab('subscription')}
          className={`btn btn-sm ${activeTab === 'subscription' ? 'btn-primary' : 'btn-secondary'}`}
        >
          <IconLayers size={14} />
          <span>Subscription & Quota</span>
        </button>
      </div>

      {/* TAB 1: Profile & Security */}
      {activeTab === 'profile' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '24px' }}>
          {/* User Identity Overview Card */}
          <div className="card card-padded">
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '20px' }}>
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                  color: 'var(--text-inverse)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: '20px',
                  boxShadow: 'var(--shadow-md)',
                }}
              >
                {initials}
              </div>
              <div>
                <h3 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-main)' }}>{displayName}</h3>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                  <span className="badge badge-admin">{user?.role || 'MEMBER'}</span>
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{tenant?.name || 'Workspace'}</span>
                </div>
              </div>
            </div>

            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', fontSize: '13px' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Email Address:</span>
                <span style={{ fontWeight: 600, color: 'var(--text-main)', fontFamily: 'monospace', overflowWrap: 'anywhere' }}>{user?.email || '—'}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', fontSize: '13px' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Account User ID:</span>
                <span style={{ fontWeight: 600, color: 'var(--text-main)', fontFamily: 'monospace', fontSize: '11px' }}>
                  {user?.id ? `${user.id.substring(0, 16)}...` : '—'}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', fontSize: '13px' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Tenant ID:</span>
                <span style={{ fontWeight: 600, color: 'var(--text-main)', fontFamily: 'monospace', fontSize: '11px' }}>
                  {tenant?.id ? `${tenant.id.substring(0, 16)}...` : '—'}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', fontSize: '13px' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Role Permissions:</span>
                <span style={{ fontWeight: 600, color: isAdmin ? 'var(--accent-text)' : 'var(--text-primary)' }}>
                  {isAdmin ? 'Full Administrative Access' : 'Standard Member'}
                </span>
              </div>
              {user?.createdAt && (
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Member Since:</span>
                  <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>{formatDate(user.createdAt)}</span>
                </div>
              )}
            </div>

            {/* Profile Form */}
            <form onSubmit={handleUpdateProfile} style={{ marginTop: '24px', borderTop: '1px solid var(--border-subtle)', paddingTop: '16px' }}>
              <h4 style={{ fontSize: '13px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-secondary)', marginBottom: '12px' }}>
                Edit Personal Information
              </h4>
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="form-input"
                  placeholder="e.g. Alex Morgan"
                />
              </div>
              <button type="submit" disabled={isUpdatingProfile} className="btn btn-primary btn-sm">
                {isUpdatingProfile ? 'Saving...' : 'Save Profile Name'}
              </button>
            </form>
          </div>

          {/* Change Password Card */}
          <div className="card card-padded">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
              <IconLock size={20} style={{ color: 'var(--color-primary)' }} />
              <h3 className="card-title">Security & Password</h3>
            </div>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '16px' }}>
              Ensure your account is protected with a secure password containing at least 8 characters.
            </p>

            <form onSubmit={handleChangePassword}>
              <div className="form-group">
                <label className="form-label">CURRENT PASSWORD</label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="form-input"
                  placeholder="••••••••"
                />
              </div>

              <div className="form-group">
                <label className="form-label">NEW PASSWORD</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="form-input"
                  placeholder="Minimum 8 characters"
                />
              </div>

              <div className="form-group">
                <label className="form-label">CONFIRM NEW PASSWORD</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="form-input"
                  placeholder="Re-enter new password"
                />
              </div>

              <button type="submit" disabled={isUpdatingPassword} className="btn btn-primary btn-sm">
                {isUpdatingPassword ? 'Updating Password...' : 'Change Password'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 2: Organization Workspace */}
      {activeTab === 'organization' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '24px' }}>
          {/* Organization Details Card */}
          <div className="card card-padded">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
              <IconBuilding size={20} style={{ color: 'var(--color-primary)' }} />
              <h3 className="card-title">Company Workspace Settings</h3>
            </div>

            <form onSubmit={handleUpdateOrganization}>
              <div className="form-group">
                <label className="form-label">ORGANIZATION / COMPANY NAME</label>
                <input
                  type="text"
                  required
                  disabled={!isAdmin}
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  className="form-input"
                  style={!isAdmin ? { cursor: 'not-allowed', opacity: 0.7 } : {}}
                  placeholder="Company name"
                />
                {!isAdmin && (
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px', display: 'block' }}>
                    * Only workspace ADMINs can rename the organization.
                  </span>
                )}
              </div>

              <div className="form-group">
                <label className="form-label">ORGANIZATION TENANT ID (IMMUTABLE)</label>
                <input
                  type="text"
                  readOnly
                  disabled
                  value={orgDetails?.id || tenant?.id || ''}
                  className="form-input"
                  style={{ fontFamily: 'monospace', cursor: 'not-allowed', opacity: 0.7 }}
                />
              </div>

              <div className="form-group">
                <label className="form-label">WORKSPACE SLUG</label>
                <input
                  type="text"
                  readOnly
                  disabled
                  value={orgDetails?.slug || tenant?.slug || 'organization'}
                  className="form-input"
                  style={{ fontFamily: 'monospace', cursor: 'not-allowed', opacity: 0.7 }}
                />
              </div>

              {isAdmin && (
                <button type="submit" disabled={isUpdatingOrg} className="btn btn-primary btn-sm">
                  {isUpdatingOrg ? 'Saving Changes...' : 'Save Organization Name'}
                </button>
              )}
            </form>
          </div>

          {/* Access & Isolation Details */}
          <div className="card card-padded">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
              <IconShield size={20} style={{ color: 'var(--success-color)' }} />
              <h3 className="card-title">Tenant Isolation & Security</h3>
            </div>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: '16px' }}>
              CloudVault enforces strict cryptographic and compound multi-tenant isolation. All storage objects, vector embeddings, folders, and audit logs are partitioned by your unique tenant ID.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ padding: '12px', background: 'var(--bg-app)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--text-main)', marginBottom: '2px' }}>
                  Storage S3 Prefix
                </div>
                <code style={{ fontSize: '11px', color: 'var(--accent-text)', wordBreak: 'break-all' }}>
                  tenants/{tenant?.id || 'tenant-id'}/files/
                </code>
              </div>

              <div style={{ padding: '12px', background: 'var(--bg-app)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--text-main)', marginBottom: '2px' }}>
                  Vector Space Partition
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  Isolated pgvector space; chunks from other tenants are mathematically excluded at the query level.
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Subscription & Quota */}
      {activeTab === 'subscription' && (
        <div>
          {/* Current Quota Progress Card */}
          <div className="card card-padded" style={{ marginBottom: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
              <div>
                <span className="badge badge-free" style={{ marginBottom: '6px' }}>
                  ACTIVE PLAN: {subData?.plan || tenant?.plan || 'FREE'}
                </span>
                <h3 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-main)' }}>
                  Storage Usage & Quota Limits
                </h3>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)' }}>
                  {(subData?.storageUsedBytes || 0) === 0 ? '0 GB used' : formatBytes(subData?.storageUsedBytes || 0)} / {formatBytes(subData?.storageQuotaBytes || 1000000000)}
                </div>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  {formatUsagePercentage(subData?.usagePercent, subData?.storageUsedBytes, subData?.storageQuotaBytes)} Quota Consumed
                </span>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="sidebar-progress-bg" style={{ height: '8px', marginBottom: '12px' }}>
              <div
                className="sidebar-progress-fill"
                style={{
                  width: `${getProgressBarWidth(subData?.usagePercent, subData?.storageUsedBytes, subData?.storageQuotaBytes)}%`,
                  height: '100%',
                  backgroundColor: (subData?.usagePercent || 0) > 85 ? 'var(--danger-color)' : 'var(--accent-color)',
                }}
              ></div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', fontSize: '12px', color: 'var(--text-muted)' }}>
              <span>Available Remaining: {(subData?.remainingBytes || 1000000000) >= 1000000000 ? '1 GB available' : formatBytes(subData?.remainingBytes || 1000000000)}</span>
              <span>Active Storage Files: {subData?.currentFiles || 0}</span>
            </div>
          </div>

          {/* Available Plans Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: '20px' }}>
            {(subData?.availablePlans || [
              {
                plan: 'FREE',
                name: 'Free Tier',
                price: '$0 / month',
                storageBytes: 1000000000,
                maxFiles: 1000,
                features: ['1 GB S3 Object Storage', 'Direct Presigned Uploads', 'SHA-256 Duplicate Check', 'Community Support'],
                isCurrent: (subData?.plan || 'FREE') === 'FREE',
              },
              {
                plan: 'PRO',
                name: 'Pro Tier',
                price: '$49 / month',
                storageBytes: 100000000000,
                maxFiles: 100000,
                features: ['100 GB S3 Object Storage', 'S3 Multipart Uploads (up to 5GB)', 'Full RAG AI Document Search', 'Custom Webhook Retries', 'Priority Email Support'],
                isCurrent: subData?.plan === 'PRO',
              },
              {
                plan: 'ENTERPRISE',
                name: 'Business / Enterprise',
                price: '$199 / month',
                storageBytes: 1000000000000,
                maxFiles: 1000000,
                features: ['1 TB S3 High-Performance Storage', 'Unlimited Team Members & RBAC', 'Dedicated Vector Search Store', 'Automated Retention Archival', '24/7 Dedicated SLA'],
                isCurrent: subData?.plan === 'ENTERPRISE',
              },
            ]).map((p) => (
              <div
                key={p.plan}
                className="card card-padded"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  border: p.isCurrent ? '2px solid var(--accent-color)' : '1px solid var(--border-card)',
                  position: 'relative',
                }}
              >
                {p.isCurrent && (
                  <div
                    style={{
                      position: 'absolute',
                      top: '12px',
                      right: '12px',
                      fontSize: '10px',
                      fontWeight: 700,
                      background: 'var(--accent-hover)',
                      color: 'var(--text-inverse)',
                      padding: '2px 8px',
                      borderRadius: 'var(--radius-full)',
                    }}
                  >
                    CURRENT PLAN
                  </div>
                )}
                <div>
                  <h3 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-main)', marginBottom: '4px' }}>
                    {p.name}
                  </h3>
                  <div style={{ fontSize: '22px', fontWeight: 800, color: 'var(--accent-text)', marginBottom: '16px' }}>
                    {p.price}
                  </div>
                  <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '12px' }}>
                    Storage Limit: {formatBytes(p.storageBytes)}
                  </div>
                  <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '24px' }}>
                    {p.features?.map((f, i) => (
                      <li key={i} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                        <IconCheck size={14} style={{ color: 'var(--success-color)', flexShrink: 0 }} />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  {p.isCurrent ? (
                    <button disabled className="btn btn-secondary btn-sm" style={{ width: '100%', cursor: 'default' }}>
                      Current Plan
                    </button>
                  ) : isAdmin ? (
                    <button
                      onClick={() => setPlanToChange(p)}
                      className="btn btn-primary btn-sm"
                      style={{ width: '100%' }}
                    >
                      Switch to {p.name}
                    </button>
                  ) : (
                    <button disabled className="btn btn-secondary btn-sm" style={{ width: '100%', cursor: 'not-allowed', opacity: 0.5 }}>
                      Admin Only
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Plan Change Confirmation Modal */}
          {planToChange && (
            <div className="modal-overlay" onClick={() => !isChangingPlan && setPlanToChange(null)}>
              <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                  <h3 className="modal-title">Confirm Subscription Change</h3>
                  <button onClick={() => setPlanToChange(null)} className="btn-icon-only">
                    <IconX size={16} />
                  </button>
                </div>
                <div className="modal-body">
                  <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '16px' }}>
                    You are updating your organization's storage engine subscription to:
                  </p>
                  <div style={{ padding: '14px', background: 'var(--bg-app)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', marginBottom: '16px' }}>
                    <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--accent-text)', marginBottom: '4px' }}>
                      {planToChange.name} ({planToChange.price})
                    </div>
                    <div style={{ fontSize: '13px', color: 'var(--text-main)', marginBottom: '4px' }}>
                      Storage Quota: <strong>{formatBytes(planToChange.storageBytes)}</strong>
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                      Maximum Files: {planToChange.maxFiles?.toLocaleString()} objects
                    </div>
                  </div>
                  <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    Note: In this development environment, plan limits are upgraded immediately upon backend confirmation.
                  </p>
                </div>
                <div className="modal-footer">
                  <button
                    type="button"
                    disabled={isChangingPlan}
                    onClick={() => setPlanToChange(null)}
                    className="btn btn-secondary"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isChangingPlan}
                    onClick={handleConfirmPlanChange}
                    className="btn btn-primary"
                  >
                    {isChangingPlan ? 'Updating Plan...' : `Confirm & Switch to ${planToChange.name}`}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
