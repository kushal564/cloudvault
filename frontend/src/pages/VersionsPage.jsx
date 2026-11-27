import React, { useState, useEffect } from 'react'
import { filesApi, versionsApi } from '../services/api'
import { useToast } from '../context/ToastContext'
import { formatBytes, formatDate } from '../utils/formatters'
import { IconGitBranch, IconFile, IconDownload, IconRefresh, IconCheckCircle, IconX } from '../components/Icons'

export const VersionsPage = () => {
  const { toast } = useToast()
  const [files, setFiles] = useState([])
  const [selectedFile, setSelectedFile] = useState(null)
  const [versions, setVersions] = useState([])
  const [isLoadingFiles, setIsLoadingFiles] = useState(true)
  const [isLoadingVersions, setIsLoadingVersions] = useState(false)
  const [actionMsg, setActionMsg] = useState(null)

  const loadFiles = async () => {
    setIsLoadingFiles(true)
    try {
      const res = await filesApi.list({ size: 50, sortBy: 'createdAt', sortDirection: 'desc' })
      const list = res?.data?.data?.content || []
      setFiles(list)
      if (list.length > 0 && !selectedFile) {
        setSelectedFile(list[0])
      }
    } catch (err) {
      console.error('Failed to load files for versioning:', err)
    } finally {
      setIsLoadingFiles(false)
    }
  }

  const loadVersions = async (fileId) => {
    if (!fileId) return
    setIsLoadingVersions(true)
    setActionMsg(null)
    try {
      const res = await versionsApi.list(fileId)
      setVersions(res?.data?.data || [])
    } catch (err) {
      console.error('Failed to load file versions:', err)
      setVersions([])
    } finally {
      setIsLoadingVersions(false)
    }
  }

  useEffect(() => {
    loadFiles()
  }, [])

  useEffect(() => {
    if (selectedFile) {
      loadVersions(selectedFile.id)
    }
  }, [selectedFile])

  const handleDownloadVersion = (ver) => {
    if (ver.downloadUrl) {
      window.open(ver.downloadUrl, '_blank')
    } else {
      alert('Download URL not available for this version')
    }
  }

  const handleRestoreVersion = async (ver) => {
    if (!selectedFile) return
    if (!window.confirm(`Restore file to version v${ver.versionNumber}? This will create a new current version.`)) return
    try {
      await versionsApi.restore(selectedFile.id, ver.id)
      toast.success('VERSION RESTORED', `File restored to version v${ver.versionNumber} successfully.`)
      loadVersions(selectedFile.id)
      loadFiles()
    } catch (err) {
      const errMsg = err.response?.data?.message || 'Failed to restore version'
      toast.error('RESTORE FAILED', errMsg)
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">File Versions & History</h1>
          <p className="page-subtitle">Inspect immutable file revisions, rollback changes, and download historical versions</p>
        </div>
        <button onClick={() => selectedFile && loadVersions(selectedFile.id)} className="btn btn-secondary btn-sm">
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

      <div className="versions-split-grid">
        {/* Left: File Selection List */}
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border-subtle)', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>
            Select Storage Object
          </div>
          <div style={{ maxHeight: '600px', overflowY: 'auto' }}>
            {files.map((f) => (
              <div
                key={f.id}
                onClick={() => setSelectedFile(f)}
                style={{
                  padding: '12px 18px',
                  borderBottom: '1px solid var(--table-row-border)',
                  cursor: 'pointer',
                  background: selectedFile?.id === f.id ? 'var(--accent-subtle-bg)' : 'transparent',
                  borderLeft: selectedFile?.id === f.id ? '3px solid var(--accent-color)' : '3px solid transparent',
                  transition: 'all 0.15s ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                  <IconFile size={15} style={{ color: 'var(--accent-text)', flexShrink: 0 }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {f.originalFilename || f.filename}
                  </span>
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px', display: 'flex', justifyContent: 'space-between' }}>
                  <span>{formatBytes(f.fileSize)}</span>
                  <span>v{f.currentVersion || f.versionNumber || 1}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Versions History for Selected File */}
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '16px 22px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)' }}>
                Revisions for {selectedFile?.originalFilename || selectedFile?.filename || 'File'}
              </h3>
              <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                {versions.length} revision(s) saved in S3
              </p>
            </div>
            {selectedFile && (
              <span className="badge badge-active">Current: v{selectedFile.versionNumber || 1}</span>
            )}
          </div>

          {isLoadingVersions ? (
            <div className="loading-container">
              <div className="spinner"></div>
              <span>Fetching version records...</span>
            </div>
          ) : versions.length === 0 ? (
            <div className="empty-folder-card" style={{ border: 'none', margin: '40px 0' }}>
              <IconGitBranch size={38} style={{ color: 'var(--text-dim)', marginBottom: '8px' }} />
              <div className="empty-folder-title">No additional revisions recorded</div>
              <p className="empty-folder-desc">Overwriting this file in S3 will create new immutable versions.</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>VERSION</th>
                    <th>SIZE</th>
                    <th>SHA-256 CHECKSUM</th>
                    <th>CREATED AT</th>
                    <th>STATUS</th>
                    <th style={{ textAlign: 'right' }}>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {versions.map((ver) => {
                    const isLatest = ver.versionNumber === (selectedFile?.currentVersion ?? selectedFile?.versionNumber)
                    const verChecksum = ver.checksumSha256 || ver.checksum
                    return (
                      <tr key={ver.id || ver.versionNumber}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600, color: 'var(--text-primary)' }}>
                            <IconGitBranch size={15} style={{ color: 'var(--accent-text)' }} />
                            <span>v{ver.versionNumber}</span>
                            {isLatest && <span className="badge badge-free">CURRENT</span>}
                          </div>
                        </td>
                        <td>{formatBytes(ver.fileSize)}</td>
                        <td style={{ fontFamily: 'monospace', fontSize: '11px', color: 'var(--text-muted)' }}>
                          {verChecksum ? `${verChecksum.substring(0, 10)}...` : '—'}
                        </td>
                        <td style={{ color: 'var(--text-secondary)' }}>{formatDate(ver.createdAt)}</td>
                        <td>
                          <span className="badge badge-active">{ver.status || 'ACTIVE'}</span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '6px' }}>
                            <button
                              onClick={() => handleDownloadVersion(ver)}
                              className="btn btn-secondary btn-sm"
                              title="Download this version"
                            >
                              <IconDownload size={13} />
                              <span>Download</span>
                            </button>
                            {!isLatest && (
                              <button
                                onClick={() => handleRestoreVersion(ver)}
                                className="btn btn-primary btn-sm"
                                title="Rollback to this version"
                              >
                                <span>Restore</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
