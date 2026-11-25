import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { storageApi, filesApi, uploadsApi, analyticsApi } from '../lib/api'
import {
  HardDrive,
  Files,
  UploadCloud,
  DownloadCloud,
  Sparkles,
  ArrowUpRight,
  FileText,
  FileImage,
  FileCode,
  FileArchive,
  Download,
  Info,
  X,
  Terminal,
} from 'lucide-react'
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from 'recharts'

export const DashboardPage: React.FC = () => {
  const { tenant } = useAuth()
  const [stats, setStats] = useState<any>(null)
  const [recentFiles, setRecentFiles] = useState<any[]>([])
  const [activeUploads, setActiveUploads] = useState<any[]>([])
  const [activityData, setActivityData] = useState<any[]>([])
  const [activityDays, setActivityDays] = useState<number>(7)
  const [isActivityLoading, setIsActivityLoading] = useState(true)
  const [activityError, setActivityError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [detailsFile, setDetailsFile] = useState<any | null>(null)

  const formatBytes = (bytes: number) => {
    if (!bytes || bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    const precision = i >= 2 ? 2 : 1
    return `${(bytes / Math.pow(k, i)).toFixed(precision)} ${sizes[i]}`
  }

  const formatPercent = (used: number, total: number): string => {
    if (!total || total <= 0 || !used || used <= 0) return '0%'
    const pct = (used / total) * 100
    if (pct < 0.01) return '< 0.01%'
    if (pct < 1) return `${pct.toFixed(2)}%`
    return `${pct.toFixed(1)}%`
  }

  const getFileIcon = (contentType?: string) => {
    if (contentType?.includes('pdf') || contentType?.includes('text')) {
      return <FileText className="w-4 h-4 text-indigo-500 flex-shrink-0" />
    }
    if (contentType?.includes('image')) {
      return <FileImage className="w-4 h-4 text-emerald-500 flex-shrink-0" />
    }
    if (contentType?.includes('zip') || contentType?.includes('tar')) {
      return <FileArchive className="w-4 h-4 text-amber-500 flex-shrink-0" />
    }
    return <FileCode className="w-4 h-4 text-slate-500 flex-shrink-0" />
  }

  const handleDownload = async (file: any, e?: React.MouseEvent) => {
    if (e) e.stopPropagation()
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

  const loadUploadActivity = async (days: number) => {
    setIsActivityLoading(true)
    setActivityError(null)
    try {
      const res = await analyticsApi.uploadActivity(days)
      if (res?.data?.data?.data) {
        setActivityData(res.data.data.data)
      } else {
        setActivityData([])
      }
    } catch (err: any) {
      console.error('Failed to load upload activity:', err)
      setActivityError('Could not load upload analytics')
    } finally {
      setIsActivityLoading(false)
    }
  }

  const loadDashboardData = async () => {
    try {
      const [usageRes, filesRes, uploadsRes] = await Promise.all([
        storageApi.usage().catch(() => null),
        filesApi.list({ page: 0, size: 5 }).catch(() => null),
        uploadsApi.listSessions({ status: 'UPLOADING' }).catch(() => null),
      ])

      if (usageRes?.data?.data) {
        setStats(usageRes.data.data)
      }
      if (filesRes?.data?.data?.content) {
        setRecentFiles(filesRes.data.data.content)
      }
      if (uploadsRes?.data?.data) {
        setActiveUploads(uploadsRes.data.data.slice(0, 4))
      }
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadDashboardData()
  }, [])

  useEffect(() => {
    loadUploadActivity(activityDays)
  }, [activityDays])

  const usedBytes = stats?.storageUsedBytes ?? tenant?.storageUsedBytes ?? 0
  const quotaBytes = stats?.storageQuotaBytes ?? tenant?.storageQuotaBytes ?? 10737418240
  const availableBytes = Math.max(0, quotaBytes - usedBytes)
  const quotaPercentLabel = formatPercent(usedBytes, quotaBytes)
  const quotaPercentWidth = quotaBytes > 0
    ? Math.min(100, Math.max(usedBytes > 0 ? 0.8 : 0, (usedBytes / quotaBytes) * 100))
    : 0

  // Format chart data points
  const chartPoints = activityData.map((d) => {
    const parts = d.date.split('-')
    const localDate = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]))
    const label = localDate.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    })
    return {
      rawDate: d.date,
      dateLabel: label,
      uploadCount: d.uploadCount || 0,
      uploadedBytes: d.uploadedBytes || 0,
      mb: parseFloat(((d.uploadedBytes || 0) / (1024 * 1024)).toFixed(2)),
    }
  })

  // Custom Tooltip component according to PART 6 specifications
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length > 0) {
      const point = payload[0].payload
      const parts = point.rawDate.split('-')
      const dateObj = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]))

      const dayName = dateObj.toLocaleDateString(undefined, { weekday: 'long' })
      const fullDate = dateObj.toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })

      return (
        <div className="bg-slate-900/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-800 p-3.5 rounded-xl shadow-2xl text-xs space-y-2.5 min-w-[190px]">
          <div>
            <div className="font-semibold text-slate-200 text-sm">{dayName}</div>
            <div className="text-[11px] text-slate-400 font-medium">{fullDate}</div>
          </div>
          <div className="border-t border-slate-800 pt-2 space-y-1.5">
            <div className="flex justify-between items-center gap-4">
              <span className="text-slate-400">Files uploaded:</span>
              <span className="font-bold text-indigo-400 font-mono">
                {point.uploadCount} {point.uploadCount === 1 ? 'file' : 'files'}
              </span>
            </div>
            <div className="flex justify-between items-center gap-4">
              <span className="text-slate-400">Total uploaded size:</span>
              <span className="font-bold text-emerald-400 font-mono">
                {formatBytes(point.uploadedBytes)}
              </span>
            </div>
          </div>
        </div>
      )
    }
    return null
  }

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Infrastructure Overview
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Real-time status for tenant <span className="font-semibold text-slate-700 dark:text-slate-200">{tenant?.name}</span> ({tenant?.plan} Tier)
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/files"
            className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold rounded-lg shadow-sm shadow-indigo-500/20 transition"
          >
            <UploadCloud className="w-4 h-4" />
            Upload File
          </Link>
          <Link
            to="/ai"
            className="btn-secondary text-sm font-semibold flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4 text-indigo-500" />
            Ask Documents
          </Link>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Storage Used */}
        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider">Used Storage</span>
            <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <HardDrive className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">
            {formatBytes(usedBytes)}
          </div>
          <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Quota: {formatBytes(quotaBytes)}</span>
            <span className="font-semibold text-slate-700 dark:text-slate-300">{quotaPercentLabel}</span>
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500">
            <span>Available: {formatBytes(availableBytes)}</span>
          </div>
          <div className="mt-2 h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                quotaPercentWidth > 90 ? 'bg-rose-500' : quotaPercentWidth > 75 ? 'bg-amber-400' : 'bg-indigo-600'
              }`}
              style={{ width: `${quotaPercentWidth}%` }}
            />
          </div>
        </div>

        {/* Total Files */}
        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider">Active Files</span>
            <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
              <Files className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">
            {stats?.totalFiles ?? stats?.fileCount ?? 0}
          </div>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Active non-deleted objects</p>
        </div>

        {/* Upload Operations */}
        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider">Upload Sessions</span>
            <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
              <UploadCloud className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">
            {stats?.uploadCount ?? stats?.totalUploads ?? 0}
          </div>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Multipart & direct uploads</p>
        </div>

        {/* Download Count */}
        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider">Downloads Served</span>
            <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <DownloadCloud className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">
            {stats?.downloadCount ?? stats?.totalDownloads ?? 0}
          </div>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Via presigned S3 URLs</p>
        </div>
      </div>

      {/* Grid: Storage Trend & Active Uploads */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Real Upload Activity Chart */}
        <div className="lg:col-span-2 card p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Upload Activity ({activityDays} Days)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Real-time storage bandwidth and upload operations
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 border border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => setActivityDays(7)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition ${
                    activityDays === 7
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  7 Days
                </button>
                <button
                  onClick={() => setActivityDays(30)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition ${
                    activityDays === 30
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  30 Days
                </button>
              </div>
            </div>
          </div>

          <div className="h-64">
            {isActivityLoading ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Loading real-time upload activity...
              </div>
            ) : activityError ? (
              <div className="h-full flex items-center justify-center text-xs text-rose-400">
                {activityError}
              </div>
            ) : chartPoints.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-xs text-slate-400">
                <UploadCloud className="w-8 h-8 text-slate-500 mb-2 opacity-50" />
                <span>No upload activity recorded in this period.</span>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartPoints} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="uploadGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="dateLabel" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="mb"
                    stroke="#6366f1"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#uploadGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Quick API Snippet */}
        <div className="card p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 mb-3">
              <Terminal className="w-4 h-4" />
              <span className="text-xs font-mono uppercase tracking-wider font-semibold">Developer Integration</span>
            </div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">S3-Compatible API Access</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
              Integrate file uploads and downloads into your own apps with a single API key header:
            </p>

            <div className="bg-slate-900 dark:bg-slate-950 p-3.5 rounded-lg border border-slate-800 text-[11px] font-mono text-emerald-400 overflow-x-auto space-y-1">
              <p className="text-slate-500"># Initiate Direct S3 Upload</p>
              <p>curl -X POST \</p>
              <p className="pl-4">http://localhost:8080/api/v1/uploads/initiate \</p>
              <p className="pl-4">-H "X-API-Key: cv_live_..." \</p>
              <p className="pl-4">-H "Content-Type: application/json" \</p>
              <p className="pl-4">-d '&#123;"filename":"doc.pdf","fileSize":1048576&#125;'</p>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs text-slate-500 dark:text-slate-400">Authenticate requests</span>
            <Link
              to="/api-keys"
              className="inline-flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 dark:hover:text-indigo-300 font-medium"
            >
              Manage Keys <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Files Table */}
      <div className="card overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Recent File Uploads</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Live storage objects across all buckets</p>
          </div>
          <Link
            to="/files"
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
          >
            View all files <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-6 py-3">Filename</th>
                <th className="px-6 py-3">Size</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Version</th>
                <th className="px-6 py-3">Uploaded</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentFiles.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-400 text-sm">
                    No files uploaded yet.{' '}
                    <Link to="/files" className="text-indigo-600 dark:text-indigo-400 hover:underline font-medium">
                      Upload your first file
                    </Link>
                  </td>
                </tr>
              ) : (
                recentFiles.map((file) => (
                  <tr
                    key={file.id}
                    tabIndex={0}
                    role="button"
                    onClick={() => setDetailsFile(file)}
                    onKeyDown={(e) => e.key === 'Enter' && setDetailsFile(file)}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/60 transition cursor-pointer group focus:outline-none focus:bg-slate-50/80 dark:focus:bg-slate-800/60"
                  >
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-2.5">
                        {getFileIcon(file.contentType)}
                        <div>
                          <span className="font-medium text-slate-900 dark:text-white truncate max-w-xs block group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition">
                            {file.originalFilename}
                          </span>
                          <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono">
                            ID: {file.id.substring(0, 8)}...
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-3.5 text-xs font-mono">{formatBytes(file.fileSize)}</td>
                    <td className="px-6 py-3.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${
                          file.fileStatus === 'AVAILABLE' || file.fileStatus === 'COMPLETED'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                            : file.fileStatus === 'PROCESSING'
                            ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/80 dark:text-blue-300 border border-blue-200 dark:border-blue-800 animate-pulse'
                            : 'bg-amber-50 text-amber-700 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                        }`}
                      >
                        {file.fileStatus}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-xs font-mono">v{file.currentVersion || 1}</td>
                    <td className="px-6 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                      {new Date(file.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={(e) => handleDownload(file, e)}
                          title="Download File via Presigned S3 URL"
                          className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 rounded-lg transition"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDetailsFile(file)}
                          title="View Object Details"
                          className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 rounded-lg transition"
                        >
                          <Info className="w-4 h-4" />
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
                <span className="text-slate-400">Uploaded At:</span>
                <span className="text-slate-600 dark:text-slate-300">{new Date(detailsFile.createdAt).toLocaleString()}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={(e) => handleDownload(detailsFile, e)}
                className="btn-primary text-xs flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Download via Presigned URL
              </button>
              <button onClick={() => setDetailsFile(null)} className="btn-secondary text-xs">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
