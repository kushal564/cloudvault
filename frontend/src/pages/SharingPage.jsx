import React, { useState, useEffect } from 'react'
import { sharingApi } from '../services/api'
import { formatDate } from '../utils/formatters'
import {
  IconShare,
  IconCopy,
  IconTrash,
  IconRefresh,
  IconLock,
  IconCheck,
} from '../components/Icons'

export const SharingPage = () => {
  const [shares, setShares] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [copiedToken, setCopiedToken] = useState(null)

  const loadShares = async () => {
    setIsLoading(true)
    try {
      const res = await sharingApi.list()
      if (res?.data?.data) {
        setShares(res.data.data)
      } else {
        setShares([])
      }
    } catch (err) {
      console.error('Failed to load shares:', err)
      setShares([])
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadShares()
  }, [])

  const handleRevoke = async (share) => {
    if (!window.confirm(`Revoke public link for "${share.filename}"? Access will be revoked immediately.`)) return
    try {
      await sharingApi.revoke(share.id)
      loadShares()
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to revoke share link'
      alert(msg)
    }
  }

  const handleCopyLink = (share) => {
    const link = share.shareUrl || `${window.location.origin}/shares/public/${share.token}`
    navigator.clipboard.writeText(link)
    setCopiedToken(share.id)
    setTimeout(() => setCopiedToken(null), 2000)
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Shared Links</h1>
          <p className="page-subtitle">Manage time-bound, password-protected public file distribution links</p>
        </div>

        <button onClick={loadShares} className="btn btn-secondary btn-sm">
          <IconRefresh size={14} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="card">
        {isLoading ? (
          <div className="loading-container">
            <div className="spinner"></div>
            <span>Loading shared links...</span>
          </div>
        ) : (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Shared Document</th>
                  <th>Security</th>
                  <th>Access Count</th>
                  <th>Created</th>
                  <th>Expires</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {shares.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="empty-state">
                      <div className="empty-state-title">No active share links</div>
                      <p className="empty-state-desc">
                        Create secure download links from the File Explorer to share files externally.
                      </p>
                    </td>
                  </tr>
                ) : (
                  shares.map((share) => (
                    <tr key={share.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <IconShare size={18} style={{ color: 'var(--color-primary)' }} />
                          <div>
                            <span style={{ fontWeight: 600, display: 'block' }}>{share.filename}</span>
                            <span className="font-mono" style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                              Token: {share.token.slice(0, 10)}...
                            </span>
                          </div>
                        </div>
                      </td>
                      <td>
                        {share.isPasswordProtected ? (
                          <span className="badge badge-warning">
                            <IconLock size={12} /> Password Protected
                          </span>
                        ) : (
                          <span className="badge badge-neutral">Public Link</span>
                        )}
                      </td>
                      <td className="font-mono" style={{ fontSize: '12px' }}>
                        {share.accessCount ?? 0} {share.downloadLimit ? `/ ${share.downloadLimit}` : 'downloads'}
                      </td>
                      <td style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        {formatDate(share.createdAt)}
                      </td>
                      <td style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        {formatDate(share.expiresAt)}
                      </td>
                      <td>
                        <span className={`badge ${share.isActive ? 'badge-success' : 'badge-danger'}`}>
                          {share.isActive ? 'Active' : 'Expired'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '6px' }}>
                          <button
                            onClick={() => handleCopyLink(share)}
                            className="btn btn-secondary btn-sm"
                            title="Copy link"
                          >
                            {copiedToken === share.id ? <IconCheck size={14} /> : <IconCopy size={14} />}
                            <span>{copiedToken === share.id ? 'Copied' : 'Copy'}</span>
                          </button>
                          <button
                            onClick={() => handleRevoke(share)}
                            className="btn btn-danger-outline btn-sm"
                            title="Revoke link"
                          >
                            <IconTrash size={14} />
                            <span>Revoke</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
