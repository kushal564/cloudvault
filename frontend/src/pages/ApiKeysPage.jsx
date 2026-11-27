import React, { useState, useEffect } from 'react'
import { apiKeysApi } from '../services/api'
import { useToast } from '../context/ToastContext'
import { formatDate } from '../utils/formatters'
import { IconKey, IconCopy, IconCheck, IconTrash, IconRefresh, IconX, IconAlertCircle } from '../components/Icons'

export const ApiKeysPage = () => {
  const { toast } = useToast()
  const [keys, setKeys] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [keyName, setKeyName] = useState('')
  const [expiryDays, setExpiryDays] = useState('90')
  const [newlyCreatedKey, setNewlyCreatedKey] = useState(null)
  const [copiedKey, setCopiedKey] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const loadKeys = async () => {
    setIsLoading(true)
    try {
      const res = await apiKeysApi.list()
      setKeys(res?.data?.data || [])
    } catch (err) {
      console.error('Failed to load API keys:', err)
      setKeys([])
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadKeys()
  }, [])

  const handleCreateKey = async (e) => {
    e.preventDefault()
    if (!keyName.trim()) return
    setIsSubmitting(true)
    const days = parseInt(expiryDays, 10)
    const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()
    try {
      const res = await apiKeysApi.create({
        name: keyName.trim(),
        expiresAt,
      })
      const created = res.data.data
      setNewlyCreatedKey(created)
      toast.success('API KEY GENERATED', `API key "${keyName.trim()}" generated successfully.`)
      setKeyName('')
      loadKeys()
    } catch (err) {
      const errMsg = err.response?.data?.message || 'Failed to generate API key'
      toast.error('GENERATION FAILED', errMsg)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleRevokeKey = async (key) => {
    if (!window.confirm(`Revoke API Key "${key.name}"? Applications using this key will immediately lose access.`)) return
    try {
      await apiKeysApi.revoke(key.id)
      toast.success('KEY REVOKED', `API key "${key.name}" has been revoked.`)
      loadKeys()
    } catch (err) {
      const errMsg = err.response?.data?.message || 'Failed to revoke API key'
      toast.error('REVOCATION FAILED', errMsg)
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Developer API Keys</h1>
          <p className="page-subtitle">Provision secure programmatic API keys with automated rotation & revocation</p>
        </div>
        <div className="page-actions">
          <button onClick={() => setIsCreateOpen(true)} className="btn btn-primary">
            <IconKey size={15} />
            <span>Create New API Key</span>
          </button>
          <button onClick={loadKeys} className="btn btn-secondary btn-sm">
            <IconRefresh size={14} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* One-Time Raw Key Reveal Banner */}
      {newlyCreatedKey && (
        <div className="card" style={{ marginBottom: '24px', background: 'var(--accent-subtle-bg)', borderColor: 'var(--accent-subtle-border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
            <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>
              ⚠️ Copy your API Secret Key now — it will NEVER be displayed again!
            </span>
            <button onClick={() => setNewlyCreatedKey(null)} className="btn-icon-only">
              <IconX size={15} />
            </button>
          </div>
          <div style={{ display: 'flex', gap: '8px', marginTop: '10px', flexWrap: 'wrap' }}>
            <input
              type="text"
              readOnly
              value={newlyCreatedKey.rawKey || newlyCreatedKey.apiKey || newlyCreatedKey.key}
              className="form-input"
              style={{ fontFamily: 'monospace', color: 'var(--success-text)', fontSize: '13px', flex: '1 1 240px', minWidth: 0 }}
            />
            <button
              onClick={() => {
                navigator.clipboard.writeText(newlyCreatedKey.rawKey || newlyCreatedKey.apiKey || newlyCreatedKey.key)
                setCopiedKey(true)
                setTimeout(() => setCopiedKey(false), 2000)
              }}
              className="btn btn-primary"
            >
              {copiedKey ? <IconCheck size={14} /> : <IconCopy size={14} />}
              <span>{copiedKey ? 'Copied' : 'Copy Key'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Keys Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {keys.length === 0 ? (
          <div className="empty-folder-card" style={{ border: 'none', margin: '40px 0' }}>
            <IconKey size={40} style={{ color: 'var(--text-dim)', marginBottom: '8px' }} />
            <div className="empty-folder-title">No API keys created yet</div>
            <p className="empty-folder-desc">Create API keys to integrate CloudVault S3 uploads directly from your applications.</p>
            <button onClick={() => setIsCreateOpen(true)} className="btn btn-secondary btn-sm" style={{ marginTop: '8px' }}>
              <span>Generate First Key</span>
            </button>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>KEY NAME</th>
                  <th>KEY PREFIX</th>
                  <th>CREATED AT</th>
                  <th>EXPIRES AT</th>
                  <th>STATUS</th>
                  <th style={{ textAlign: 'right' }}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {keys.map((k) => (
                  <tr key={k.id}>
                    <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{k.name}</td>
                    <td style={{ fontFamily: 'monospace', color: 'var(--accent-text)' }}>
                      {k.prefix || k.keyPrefix ? `${k.prefix || k.keyPrefix}••••••••` : 'cv_live_••••'}
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>{formatDate(k.createdAt)}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{k.expiresAt ? formatDate(k.expiresAt) : 'Never'}</td>
                    <td>
                      <span className={`badge ${k.status === 'ACTIVE' || !k.revoked ? 'badge-active' : 'badge-danger'}`}>
                        {k.status || (!k.revoked ? 'ACTIVE' : 'REVOKED')}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {k.status === 'ACTIVE' || !k.revoked ? (
                        <button
                          onClick={() => handleRevokeKey(k)}
                          className="btn btn-danger btn-sm"
                        >
                          Revoke
                        </button>
                      ) : (
                        <span style={{ fontSize: '12px', color: 'var(--text-dim)' }}>Revoked</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Key Modal */}
      {isCreateOpen && (
        <div className="modal-overlay" onClick={() => !isSubmitting && setIsCreateOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Create Developer API Key</h3>
              <button onClick={() => setIsCreateOpen(false)} className="btn-icon-only">
                <IconX size={16} />
              </button>
            </div>
            <form onSubmit={handleCreateKey}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">KEY NAME / DESCRIPTION</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Production Backend, CI Pipeline, S3 Ingestion"
                    value={keyName}
                    onChange={(e) => setKeyName(e.target.value)}
                    className="form-input"
                    autoFocus
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">EXPIRATION DURATION</label>
                  <select
                    value={expiryDays}
                    onChange={(e) => setExpiryDays(e.target.value)}
                    className="form-input"
                  >
                    <option value="30">30 days</option>
                    <option value="60">60 days</option>
                    <option value="90">90 days (Recommended)</option>
                    <option value="180">180 days (6 months)</option>
                    <option value="365">365 days (1 year)</option>
                  </select>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => setIsCreateOpen(false)} className="btn btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting} className="btn btn-primary">
                  {isSubmitting ? 'Generating...' : 'Generate API Key'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
