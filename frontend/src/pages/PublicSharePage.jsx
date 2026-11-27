import React, { useState, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { sharingApi } from '../services/api'
import { formatBytes, formatDate } from '../utils/formatters'
import { IconFile, IconDownload, IconLock, IconCheck, IconAlertCircle } from '../components/Icons'

export const PublicSharePage = () => {
  const { token } = useParams()
  const [share, setShare] = useState(null)
  const [password, setPassword] = useState('')
  const [isProtected, setIsProtected] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [isDownloading, setIsDownloading] = useState(false)

  const loadShareDetails = async (pwd) => {
    setIsLoading(true)
    setError(null)
    try {
      const res = await sharingApi.publicDetails(token, pwd || undefined)
      if (res.data?.success && res.data?.data) {
        setShare(res.data.data)
        setIsProtected(false)
      }
    } catch (err) {
      if (err.response?.status === 401 || err.response?.data?.message?.includes('password')) {
        setIsProtected(true)
      } else {
        setError(err.response?.data?.message || 'Shared link is invalid or has expired.')
      }
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadShareDetails()
  }, [token])

  const handlePasswordSubmit = (e) => {
    e.preventDefault()
    loadShareDetails(password)
  }

  const handleDownload = async () => {
    setIsDownloading(true)
    try {
      const res = await sharingApi.publicDownload(token, password || undefined)
      const downloadUrl = res.data?.data?.url || res.data?.data?.downloadUrl
      if (downloadUrl) {
        window.location.href = downloadUrl
      } else {
        alert('Download URL could not be generated')
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Download failed'
      alert(msg)
    } finally {
      setIsDownloading(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card" style={{ maxWidth: '480px' }}>
        <div className="auth-brand">
          <div className="sidebar-logo">CV</div>
          <span style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-main)' }}>CloudVault</span>
        </div>

        <h1 className="auth-title">Shared Document</h1>
        <p className="auth-subtitle">Secure public download access</p>

        {isLoading ? (
          <div className="loading-container" style={{ padding: '32px 0' }}>
            <div className="spinner"></div>
            <span>Validating security token...</span>
          </div>
        ) : error ? (
          <div className="alert alert-danger">
            <span>{error}</span>
          </div>
        ) : isProtected ? (
          <form onSubmit={handlePasswordSubmit}>
            <div className="alert alert-danger" style={{ marginBottom: '16px' }}>
              <IconLock size={16} />
              <span>This shared link is password-protected.</span>
            </div>

            <div className="form-group">
              <label className="form-label">Enter Access Password</label>
              <input
                type="password"
                required
                autoFocus
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="form-input"
              />
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
              Unlock Document
            </button>
          </form>
        ) : share ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ padding: '20px', backgroundColor: 'var(--bg-app)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
                <IconFile size={24} style={{ color: 'var(--color-primary)' }} />
                <div>
                  <h3 style={{ fontSize: '15px', fontWeight: 600 }}>{share.filename}</h3>
                  <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    {formatBytes(share.fileSize)} • {share.contentType}
                  </p>
                </div>
              </div>

              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between' }}>
                <span>Expires: {formatDate(share.expiresAt)}</span>
                <span>Downloads remaining: {share.downloadLimit ? share.downloadLimit - (share.accessCount || 0) : 'Unlimited'}</span>
              </div>
            </div>

            <button
              onClick={handleDownload}
              disabled={isDownloading}
              className="btn btn-primary"
              style={{ width: '100%', padding: '12px' }}
            >
              <IconDownload size={18} />
              <span>{isDownloading ? 'Retrieving S3 presigned URL...' : 'Download File'}</span>
            </button>
          </div>
        ) : null}
      </div>
    </div>
  )
}
