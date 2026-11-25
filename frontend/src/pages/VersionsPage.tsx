import React, { useState, useEffect } from 'react'
import { filesApi, versionsApi } from '../lib/api'
import {
  GitBranch,
  FileText,
  RotateCcw,
  Download,
  Calendar,
  HardDrive,
  Hash,
  CheckCircle2,
} from 'lucide-react'

export const VersionsPage: React.FC = () => {
  const [files, setFiles] = useState<any[]>([])
  const [selectedFileId, setSelectedFileId] = useState<string>('')
  const [versions, setVersions] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    const loadFiles = async () => {
      try {
        const res = await filesApi.list({ size: 100 })
        if (res?.data?.data?.content && res.data.data.content.length > 0) {
          setFiles(res.data.data.content)
          setSelectedFileId(res.data.data.content[0].id)
        }
      } catch (err) {
        console.error('Failed to load files:', err)
      }
    }
    loadFiles()
  }, [])

  useEffect(() => {
    if (!selectedFileId) return
    const loadVersions = async () => {
      setIsLoading(true)
      try {
        const res = await versionsApi.list(selectedFileId)
        if (res?.data?.data) {
          setVersions(res.data.data)
        }
      } catch (err) {
        console.error('Failed to load versions:', err)
      } finally {
        setIsLoading(false)
      }
    }
    loadVersions()
  }, [selectedFileId])

  const handleRestore = async (versionId: string) => {
    if (!confirm('Restore this version as the active file version?')) return
    try {
      await versionsApi.restore(versionId)
      const res = await versionsApi.list(selectedFileId)
      if (res?.data?.data) setVersions(res.data.data)
      alert('Version restored successfully!')
    } catch (err) {
      alert('Failed to restore version')
    }
  }

  const formatBytes = (bytes: number) => {
    if (!bytes || bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`
  }

  const selectedFile = files.find((f) => f.id === selectedFileId)

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Immutable File Versions</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          View immutable version snapshots, checksums, and roll back file state without data loss
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Left: File Selector */}
        <div className="card p-4">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
            Select File Object
          </label>
          <div className="space-y-1 max-h-[600px] overflow-y-auto">
            {files.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">No files uploaded yet</p>
            ) : (
              files.map((f) => (
                <button
                  key={f.id}
                  onClick={() => setSelectedFileId(f.id)}
                  className={`w-full text-left p-3 rounded-xl text-xs transition flex items-center gap-2.5 ${
                    selectedFileId === f.id
                      ? 'bg-indigo-50 dark:bg-indigo-950/80 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 font-semibold'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <FileText className="w-4 h-4 flex-shrink-0 text-indigo-500" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate">{f.originalFilename}</p>
                    <p className="text-[10px] text-slate-400 font-mono">v{f.currentVersion} • {formatBytes(f.fileSize)}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Right: Version Timeline */}
        <div className="lg:col-span-3 card p-6">
          {selectedFile ? (
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">{selectedFile.originalFilename}</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">Object Key: {selectedFile.objectKey}</p>
                </div>
                <span className="px-3 py-1 bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 rounded-full text-xs font-bold font-mono">
                  Current: v{selectedFile.currentVersion}
                </span>
              </div>

              {isLoading ? (
                <p className="text-xs text-slate-400 py-8 text-center">Loading versions...</p>
              ) : versions.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">No version records found.</p>
              ) : (
                <div className="space-y-4">
                  {versions.map((ver) => {
                    const isCurrent = ver.versionNumber === selectedFile.currentVersion
                    return (
                      <div
                        key={ver.id}
                        className={`p-4 rounded-xl border transition ${
                          isCurrent
                            ? 'bg-indigo-50/40 dark:bg-indigo-950/20 border-indigo-200 dark:border-indigo-800'
                            : 'bg-slate-50/50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white font-mono font-bold flex items-center justify-center text-xs shadow-sm">
                              v{ver.versionNumber}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-slate-900 dark:text-white text-sm">
                                  Version {ver.versionNumber}
                                </span>
                                {isCurrent && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
                                    <CheckCircle2 className="w-3 h-3" /> Active
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-3 mt-1">
                                <span className="flex items-center gap-1">
                                  <Calendar className="w-3.5 h-3.5" />
                                  {new Date(ver.createdAt).toLocaleString()}
                                </span>
                                <span className="flex items-center gap-1 font-mono">
                                  <HardDrive className="w-3.5 h-3.5" />
                                  {formatBytes(ver.fileSize)}
                                </span>
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {ver.downloadUrl && (
                              <a
                                href={ver.downloadUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="btn-secondary text-xs flex items-center gap-1.5"
                              >
                                <Download className="w-3.5 h-3.5" /> Download
                              </a>
                            )}
                            {!isCurrent && (
                              <button
                                onClick={() => handleRestore(ver.id)}
                                className="btn-primary text-xs flex items-center gap-1.5"
                              >
                                <RotateCcw className="w-3.5 h-3.5" /> Restore
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="mt-3 pt-3 border-t border-slate-200/50 dark:border-slate-800/80 flex items-center gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          <Hash className="w-3.5 h-3.5 text-slate-400" />
                          <span>SHA-256: {ver.checksum || 'Verified on S3 ingest'}</span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          ) : (
            <p className="text-center text-slate-400 text-sm py-12">
              Select a file to inspect its version snapshots.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
