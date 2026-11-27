import React, { useState, useEffect } from 'react'
import { uploadsApi } from '../services/api'
import { formatBytes, formatDate } from '../utils/formatters'
import {
  IconUpload,
  IconRefresh,
  IconLayers,
  IconTrash,
} from '../components/Icons'

export const UploadPage = () => {
  const [sessions, setSessions] = useState([])
  const [isLoading, setIsLoading] = useState(true)

  const loadSessions = async () => {
    setIsLoading(true)
    try {
      const res = await uploadsApi.listSessions()
      if (res?.data?.data) {
        setSessions(res.data.data)
      } else {
        setSessions([])
      }
    } catch (err) {
      console.error('Failed to load upload sessions:', err)
      setSessions([])
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadSessions()
  }, [])

  const handleCancel = async (session) => {
    if (!window.confirm(`Cancel session for "${session.filename}"? Reserved storage quota will be freed.`)) return
    try {
      await uploadsApi.cancel(session.id)
      loadSessions()
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to cancel session'
      alert(msg)
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Upload Sessions</h1>
          <p className="page-subtitle">Track S3 presigned multipart and direct upload lifecycles</p>
        </div>

        <button onClick={loadSessions} className="btn btn-secondary btn-sm">
          <IconRefresh size={14} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="card">
        {isLoading ? (
          <div className="loading-container">
            <div className="spinner"></div>
            <span>Fetching upload sessions...</span>
          </div>
        ) : (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>File / Session</th>
                  <th>Size</th>
                  <th>Upload Type</th>
                  <th>Parts</th>
                  <th>Status</th>
                  <th>Expires At</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {sessions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="empty-state">
                      <div className="empty-state-title">No upload sessions found</div>
                      <p className="empty-state-desc">Upload files through the File Explorer to monitor session progress.</p>
                    </td>
                  </tr>
                ) : (
                  sessions.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <IconUpload size={18} style={{ color: 'var(--color-primary)' }} />
                          <div>
                            <span style={{ fontWeight: 600, display: 'block' }}>{s.filename}</span>
                            <span className="font-mono" style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                              ID: {s.id.slice(0, 8)}...
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="font-mono" style={{ fontSize: '12px' }}>
                        {formatBytes(s.fileSize)}
                      </td>
                      <td>
                        {s.isMultipart ? (
                          <span className="badge badge-info">
                            <IconLayers size={12} /> Multipart S3
                          </span>
                        ) : (
                          <span className="badge badge-neutral">Direct PUT</span>
                        )}
                      </td>
                      <td className="font-mono" style={{ fontSize: '12px' }}>
                        {s.partsUploaded ?? 0} / {s.totalParts || 1}
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            s.status === 'COMPLETED'
                              ? 'badge-success'
                              : s.status === 'UPLOADING'
                              ? 'badge-info'
                              : s.status === 'CANCELLED'
                              ? 'badge-neutral'
                              : 'badge-danger'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        {formatDate(s.expiresAt)}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {(s.status === 'INITIATED' || s.status === 'UPLOADING') && (
                          <button
                            onClick={() => handleCancel(s)}
                            className="btn btn-danger-outline btn-sm"
                          >
                            Cancel
                          </button>
                        )}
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
