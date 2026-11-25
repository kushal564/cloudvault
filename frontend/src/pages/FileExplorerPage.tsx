import React, { useState, useEffect, useRef } from 'react'
import { filesApi, foldersApi, uploadsApi, sharingApi, versionsApi } from '../lib/api'
import {
  FolderPlus,
  UploadCloud,
  Search,
  FileText,
  FileImage,
  FileCode,
  FileArchive,
  Download,
  Trash2,
  Share2,
  ChevronRight,
  Folder as FolderIcon,
  RefreshCw,
  CheckCircle2,
  X,
  Copy,
  Edit2,
  Info,
  History,
  MoreVertical,
  Calendar,
  Layers,
  ArrowRight,
} from 'lucide-react'

export const FileExplorerPage: React.FC = () => {
  const [files, setFiles] = useState<any[]>([])
  const [folders, setFolders] = useState<any[]>([])
  const [currentFolderId, setCurrentFolderId] = useState<string | undefined>(undefined)
  const [breadcrumbs, setBreadcrumbs] = useState<any[]>([{ id: undefined, name: 'Root' }])
  const [search, setSearch] = useState('')
  const [contentTypeFilter, setContentTypeFilter] = useState('')
  const [isLoading, setIsLoading] = useState(true)

  // Upload modal state
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [uploadProgress, setUploadProgress] = useState<number>(0)
  const [uploadStatusText, setUploadStatusText] = useState('')
  const [isUploading, setIsUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Create folder modal state
  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')

  // Rename folder modal state
  const [renameFolderTarget, setRenameFolderTarget] = useState<any | null>(null)
  const [renameFolderName, setRenameFolderName] = useState('')

  // Rename file modal state
  const [renameFileTarget, setRenameFileTarget] = useState<any | null>(null)
  const [renameFileName, setRenameFileName] = useState('')

  // File Details modal state
  const [detailsFile, setDetailsFile] = useState<any | null>(null)

  // File Versions modal state
  const [versionsFile, setVersionsFile] = useState<any | null>(null)
  const [fileVersions, setFileVersions] = useState<any[]>([])
  const [isLoadingVersions, setIsLoadingVersions] = useState(false)

  // Share modal state
  const [shareFile, setShareFile] = useState<any | null>(null)
  const [shareExpiryHours, setShareExpiryHours] = useState('24')
  const [sharePassword, setSharePassword] = useState('')
  const [generatedShareLink, setGeneratedShareLink] = useState<string | null>(null)
  const [isSharing, setIsSharing] = useState(false)

  // Active folder menu dropdown state
  const [activeFolderMenuId, setActiveFolderMenuId] = useState<string | null>(null)

  const loadData = async () => {
    setIsLoading(true)
    try {
      const [filesRes, foldersRes] = await Promise.allSettled([
        filesApi.list({
          folderId: currentFolderId,
          rootOnly: !currentFolderId && !search.trim(),
          query: search.trim() || undefined,
          contentType: contentTypeFilter || undefined,
        }),
        foldersApi.list({ parentFolderId: currentFolderId }),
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
    } catch (err: any) {
      console.error('Failed to load files and folders:', err)
      setFiles([])
      setFolders([])
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [currentFolderId, contentTypeFilter])

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    loadData()
  }

  const navigateToFolder = (folder: { id?: string; name: string }) => {
    setCurrentFolderId(folder.id)
    setActiveFolderMenuId(null)
    if (!folder.id) {
      setBreadcrumbs([{ id: undefined, name: 'Root' }])
    } else {
      const idx = breadcrumbs.findIndex((b) => b.id === folder.id)
      if (idx !== -1) {
        setBreadcrumbs(breadcrumbs.slice(0, idx + 1))
      } else {
        setBreadcrumbs([...breadcrumbs, folder])
      }
    }
  }

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newFolderName.trim()) return
    try {
      await foldersApi.create({ name: newFolderName.trim(), parentFolderId: currentFolderId })
      setNewFolderName('')
      setIsFolderModalOpen(false)
      loadData()
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to create folder'
      alert(msg)
    }
  }

  const handleRenameFolder = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!renameFolderTarget || !renameFolderName.trim()) return
    try {
      await foldersApi.update(renameFolderTarget.id, { name: renameFolderName.trim() })
      setRenameFolderTarget(null)
      setRenameFolderName('')
      loadData()
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to rename folder'
      alert(msg)
    }
  }

  const handleDeleteFolder = async (folder: any) => {
    if (!confirm(`Are you sure you want to delete folder "${folder.name}"?`)) return
    try {
      await foldersApi.delete(folder.id)
      setActiveFolderMenuId(null)
      loadData()
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to delete folder'
      alert(msg)
    }
  }

  const handleRenameFile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!renameFileTarget || !renameFileName.trim()) return
    try {
      await filesApi.update(renameFileTarget.id, { filename: renameFileName.trim() })
      setRenameFileTarget(null)
      setRenameFileName('')
      loadData()
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to rename file'
      alert(msg)
    }
  }

  const handleOpenVersions = async (file: any) => {
    setVersionsFile(file)
    setIsLoadingVersions(true)
    try {
      const res = await versionsApi.list(file.id)
      if (res?.data?.data) {
        setFileVersions(res.data.data)
      } else {
        setFileVersions([])
      }
    } catch (err: any) {
      console.error('Failed to load versions:', err)
      setFileVersions([])
    } finally {
      setIsLoadingVersions(false)
    }
  }

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedFile) return

    setIsUploading(true)
    setUploadProgress(10)
    setUploadStatusText('Initiating storage upload session...')

    try {
      const initRes = await uploadsApi.initiate({
        filename: selectedFile.name,
        contentType: selectedFile.type || 'application/octet-stream',
        fileSize: selectedFile.size,
        folderId: currentFolderId,
      })

      const session = initRes.data.data
      setUploadProgress(30)
      setUploadStatusText('Uploading binary data directly to object storage...')

      const uploadUrl = session.presignedUrl || session.singleUploadUrl?.url
      if (uploadUrl) {
        const uploadResponse = await fetch(uploadUrl, {
          method: 'PUT',
          headers: {
            'Content-Type': selectedFile.type || 'application/octet-stream',
          },
          body: selectedFile,
        })
        if (!uploadResponse.ok) {
          throw new Error('Storage provider rejected direct binary upload (' + uploadResponse.status + ')')
        }
      } else if (session.partUrls && session.partUrls.length > 0) {
        for (const part of session.partUrls) {
          await fetch(part.uploadUrl, {
            method: 'PUT',
            body: selectedFile,
          })
          await uploadsApi.recordPart(session.sessionId, {
            partNumber: part.partNumber,
            etag: '"demo-etag"',
            size: selectedFile.size,
          })
        }
      }

      setUploadProgress(85)
      setUploadStatusText('Verifying stored object & committing metadata...')

      await uploadsApi.complete(session.sessionId, {})
      setUploadProgress(100)
      setUploadStatusText('Upload successful! Document processing queued.')

      setTimeout(() => {
        setIsUploadModalOpen(false)
        setSelectedFile(null)
        setUploadProgress(0)
        setIsUploading(false)
        loadData()
      }, 700)
    } catch (err: any) {
      console.error('File upload error:', err)
      const errorMsg = err.response?.data?.message || err.message || 'Upload failed'
      alert(errorMsg)
      setIsUploading(false)
      setUploadProgress(0)
      setUploadStatusText('')
    }
  }

  const handleDownload = async (file: any) => {
    try {
      const res = await filesApi.download(file.id)
      const downloadUrl = res.data?.data?.url || res.data?.data?.downloadUrl
      if (downloadUrl) {
        window.open(downloadUrl, '_blank')
      } else {
        alert('Download URL not available')
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to get download URL'
      alert(msg)
    }
  }

  const handleDelete = async (fileId: string) => {
    if (!confirm('Are you sure you want to move this file to the recycle bin?')) return
    try {
      await filesApi.delete(fileId)
      loadData()
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to delete file'
      alert(msg)
    }
  }

  const handleCreateShare = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!shareFile) return
    setIsSharing(true)
    try {
      const expiresAt = new Date(Date.now() + parseInt(shareExpiryHours) * 3600 * 1000).toISOString()
      const res = await sharingApi.create(shareFile.id, {
        expiresAt,
        password: sharePassword || undefined,
      })
      if (res.data?.data?.shareUrl) {
        setGeneratedShareLink(res.data.data.shareUrl)
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to create share link'
      alert(msg)
    } finally {
      setIsSharing(false)
    }
  }

  const formatBytes = (bytes: number) => {
    if (!bytes || bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    const precision = i >= 2 ? 2 : 1
    return `${(bytes / Math.pow(k, i)).toFixed(precision)} ${sizes[i]}`
  }

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '—'
    const d = new Date(dateStr)
    return d.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  }

  const getFileIcon = (contentType: string) => {
    if (contentType?.includes('pdf') || contentType?.includes('text')) return <FileText className="w-5 h-5 text-indigo-500" />
    if (contentType?.includes('image')) return <FileImage className="w-5 h-5 text-emerald-500" />
    if (contentType?.includes('zip') || contentType?.includes('tar')) return <FileArchive className="w-5 h-5 text-amber-500" />
    return <FileCode className="w-5 h-5 text-slate-500" />
  }

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Top action row (A. Page header) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Files & Storage Objects</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Manage metadata, presigned URLs, folders and document indexing.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsFolderModalOpen(true)}
            className="btn-secondary text-xs flex items-center gap-2"
          >
            <FolderPlus className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            New Folder
          </button>
          <button
            onClick={() => setIsUploadModalOpen(true)}
            className="btn-primary text-xs flex items-center gap-2"
          >
            <UploadCloud className="w-4 h-4" />
            Direct S3 Upload
          </button>
        </div>
      </div>

      {/* B. Breadcrumb navigation & Search Filter Bar */}
      <div className="card p-4 flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Breadcrumb path */}
        <div className="flex items-center gap-1.5 text-sm overflow-x-auto w-full md:w-auto">
          {breadcrumbs.map((b, idx) => (
            <React.Fragment key={idx}>
              {idx > 0 && <ChevronRight className="w-4 h-4 text-slate-400 flex-shrink-0" />}
              <button
                onClick={() => navigateToFolder(b)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  idx === breadcrumbs.length - 1
                    ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {b.name}
              </button>
            </React.Fragment>
          ))}
        </div>

        {/* Search & Filter */}
        <div className="flex items-center gap-3 w-full md:w-auto">
          <form onSubmit={handleSearchSubmit} className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search filename or hash..."
              className="input pl-9 text-xs"
            />
          </form>

          <select
            value={contentTypeFilter}
            onChange={(e) => setContentTypeFilter(e.target.value)}
            className="input text-xs w-36"
          >
            <option value="">All Types</option>
            <option value="application/pdf">PDF Documents</option>
            <option value="text/plain">Plain Text</option>
            <option value="image/png">PNG Images</option>
            <option value="image/jpeg">JPEG Images</option>
          </select>

          <button
            onClick={loadData}
            title="Refresh"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* C. FOLDER SECTION — ABOVE THE FILE TABLE */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Folders
          </h2>
          <span className="text-xs text-slate-400 dark:text-slate-500">
            {folders.length} {folders.length === 1 ? 'folder' : 'folders'}
          </span>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="card p-4 animate-pulse space-y-3">
                <div className="w-8 h-8 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-3/4" />
                <div className="h-3 bg-slate-200 dark:bg-slate-800 rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : folders.length === 0 ? (
          <div className="card p-6 border-dashed text-center flex flex-col items-center justify-center">
            <FolderIcon className="w-8 h-8 text-slate-400 dark:text-slate-600 mb-2 opacity-60" />
            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">No folders here yet</p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5 mb-3">
              Organize your storage objects with nested directories.
            </p>
            <button
              onClick={() => setIsFolderModalOpen(true)}
              className="btn-secondary text-xs flex items-center gap-1.5"
            >
              <FolderPlus className="w-3.5 h-3.5 text-indigo-500" />
              Create Folder
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {folders.map((f) => (
              <div
                key={f.id}
                className="card p-4 hover:border-indigo-500/60 dark:hover:border-indigo-500/60 transition group relative flex flex-col justify-between"
              >
                <div className="flex items-start justify-between">
                  <div
                    onClick={() => navigateToFolder(f)}
                    className="flex items-center gap-3 cursor-pointer flex-1 min-w-0"
                  >
                    <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex-shrink-0">
                      <FolderIcon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="font-semibold text-slate-900 dark:text-white text-sm block truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition">
                        {f.name}
                      </span>
                      <span className="text-[11px] text-slate-400 dark:text-slate-500 block">
                        {f.fileCount || 0} {f.fileCount === 1 ? 'file' : 'files'}
                        {f.totalSizeBytes ? ` • ${formatBytes(f.totalSizeBytes)}` : ''}
                      </span>
                    </div>
                  </div>

                  {/* Actions Dropdown Toggle */}
                  <div className="relative">
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        setActiveFolderMenuId(activeFolderMenuId === f.id ? null : f.id)
                      }}
                      className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>

                    {activeFolderMenuId === f.id && (
                      <div className="absolute right-0 top-6 z-20 w-36 card p-1.5 shadow-xl animate-in zoom-in-95 space-y-0.5">
                        <button
                          onClick={() => {
                            setActiveFolderMenuId(null)
                            navigateToFolder(f)
                          }}
                          className="w-full text-left px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded flex items-center gap-2"
                        >
                          <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                          Open
                        </button>
                        <button
                          onClick={() => {
                            setActiveFolderMenuId(null)
                            setRenameFolderTarget(f)
                            setRenameFolderName(f.name)
                          }}
                          className="w-full text-left px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded flex items-center gap-2"
                        >
                          <Edit2 className="w-3.5 h-3.5 text-slate-400" />
                          Rename
                        </button>
                        <button
                          onClick={() => handleDeleteFolder(f)}
                          className="w-full text-left px-2.5 py-1.5 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded flex items-center gap-2"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {formatDate(f.createdAt)}
                  </span>
                  <button
                    onClick={() => navigateToFolder(f)}
                    className="text-indigo-600 dark:text-indigo-400 font-medium hover:underline text-[11px]"
                  >
                    Open &rarr;
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* D. FILE SECTION — BELOW THE FOLDER SECTION */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Files
          </h2>
          <span className="text-xs text-slate-400 dark:text-slate-500">
            {files.length} {files.length === 1 ? 'file' : 'files'}
          </span>
        </div>

        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-900/60 text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-6 py-3">File Name</th>
                  <th className="px-6 py-3">Content Type</th>
                  <th className="px-6 py-3">Size</th>
                  <th className="px-6 py-3">Version</th>
                  <th className="px-6 py-3">Upload Date</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3">Checksum (SHA-256)</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {isLoading ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center text-slate-400 text-sm">
                      <div className="flex items-center justify-center gap-2">
                        <RefreshCw className="w-4 h-4 animate-spin text-indigo-500" />
                        <span>Loading files from storage metadata...</span>
                      </div>
                    </td>
                  </tr>
                ) : files.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center text-slate-400 text-sm">
                      <p>No files found in this directory.</p>
                      <button
                        onClick={() => setIsUploadModalOpen(true)}
                        className="mt-3 inline-flex items-center gap-1.5 text-xs text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
                      >
                        <UploadCloud className="w-3.5 h-3.5" />
                        Upload a file now
                      </button>
                    </td>
                  </tr>
                ) : (
                  files.map((file) => (
                    <tr key={file.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition">
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-3">
                          {getFileIcon(file.contentType)}
                          <div>
                            <span className="font-semibold text-slate-900 dark:text-white block truncate max-w-xs">
                              {file.originalFilename}
                            </span>
                            <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono">
                              ID: {file.id.substring(0, 8)}...
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-3.5 text-xs text-slate-500 dark:text-slate-400 font-mono">
                        {file.contentType}
                      </td>
                      <td className="px-6 py-3.5 text-xs font-mono">{formatBytes(file.fileSize)}</td>
                      <td className="px-6 py-3.5 text-xs font-mono">
                        <button
                          onClick={() => handleOpenVersions(file)}
                          className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950/60 transition"
                          title="View Version History"
                        >
                          v{file.currentVersion || 1}
                        </button>
                      </td>
                      <td className="px-6 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                        {formatDate(file.createdAt)}
                      </td>
                      <td className="px-6 py-3.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${
                            file.fileStatus === 'AVAILABLE' || file.fileStatus === 'COMPLETED'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                              : file.fileStatus === 'PROCESSING'
                              ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/80 dark:text-blue-300 border border-blue-200 dark:border-blue-800 animate-pulse'
                              : 'bg-rose-50 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                          }`}
                        >
                          {file.fileStatus}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-xs font-mono text-slate-400 dark:text-slate-500 truncate max-w-[120px]">
                        {file.checksum ? file.checksum.substring(0, 12) + '...' : '—'}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => handleDownload(file)}
                            title="Download via Presigned S3 URL"
                            className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 rounded-lg transition"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              setRenameFileTarget(file)
                              setRenameFileName(file.originalFilename)
                            }}
                            title="Rename File"
                            className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 rounded-lg transition"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDetailsFile(file)}
                            title="View Metadata Details"
                            className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 rounded-lg transition"
                          >
                            <Info className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleOpenVersions(file)}
                            title="View Versions"
                            className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 rounded-lg transition"
                          >
                            <History className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              setShareFile(file)
                              setGeneratedShareLink(null)
                            }}
                            title="Create Share Link"
                            className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 rounded-lg transition"
                          >
                            <Share2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(file.id)}
                            title="Delete File"
                            className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-lg transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Upload Modal */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="card max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-slate-900 dark:text-white text-lg">Direct Object Upload</h3>
              <button
                onClick={() => !isUploading && setIsUploadModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="mt-4 space-y-4">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-500 dark:hover:border-indigo-400 rounded-xl p-8 text-center cursor-pointer transition bg-slate-50/50 dark:bg-slate-900/40"
              >
                <UploadCloud className="w-10 h-10 text-indigo-500 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  {selectedFile ? selectedFile.name : 'Select a document or image to upload'}
                </p>
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">PDF, TXT, PNG, JPEG up to 500 MB</p>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </div>

              {selectedFile && (
                <div className="text-xs text-slate-500 dark:text-slate-400 flex justify-between bg-slate-50 dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                  <span>Size: {formatBytes(selectedFile.size)}</span>
                  <span>Type: {selectedFile.type || 'generic'}</span>
                </div>
              )}

              {isUploading && (
                <div className="space-y-2">
                  <div className="flex justify-between text-xs text-indigo-600 dark:text-indigo-400 font-semibold">
                    <span>{uploadStatusText}</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => setIsUploadModalOpen(false)}
                  className="btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!selectedFile || isUploading}
                  className="btn-primary text-xs"
                >
                  {isUploading ? 'Uploading...' : 'Start Upload'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Folder Modal */}
      {isFolderModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="card max-w-sm w-full p-6 shadow-2xl animate-in zoom-in-95">
            <h3 className="font-bold text-slate-900 dark:text-white text-lg mb-4">Create New Folder</h3>
            <form onSubmit={handleCreateFolder} className="space-y-4">
              <div>
                <label className="label">Folder Name</label>
                <input
                  type="text"
                  required
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="e.g. Invoices-2026"
                  className="input"
                />
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsFolderModalOpen(false)}
                  className="btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary text-xs"
                >
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Rename Folder Modal */}
      {renameFolderTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="card max-w-sm w-full p-6 shadow-2xl animate-in zoom-in-95">
            <h3 className="font-bold text-slate-900 dark:text-white text-lg mb-4">Rename Folder</h3>
            <form onSubmit={handleRenameFolder} className="space-y-4">
              <div>
                <label className="label">Folder Name</label>
                <input
                  type="text"
                  required
                  value={renameFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  className="input"
                />
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setRenameFolderTarget(null)}
                  className="btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary text-xs"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Rename File Modal */}
      {renameFileTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="card max-w-sm w-full p-6 shadow-2xl animate-in zoom-in-95">
            <h3 className="font-bold text-slate-900 dark:text-white text-lg mb-4">Rename File</h3>
            <form onSubmit={handleRenameFile} className="space-y-4">
              <div>
                <label className="label">File Name</label>
                <input
                  type="text"
                  required
                  value={renameFileName}
                  onChange={(e) => setRenameFileName(e.target.value)}
                  className="input"
                />
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setRenameFileTarget(null)}
                  className="btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary text-xs"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View File Details Modal */}
      {detailsFile && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="card max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-slate-900 dark:text-white text-lg flex items-center gap-2">
                <Info className="w-5 h-5 text-indigo-500" />
                Object Metadata
              </h3>
              <button onClick={() => setDetailsFile(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Filename:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[240px]">
                  {detailsFile.originalFilename}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">File ID:</span>
                <span className="font-mono text-slate-600 dark:text-slate-300">{detailsFile.id}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Object Key:</span>
                <span className="font-mono text-slate-600 dark:text-slate-300 truncate max-w-[240px]">
                  {detailsFile.objectKey}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Content Type:</span>
                <span className="font-mono text-slate-600 dark:text-slate-300">{detailsFile.contentType}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Size:</span>
                <span className="font-mono text-slate-600 dark:text-slate-300">
                  {formatBytes(detailsFile.fileSize)} ({detailsFile.fileSize} bytes)
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Version:</span>
                <span className="font-mono text-slate-600 dark:text-slate-300">v{detailsFile.currentVersion || 1}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Status:</span>
                <span className="font-semibold text-emerald-500">{detailsFile.fileStatus}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">SHA-256 Checksum:</span>
                <span className="font-mono text-slate-600 dark:text-slate-300 truncate max-w-[240px]">
                  {detailsFile.checksum || 'N/A'}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Created At:</span>
                <span className="text-slate-600 dark:text-slate-300">{new Date(detailsFile.createdAt).toLocaleString()}</span>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button onClick={() => setDetailsFile(null)} className="btn-secondary text-xs">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View Versions Modal */}
      {versionsFile && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="card max-w-lg w-full p-6 shadow-2xl animate-in zoom-in-95 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-lg flex items-center gap-2">
                  <History className="w-5 h-5 text-indigo-500" />
                  Version History
                </h3>
                <p className="text-xs text-slate-400 truncate max-w-sm">{versionsFile.originalFilename}</p>
              </div>
              <button onClick={() => setVersionsFile(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 max-h-72 overflow-y-auto">
              {isLoadingVersions ? (
                <div className="text-center py-6 text-xs text-slate-400">Loading version records...</div>
              ) : fileVersions.length === 0 ? (
                <div className="text-center py-6 text-xs text-slate-400">
                  No previous versions recorded. Version v{versionsFile.currentVersion || 1} is current.
                </div>
              ) : (
                fileVersions.map((v) => (
                  <div
                    key={v.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        Version {v.versionNumber}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                        {formatBytes(v.fileSize)} • {new Date(v.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                    {v.versionNumber === (versionsFile.currentVersion || 1) ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300">
                        Current
                      </span>
                    ) : (
                      <button
                        onClick={async () => {
                          if (confirm(`Restore version ${v.versionNumber}?`)) {
                            try {
                              await versionsApi.restore(v.id)
                              setVersionsFile(null)
                              loadData()
                            } catch (err: any) {
                              alert('Failed to restore version')
                            }
                          }
                        }}
                        className="btn-secondary text-[11px] py-1 px-2.5"
                      >
                        Restore
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button onClick={() => setVersionsFile(null)} className="btn-secondary text-xs">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Share Modal */}
      {shareFile && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="card max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-slate-900 dark:text-white text-lg">Secure File Share</h3>
              <button onClick={() => setShareFile(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {!generatedShareLink ? (
              <form onSubmit={handleCreateShare} className="mt-4 space-y-4">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Target Object:</p>
                  <p className="text-sm font-semibold text-slate-800 dark:text-white">{shareFile.originalFilename}</p>
                </div>

                <div>
                  <label className="label">Expiration Period</label>
                  <select
                    value={shareExpiryHours}
                    onChange={(e) => setShareExpiryHours(e.target.value)}
                    className="input py-2"
                  >
                    <option value="1">1 Hour</option>
                    <option value="24">24 Hours (1 Day)</option>
                    <option value="72">3 Days</option>
                    <option value="168">7 Days</option>
                  </select>
                </div>

                <div>
                  <label className="label">Password Protection (Optional)</label>
                  <input
                    type="password"
                    value={sharePassword}
                    onChange={(e) => setSharePassword(e.target.value)}
                    placeholder="Leave empty for unauthenticated link"
                    className="input"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShareFile(null)}
                    className="btn-secondary text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSharing}
                    className="btn-primary text-xs"
                  >
                    {isSharing ? 'Generating...' : 'Generate Link'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/80 rounded-xl border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span>Cryptographically secure token generated!</span>
                </div>

                <div>
                  <label className="label">Public Access URL</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={generatedShareLink}
                      className="input font-mono text-xs select-all"
                    />
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(generatedShareLink)
                        alert('Link copied to clipboard!')
                      }}
                      className="p-2 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    onClick={() => setShareFile(null)}
                    className="btn-primary text-xs"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
