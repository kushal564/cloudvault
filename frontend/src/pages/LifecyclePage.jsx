import React, { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { lifecycleApi } from '../services/api'
import { useToast } from '../context/ToastContext'
import { formatBytes, formatDate } from '../utils/formatters'
import { IconTrash, IconRefresh, IconFile, IconCheckCircle } from '../components/Icons'

export const LifecyclePage = () => {
  const { toast } = useToast()
  const { refreshStorageUsage } = useAuth()
  const [deletedFiles, setDeletedFiles] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [actionMsg, setActionMsg] = useState(null)

  const loadRecycleBin = async () => {
    setIsLoading(true)
    try {
      const res = await lifecycleApi.recycleBin()
      setDeletedFiles(res?.data?.data || [])
    } catch (err) {
      console.error('Failed to load recycle bin:', err)
      setDeletedFiles([])
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadRecycleBin()
  }, [])

  const handleRestore = async (file) => {
    const fname = file.originalFilename || file.filename
    try {
      await lifecycleApi.restore(file.id || file.fileId)
      toast.success('FILE RESTORED', `File "${fname}" restored successfully.`)
      await Promise.all([refreshStorageUsage(), loadRecycleBin()])
    } catch (err) {
      const errMsg = err.response?.data?.message || 'Failed to restore file'
      toast.error('RESTORE FAILED', errMsg)
    }
  }

  const handlePurge = async (file) => {
    const fname = file.originalFilename || file.filename
    if (!window.confirm(`Permanently purge "${fname}" from S3 and database? This action CANNOT be undone.`)) return
    try {
      await lifecycleApi.purge(file.id || file.fileId)
      toast.success('FILE PURGED', `File "${fname}" permanently purged from storage.`)
      await Promise.all([refreshStorageUsage(), loadRecycleBin()])
    } catch (err) {
      const errMsg = err.response?.data?.message || 'Failed to purge file'
      toast.error('PURGE FAILED', errMsg)
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Lifecycle & Trash</h1>
          <p className="page-subtitle">Restore soft-deleted files or permanently purge objects from S3 and PostgreSQL</p>
        </div>
        <button onClick={loadRecycleBin} className="btn btn-secondary btn-sm">
          <IconRefresh size={14} />
          <span>Refresh</span>
        </button>
      </div>

      {actionMsg && (
        <div className="alert alert-success">
          <IconCheckCircle size={16} />
          <span>{actionMsg}</span>
        </div>
      )}

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {deletedFiles.length === 0 ? (
          <div className="empty-folder-card" style={{ border: 'none', margin: '40px 0' }}>
            <IconTrash size={40} style={{ color: 'var(--text-muted)', marginBottom: '8px' }} />
            <div className="empty-folder-title">Recycle bin is empty</div>
            <p className="empty-folder-desc">Files moved to trash will remain recoverable here before permanent archival or purge.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>FILE NAME</th>
                  <th>CONTENT TYPE</th>
                  <th>SIZE</th>
                  <th>DELETED AT</th>
                  <th>EXPIRES AT</th>
                  <th style={{ textAlign: 'right' }}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {deletedFiles.map((file) => (
                  <tr key={file.id || file.fileId}>
                    <td>
                      <div className="table-file-name">
                        <IconFile size={16} style={{ color: 'var(--danger-text)', flexShrink: 0 }} />
                        <span>{file.originalFilename || file.filename}</span>
                      </div>
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>{file.contentType || 'application/octet-stream'}</td>
                    <td>{formatBytes(file.fileSize)}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{formatDate(file.deletedAt)}</td>
                    <td style={{ color: 'var(--text-muted)' }}>
                      {file.expiresAt ? formatDate(file.expiresAt) : `${file.daysRemainingUntilPurge ?? 30} days left`}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '6px' }}>
                        <button
                          onClick={() => handleRestore(file)}
                          className="btn btn-secondary btn-sm"
                        >
                          Restore
                        </button>
                        <button
                          onClick={() => handlePurge(file)}
                          className="btn btn-danger btn-sm"
                        >
                          Purge
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
