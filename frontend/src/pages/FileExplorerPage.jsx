import React, { useState, useEffect, useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import { filesApi, foldersApi, uploadsApi, sharingApi, resolveStorageUrl } from '../services/api'
import { useToast } from '../context/ToastContext'
import { formatBytes, formatDate } from '../utils/formatters'
import { FilePreviewModal } from '../components/FilePreviewModal'
import {
  IconFolder,
  IconFolderPlus,
  IconFile,
  IconCloudUpload,
  IconDownload,
  IconTrash,
  IconShare,
  IconSearch,
  IconRefresh,
  IconChevronRight,
  IconInfo,
  IconEye,
  IconX,
  IconCopy,
  IconCheck,
} from '../components/Icons'

export const FileExplorerPage = () => {
  const { toast } = useToast()
  const { refreshStorageUsage } = useAuth()
  const [files, setFiles] = useState([])
  const [folders, setFolders] = useState([])
  const [currentFolder, setCurrentFolder] = useState(null)
  const [breadcrumbs, setBreadcrumbs] = useState([{ id: null, name: 'Root' }])
  const [searchQuery, setSearchQuery] = useState('')
  const [contentTypeFilter, setContentTypeFilter] = useState('')
  const [isLoading, setIsLoading] = useState(true)

  // Direct Upload Modal State
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false)
  const [selectedFile, setSelectedFile] = useState(null)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadError, setUploadError] = useState(null)
  const fileInputRef = useRef(null)

  // New Folder Modal State
  const [isCreateFolderOpen, setIsCreateFolderOpen] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const [folderError, setFolderError] = useState(null)

  // File Preview & Details Modals State
  const [previewFile, setPreviewFile] = useState(null)
  const [detailsFile, setDetailsFile] = useState(null)

  // Share File Modal State
  const [shareFile, setShareFile] = useState(null)
  const [shareExpiryHours, setShareExpiryHours] = useState('24')
  const [sharePassword, setSharePassword] = useState('')
  const [generatedShareLink, setGeneratedShareLink] = useState(null)
  const [isSharing, setIsSharing] = useState(false)
  const [copiedShare, setCopiedShare] = useState(false)

  const loadData = async () => {
    setIsLoading(true)
    try {
      const folderId = currentFolder?.id || undefined
      const [filesRes, foldersRes] = await Promise.allSettled([
        filesApi.list({
          folderId,
          rootOnly: !folderId,
          query: searchQuery.trim() || undefined,
          contentType: contentTypeFilter || undefined,
          size: 100,
          sortBy: 'createdAt',
          sortDirection: 'desc',
        }),
        foldersApi.list({ parentFolderId: folderId }),
      ])

      if (filesRes.status === 'fulfilled' && filesRes.value?.data?.data?.content) {
        setFiles(filesRes.value.data.data.content)
      } else {
        setFiles([])
      }

      if (foldersRes.status === 'fulfilled' && foldersRes.value?.data?.data) {
        setFolders(foldersRes.value.data.data)
      } else {
        setFolders([])
      }
    } catch (err) {
      console.error('Failed to load explorer items:', err)
      setFiles([])
      setFolders([])
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [currentFolder, contentTypeFilter])

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    loadData()
  }

  const navigateToFolder = (target) => {
    if (!target || !target.id) {
      setCurrentFolder(null)
      setBreadcrumbs([{ id: null, name: 'Root' }])
    } else {
      setCurrentFolder(target)
      const existingIdx = breadcrumbs.findIndex((b) => b.id === target.id)
      if (existingIdx !== -1) {
        setBreadcrumbs(breadcrumbs.slice(0, existingIdx + 1))
      } else {
        setBreadcrumbs([...breadcrumbs, { id: target.id, name: target.name }])
      }
    }
  }

  const handleCreateFolder = async (e) => {
    e.preventDefault()
    const folderName = newFolderName.trim()
    if (!folderName) return
    setFolderError(null)
    try {
      await foldersApi.create({
        name: folderName,
        parentFolderId: currentFolder?.id || null,
      })
      toast.success('FOLDER CREATED', `Folder "${folderName}" has been created successfully.`)
      setNewFolderName('')
      setIsCreateFolderOpen(false)
      loadData()
    } catch (err) {
      const errMsg = err.response?.data?.message || 'Failed to create folder'
      setFolderError(errMsg)
      toast.error('FOLDER FAILED', errMsg)
    }
  }

  const handleDeleteFolder = async (folder, e) => {
    if (e) e.stopPropagation()
    if (!window.confirm(`Delete folder "${folder.name}" and all its contents?`)) return
    try {
      await foldersApi.delete(folder.id)
      toast.success('FOLDER DELETED', `Folder "${folder.name}" has been deleted.`)
      await Promise.all([refreshStorageUsage(), loadData()])
    } catch (err) {
      const errMsg = err.response?.data?.message || 'Failed to delete folder'
      alert(errMsg)
      toast.error('DELETE FAILED', errMsg)
    }
  }

  const handleDownload = async (file, e) => {
    if (e) e.stopPropagation()
    try {
      const res = await filesApi.download(file.id)
      const downloadUrl = res.data?.data?.url || res.data?.data?.downloadUrl
      if (downloadUrl) {
        window.open(downloadUrl, '_blank')
        refreshStorageUsage()
      } else {
        alert('Download URL not returned by storage engine')
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to generate download URL')
    }
  }

  const handleDeleteFile = async (file, e) => {
    if (e) e.stopPropagation()
    const fname = file.originalFilename || file.filename
    if (!window.confirm(`Move "${fname}" to recycle bin?`)) return
    try {
      await filesApi.delete(file.id)
      toast.success('FILE DELETED', `File "${fname}" has been moved to recycle bin.`)
      await Promise.all([refreshStorageUsage(), loadData()])
    } catch (err) {
      const errMsg = err.response?.data?.message || 'Failed to delete file'
      alert(errMsg)
      toast.error('DELETE FAILED', errMsg)
    }
  }

  const handleDirectUpload = async (e) => {
    e.preventDefault()
    if (!selectedFile) return
    const currentFileName = selectedFile.name
    setIsUploading(true)
    setUploadError(null)
    setUploadProgress(10)

    let sessionId = null

    try {
      // 1. Initiate upload
      const initRes = await uploadsApi.initiate({
        filename: currentFileName,
        fileSize: selectedFile.size,
        contentType: selectedFile.type || 'application/octet-stream',
        folderId: currentFolder?.id || null,
      })
      const uploadSession = initRes.data.data
      sessionId = uploadSession.sessionId || uploadSession.id || uploadSession.uploadId
      setUploadProgress(35)

      // 2. Upload binary payload to presigned URL
      const rawPutUrl = uploadSession.presignedUrl || uploadSession.singleUploadUrl?.url || uploadSession.partUrls?.[0]?.uploadUrl
      if (!rawPutUrl) {
        throw new Error('Storage provider did not return an upload URL')
      }
      const putUrl = resolveStorageUrl(rawPutUrl)
      const uploadHeaders = {}
      if (uploadSession.singleUploadUrl?.headers?.['Content-Type']) {
        uploadHeaders['Content-Type'] = uploadSession.singleUploadUrl.headers['Content-Type']
      } else if (selectedFile.type) {
        uploadHeaders['Content-Type'] = selectedFile.type
      }

      const putRes = await fetch(putUrl, {
        method: 'PUT',
        body: selectedFile,
        headers: uploadHeaders,
      })

      if (!putRes.ok) {
        const errText = await putRes.text().catch(() => '')
        throw new Error(`Storage transfer failed (HTTP ${putRes.status}): ${errText || putRes.statusText || 'Upload rejected by storage provider'}`)
      }
      setUploadProgress(80)

      // 3. Complete upload with backend storage verification
      await uploadsApi.complete(sessionId)
      setUploadProgress(100)

      toast.success('UPLOAD SUCCESSFUL', `Your file "${currentFileName}" has been uploaded successfully.`)
      setIsUploadModalOpen(false)
      setSelectedFile(null)
      await Promise.all([refreshStorageUsage(), loadData()])
    } catch (err) {
      console.error('Upload failed:', err)
      if (sessionId) {
        try {
          await uploadsApi.cancel(sessionId)
        } catch (cancelErr) {
          console.warn('Failed to cancel aborted upload session:', cancelErr)
        }
      }
      let errorMsg = err.response?.data?.message || err.message || 'Failed to complete storage upload'
      if (errorMsg === 'Failed to fetch' || errorMsg.includes('Failed to fetch')) {
        errorMsg = 'Direct S3 transfer blocked by browser. Please ensure you are accessing via http://localhost:5173 (not 127.0.0.1) and disable any ad blockers / Brave Shields for S3 cross-origin PUT requests.'
      }
      setUploadError(errorMsg)
      toast.error('UPLOAD FAILED', `Unable to upload "${currentFileName}": ${errorMsg}`)
      await Promise.all([refreshStorageUsage(), loadData()])
    } finally {
      setIsUploading(false)
    }
  }

  const handleCreateShare = async (e) => {
    e.preventDefault()
    if (!shareFile) return
    setIsSharing(true)
    try {
      const res = await sharingApi.create(shareFile.id, {
        expiresInHours: parseInt(shareExpiryHours, 10),
        password: sharePassword.trim() || undefined,
      })
      const shareData = res.data.data
      const fullUrl = `${window.location.origin}/shares/public/${shareData.token}`
      setGeneratedShareLink(fullUrl)
      toast.success('SHARE CREATED', `Share link generated for "${shareFile.originalFilename}".`)
    } catch (err) {
      const errMsg = err.response?.data?.message || 'Failed to create share link'
      alert(errMsg)
      toast.error('SHARE FAILED', errMsg)
    } finally {
      setIsSharing(false)
    }
  }

  return (
    <div>
      {/* Top Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Files & Storage Objects</h1>
          <p className="page-subtitle">Manage metadata, presigned URLs, previews, folders and document indexing.</p>
        </div>
        <div className="page-actions">
          <button onClick={() => setIsCreateFolderOpen(true)} className="btn btn-secondary">
            <IconFolderPlus size={16} />
            <span>New Folder</span>
          </button>
          <button onClick={() => setIsUploadModalOpen(true)} className="btn btn-primary">
            <IconCloudUpload size={16} />
            <span>Direct S3 Upload</span>
          </button>
        </div>
      </div>

      {/* Explorer Search & Filter Toolbar */}
      <div className="explorer-toolbar">
        {/* Breadcrumb Navigation */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', minWidth: 0 }}>
          {breadcrumbs.map((b, i) => (
            <React.Fragment key={b.id || 'root'}>
              {i > 0 && <IconChevronRight size={14} style={{ color: 'var(--text-muted)' }} />}
              <button
                onClick={() => navigateToFolder(b)}
                className={`breadcrumb-pill ${i === breadcrumbs.length - 1 ? 'active' : ''}`}
              >
                {b.name}
              </button>
            </React.Fragment>
          ))}
        </div>

        {/* Search, Content Type, and Refresh */}
        <div className="toolbar-search-group">
          <form onSubmit={handleSearchSubmit} className="search-input-wrapper">
            <IconSearch size={15} />
            <input
              type="text"
              placeholder="Search files or checksum..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="search-input"
            />
          </form>

          <select
            value={contentTypeFilter}
            onChange={(e) => setContentTypeFilter(e.target.value)}
            className="select-input"
          >
            <option value="">All Types</option>
            <option value="application/pdf">PDF Documents</option>
            <option value="image/">Images</option>
            <option value="text/">Text & Markdown</option>
            <option value="application/json">Data / JSON</option>
            <option value="application/zip">Archives</option>
          </select>

          <button
            onClick={loadData}
            className="btn-icon-only"
            title="Refresh Files"
          >
            <IconRefresh size={16} />
          </button>
        </div>
      </div>

      {/* ============================================================
          FOLDERS Section
          ============================================================ */}
      <div className="section-subheader">
        <span className="section-subheader-title">FOLDERS</span>
        <span className="section-subheader-count">{folders.length} {folders.length === 1 ? 'folder' : 'folders'}</span>
      </div>

      {folders.length === 0 ? (
        <div className="empty-folder-card">
          <div className="empty-folder-icon">
            <IconFolder size={42} />
          </div>
          <div className="empty-folder-title">No folders here yet</div>
          <p className="empty-folder-desc">Organize your storage objects with nested directories.</p>
          <button
            onClick={() => setIsCreateFolderOpen(true)}
            className="btn btn-secondary btn-sm"
          >
            <IconFolderPlus size={14} />
            <span>Create Folder</span>
          </button>
        </div>
      ) : (
        <div className="folder-grid">
          {folders.map((folder) => (
            <div
              key={folder.id}
              onClick={() => navigateToFolder(folder)}
              className="folder-card"
            >
              <div className="folder-card-info">
                <IconFolder size={20} style={{ color: 'var(--accent-text)', flexShrink: 0 }} />
                <span className="folder-card-name" title={folder.name}>
                  {folder.name}
                </span>
              </div>
              <button
                onClick={(e) => handleDeleteFolder(folder, e)}
                className="btn-icon-only btn-icon-only-danger"
                title="Delete folder"
                style={{ padding: '4px', border: 'none', background: 'transparent' }}
              >
                <IconTrash size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* ============================================================
          FILES Section
          ============================================================ */}
      <div className="section-subheader">
        <span className="section-subheader-title">FILES</span>
        <span className="section-subheader-count">{files.length} {files.length === 1 ? 'file' : 'files'}</span>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {files.length === 0 ? (
          <div className="empty-folder-card" style={{ border: 'none', margin: '20px 0' }}>
            <div className="empty-folder-icon">
              <IconFile size={42} />
            </div>
            <div className="empty-folder-title">No files found in this directory.</div>
            <button
              onClick={() => setIsUploadModalOpen(true)}
              className="btn btn-secondary btn-sm"
              style={{ marginTop: '8px' }}
            >
              <IconCloudUpload size={14} />
              <span>Upload a file now</span>
            </button>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table files-table">
              <thead>
                <tr>
                  <th>FILE NAME</th>
                  <th>CONTENT TYPE</th>
                  <th>SIZE</th>
                  <th>VERSION</th>
                  <th>UPLOAD DATE</th>
                  <th>STATUS</th>
                  <th>CHECKSUM (SHA-256)</th>
                  <th style={{ textAlign: 'right' }}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {files.map((file) => {
                  const fname = file.originalFilename || file.filename
                  const checksum = file.checksum || file.checksumSha256
                  const version = file.currentVersion || file.versionNumber || 1
                  const status = file.fileStatus || file.status || 'ACTIVE'
                  return (
                    <tr key={file.id}>
                      <td className="table-col-name">
                        <button
                          type="button"
                          onClick={() => setPreviewFile(file)}
                          className="table-file-trigger"
                          title={`Open / Preview "${fname}"`}
                        >
                          <IconFile size={16} style={{ color: 'var(--accent-text)', flexShrink: 0 }} />
                          <span className="table-file-label">{fname}</span>
                        </button>
                      </td>
                      <td className="table-col-mime" style={{ color: 'var(--text-secondary)' }}>
                        {file.contentType || 'application/octet-stream'}
                      </td>
                      <td className="table-col-nowrap">{formatBytes(file.fileSize)}</td>
                      <td className="table-col-nowrap">v{version}</td>
                      <td className="table-col-date" style={{ color: 'var(--text-secondary)' }}>
                        {formatDate(file.createdAt)}
                      </td>
                      <td className="table-col-nowrap">
                        <span className="badge badge-active">{status}</span>
                      </td>
                      <td className="table-col-checksum" style={{ fontFamily: 'monospace', fontSize: '11px', color: 'var(--text-muted)' }}>
                        {checksum ? `${checksum.substring(0, 10)}...` : '—'}
                      </td>
                      <td className="table-col-actions" style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '4px' }}>
                          <button
                            onClick={() => setPreviewFile(file)}
                            className="btn-icon-only"
                            title="Open / Preview"
                            aria-label={`Open / Preview ${fname}`}
                          >
                            <IconEye size={14} />
                          </button>
                          <button
                            onClick={(e) => handleDownload(file, e)}
                            className="btn-icon-only"
                            title="Download presigned"
                            aria-label={`Download ${fname}`}
                          >
                            <IconDownload size={14} />
                          </button>
                          <button
                            onClick={() => {
                              setShareFile(file)
                              setGeneratedShareLink(null)
                            }}
                            className="btn-icon-only"
                            title="Share Link"
                            aria-label={`Share ${fname}`}
                          >
                            <IconShare size={14} />
                          </button>
                          <button
                            onClick={() => setDetailsFile(file)}
                            className="btn-icon-only"
                            title="File Details"
                            aria-label={`Details ${fname}`}
                          >
                            <IconInfo size={14} />
                          </button>
                          <button
                            onClick={(e) => handleDeleteFile(file, e)}
                            className="btn-icon-only btn-icon-only-danger"
                            title="Move to trash"
                            aria-label={`Move ${fname} to trash`}
                          >
                            <IconTrash size={14} />
                          </button>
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

      {/* File Preview Modal */}
      {previewFile && (
        <FilePreviewModal
          file={previewFile}
          onClose={() => setPreviewFile(null)}
          onDownload={handleDownload}
        />
      )}

      {/* Direct S3 Upload Modal */}
      {isUploadModalOpen && (
        <div className="modal-overlay" onClick={() => !isUploading && setIsUploadModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Direct S3 Upload</h3>
              <button
                onClick={() => !isUploading && setIsUploadModalOpen(false)}
                className="btn-icon-only"
              >
                <IconX size={16} />
              </button>
            </div>
            <form onSubmit={handleDirectUpload}>
              <div className="modal-body">
                {uploadError && (
                  <div className="alert alert-danger">
                    <span>{uploadError}</span>
                  </div>
                )}

                <div
                  className="dropzone"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      if (e.target.files?.[0]) setSelectedFile(e.target.files[0])
                    }}
                  />
                  <div style={{ color: 'var(--accent-text)', marginBottom: '8px' }}>
                    <IconCloudUpload size={32} />
                  </div>
                  {selectedFile ? (
                    <div>
                      <div className="dropzone-title">{selectedFile.name}</div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        {formatBytes(selectedFile.size)} • {selectedFile.type || 'unknown type'}
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="dropzone-title">Click or drop file to upload</div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                        Uploading to: {currentFolder ? currentFolder.name : 'Root directory'}
                      </div>
                    </div>
                  )}
                </div>

                {isUploading && (
                  <div style={{ marginTop: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                      <span>Streaming to S3...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="sidebar-progress-bg" style={{ height: '6px' }}>
                      <div className="sidebar-progress-fill" style={{ width: `${uploadProgress}%` }}></div>
                    </div>
                  </div>
                )}
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => setIsUploadModalOpen(false)}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!selectedFile || isUploading}
                  className="btn btn-primary"
                >
                  {isUploading ? 'Uploading...' : 'Start Upload'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Folder Modal */}
      {isCreateFolderOpen && (
        <div className="modal-overlay" onClick={() => setIsCreateFolderOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Create New Folder</h3>
              <button onClick={() => setIsCreateFolderOpen(false)} className="btn-icon-only">
                <IconX size={16} />
              </button>
            </div>
            <form onSubmit={handleCreateFolder}>
              <div className="modal-body">
                {folderError && (
                  <div className="alert alert-danger">
                    <span>{folderError}</span>
                  </div>
                )}
                <div className="form-group">
                  <label className="form-label">FOLDER NAME</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Invoices, Reports, Media"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    className="form-input"
                    autoFocus
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  onClick={() => setIsCreateFolderOpen(false)}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Create Folder
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Share File Modal */}
      {shareFile && (
        <div className="modal-overlay" onClick={() => setShareFile(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Share "{shareFile.originalFilename || shareFile.filename}"</h3>
              <button onClick={() => setShareFile(null)} className="btn-icon-only">
                <IconX size={16} />
              </button>
            </div>
            <div className="modal-body">
              {generatedShareLink ? (
                <div>
                  <div className="alert alert-success">
                    <span>Public share link generated successfully!</span>
                  </div>
                  <div className="form-group">
                    <label className="form-label">SHAREABLE URL</label>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input
                        type="text"
                        readOnly
                        value={generatedShareLink}
                        className="form-input"
                        style={{ fontFamily: 'monospace', fontSize: '12px' }}
                      />
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(generatedShareLink)
                          setCopiedShare(true)
                          setTimeout(() => setCopiedShare(false), 2000)
                        }}
                        className="btn btn-secondary"
                      >
                        {copiedShare ? <IconCheck size={14} /> : <IconCopy size={14} />}
                        <span>{copiedShare ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleCreateShare}>
                  <div className="form-group">
                    <label className="form-label">EXPIRATION</label>
                    <select
                      value={shareExpiryHours}
                      onChange={(e) => setShareExpiryHours(e.target.value)}
                      className="form-input"
                    >
                      <option value="1">1 hour</option>
                      <option value="24">24 hours (1 day)</option>
                      <option value="72">3 days</option>
                      <option value="168">7 days</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">PASSWORD PROTECTION (OPTIONAL)</label>
                    <input
                      type="password"
                      placeholder="Leave blank for open public access"
                      value={sharePassword}
                      onChange={(e) => setSharePassword(e.target.value)}
                      className="form-input"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isSharing}
                    className="btn btn-primary"
                    style={{ width: '100%', marginTop: '8px' }}
                  >
                    {isSharing ? 'Generating Link...' : 'Create Secure Share Link'}
                  </button>
                </form>
              )}
            </div>
            <div className="modal-footer">
              <button onClick={() => setShareFile(null)} className="btn btn-secondary">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* File Details Modal */}
      {detailsFile && (
        <div className="modal-overlay" onClick={() => setDetailsFile(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Storage Object Details</h3>
              <button onClick={() => setDetailsFile(null)} className="btn-icon-only">
                <IconX size={16} />
              </button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '13px' }}>
                <div>
                  <span className="form-label">File Name</span>
                  <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                    {detailsFile.originalFilename || detailsFile.filename}
                  </span>
                </div>
                <div>
                  <span className="form-label">Size</span>
                  <span>{formatBytes(detailsFile.fileSize)}</span>
                </div>
                <div>
                  <span className="form-label">Content Type</span>
                  <span>{detailsFile.contentType}</span>
                </div>
                <div>
                  <span className="form-label">SHA-256 Checksum</span>
                  <span style={{ fontFamily: 'monospace', fontSize: '11px', color: 'var(--accent-text)', wordBreak: 'break-all' }}>
                    {detailsFile.checksum || detailsFile.checksumSha256 || 'N/A'}
                  </span>
                </div>
                <div>
                  <span className="form-label">S3 Storage Key</span>
                  <span style={{ fontFamily: 'monospace', fontSize: '11px', color: 'var(--text-secondary)', wordBreak: 'break-all' }}>
                    {detailsFile.objectKey || detailsFile.storageKey || 'N/A'}
                  </span>
                </div>
                <div>
                  <span className="form-label">Upload Timestamp</span>
                  <span>{formatDate(detailsFile.createdAt)}</span>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button onClick={() => setDetailsFile(null)} className="btn btn-secondary">
                Close
              </button>
              <button onClick={() => handleDownload(detailsFile)} className="btn btn-primary">
                <IconDownload size={14} />
                <span>Download Object</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
