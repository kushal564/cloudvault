import React, { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { tenantApi } from '../services/api'
import { formatBytes, formatUsagePercentage, getProgressBarWidth } from '../utils/formatters'
import { IconRefresh, IconCheck } from '../components/Icons'

export const SubscriptionPage = () => {
  const { refreshStorageUsage, refreshUserData } = useAuth()
  const [sub, setSub] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isUpdating, setIsUpdating] = useState(false)

  const loadSubscription = async () => {
    setIsLoading(true)
    try {
      const res = await tenantApi.getSubscription()
      setSub(res?.data?.data || null)
    } catch (err) {
      console.error('Failed to load subscription:', err)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadSubscription()
  }, [])

  const handleSelectPlan = async (planKey) => {
    if (sub?.plan === planKey) return
    if (!window.confirm(`Switch tenant subscription plan to ${planKey}?`)) return
    setIsUpdating(true)
    try {
      await tenantApi.updateSubscription({ plan: planKey })
      alert(`Subscription plan updated to ${planKey}!`)
      await Promise.all([loadSubscription(), refreshStorageUsage(), refreshUserData()])
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update subscription')
    } finally {
      setIsUpdating(false)
    }
  }

  const usedBytes = sub?.storageUsedBytes || 0
  const quotaBytes = sub?.storageQuotaBytes || 1000000000
  const usedPercentLabel = formatUsagePercentage(sub?.usagePercent, usedBytes, quotaBytes)
  const progressBarWidth = getProgressBarWidth(sub?.usagePercent, usedBytes, quotaBytes)

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Subscription & Quota</h1>
          <p className="page-subtitle">Manage multi-tenant storage capacity limits, plan tiers, and features</p>
        </div>
        <button onClick={loadSubscription} className="btn btn-secondary btn-sm">
          <IconRefresh size={14} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Quota Overview Card */}
      <div className="card" style={{ marginBottom: '28px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
          <div>
            <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)' }}>Storage Quota Utilization</h2>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
              Current Plan: <span style={{ fontWeight: 700, color: 'var(--accent-text)' }}>{sub?.plan || 'FREE'}</span> • Tenant: {sub?.tenantName}
            </p>
          </div>
          <span className="badge badge-active">Active</span>
        </div>

        <div style={{ marginBottom: '8px', display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
          <span style={{ color: 'var(--text-secondary)' }}>
            Used: <strong style={{ color: 'var(--text-primary)' }}>{usedBytes === 0 ? '0 GB used' : formatBytes(usedBytes)}</strong> of {formatBytes(quotaBytes)}
          </span>
          <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{usedPercentLabel}</span>
        </div>

        <div className="sidebar-progress-bg" style={{ height: '8px' }}>
          <div className="sidebar-progress-fill" style={{ width: `${progressBarWidth}%` }}></div>
        </div>

        <div style={{ marginTop: '16px', display: 'flex', gap: '16px', flexWrap: 'wrap', fontSize: '12px', color: 'var(--text-secondary)' }}>
          <div>
            <span style={{ color: 'var(--text-muted)' }}>Files Stored: </span>
            <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{sub?.currentFiles || 0} / {sub?.maxFiles || 1000}</span>
          </div>
          <div>
            <span style={{ color: 'var(--text-muted)' }}>Remaining Storage: </span>
            <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
              {(sub?.remainingBytes ?? Math.max(0, quotaBytes - usedBytes)) >= quotaBytes ? '1 GB available' : formatBytes(sub?.remainingBytes ?? Math.max(0, quotaBytes - usedBytes))}
            </span>
          </div>
        </div>
      </div>

      {/* Available Plans Grid */}
      <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '16px' }}>Available Cloud Storage Tiers</h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: '20px' }}>
        {(sub?.availablePlans || [
          {
            plan: 'FREE',
            name: 'Free Tier',
            price: '$0 / month',
            features: ['1 GB S3 Object Storage', 'Direct Presigned Uploads', 'SHA-256 Duplicate Check', 'Community Support'],
            isCurrent: sub?.plan === 'FREE' || !sub?.plan,
          },
          {
            plan: 'PRO',
            name: 'Pro Tier',
            price: '$49 / month',
            features: ['100 GB S3 Object Storage', 'S3 Multipart Uploads (up to 5GB)', 'Full RAG AI Document Search', 'Custom Webhook Retries', 'Priority Email Support'],
            isCurrent: sub?.plan === 'PRO',
          },
          {
            plan: 'ENTERPRISE',
            name: 'Business / Enterprise',
            price: '$199 / month',
            features: ['1 TB S3 High-Performance Storage', 'Unlimited Team Members & RBAC', 'Dedicated Vector Search Store', 'Automated Retention Archival', '24/7 Dedicated SLA'],
            isCurrent: sub?.plan === 'ENTERPRISE',
          },
        ]).map((p) => {
          const isCurrent = p.isCurrent || sub?.plan === p.plan
          return (
            <div
              key={p.plan}
              className="card"
              style={{
                borderColor: isCurrent ? 'var(--accent-color)' : 'var(--border-color)',
                background: isCurrent ? 'var(--accent-subtle-bg)' : 'var(--bg-card)',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                <h4 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)' }}>{p.name}</h4>
                {isCurrent && <span className="badge badge-free">CURRENT PLAN</span>}
              </div>
              <div style={{ fontSize: '24px', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '16px' }}>
                {p.price}
              </div>

              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '24px' }}>
                {p.features?.map((f, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                    <IconCheck size={14} style={{ color: 'var(--success-color)', flexShrink: 0 }} />
                    <span>{f}</span>
                  </div>
                ))}
              </div>

              <button
                disabled={isCurrent || isUpdating}
                onClick={() => handleSelectPlan(p.plan)}
                className={`btn ${isCurrent ? 'btn-secondary' : 'btn-primary'}`}
                style={{ width: '100%' }}
              >
                {isCurrent ? 'Active Plan' : `Upgrade to ${p.name}`}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
