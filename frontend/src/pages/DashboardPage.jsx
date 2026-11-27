import React, { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { storageApi, filesApi, analyticsApi, uploadsApi, resolveStorageUrl } from '../services/api'
import { useToast } from '../context/ToastContext'
import { formatBytes, formatDate, formatCalendarDate, formatUsagePercentage } from '../utils/formatters'
import { FilePreviewModal } from '../components/FilePreviewModal'
import {
  IconHardDrive,
  IconFile,
  IconCloudUpload,
  IconDownload,
  IconSparkles,
  IconCopy,
  IconCheck,
  IconExternalLink,
  IconInfo,
  IconEye,
  IconX,
} from '../components/Icons'

export const DashboardPage = () => {
  const { tenant, storageUsage, refreshStorageUsage } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()

  const [usage, setUsage] = useState(null)
  const [recentFiles, setRecentFiles] = useState([])
  const [activity, setActivity] = useState([])
  const [activityDays, setActivityDays] = useState(7)
  const [isLoading, setIsLoading] = useState(true)
  const [detailsFile, setDetailsFile] = useState(null)
  const [previewFile, setPreviewFile] = useState(null)
  const [copiedCode, setCopiedCode] = useState(false)
  const [hoveredPoint, setHoveredPoint] = useState(null)

  // Direct upload modal state on dashboard
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false)
  const [uploadFile, setUploadFile] = useState(null)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadError, setUploadError] = useState(null)
  const fileInputRef = useRef(null)

  const tenantName = tenant?.name || 'Organization'
  const planTier = tenant?.plan || 'FREE'

  const loadData = async () => {
    setIsLoading(true)
    try {
      const [usageRes, filesRes, activityRes] = await Promise.allSettled([
        storageApi.usage(),
        filesApi.list({ page: 0, size: 5, sortBy: 'createdAt', sortDirection: 'desc' }),
        analyticsApi.uploadActivity(activityDays),
      ])

      if (usageRes.status === 'fulfilled' && usageRes.value?.data?.data) {
        setUsage(usageRes.value.data.data)
      }
      if (filesRes.status === 'fulfilled' && filesRes.value?.data?.data?.content) {
        setRecentFiles(filesRes.value.data.data.content)
      }
      if (activityRes.status === 'fulfilled' && activityRes.value?.data?.data?.data) {
        setActivity(activityRes.value.data.data.data)
      }
    } catch (err) {
      console.error('Failed to load dashboard data:', err)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [activityDays])

  const handleDownload = async (file, e) => {
    if (e) e.stopPropagation()
    try {
      const res = await filesApi.download(file.id)
      const downloadUrl = res.data?.data?.url || res.data?.data?.downloadUrl
      if (downloadUrl) {
        window.open(downloadUrl, '_blank')
        refreshStorageUsage()
        loadData()
      } else {
        alert('Download URL not returned by storage engine')
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to generate download URL'
      alert(msg)
    }
  }

  const copyCurlCode = () => {
    const code = `curl -X POST \\
  http://localhost:8080/api/v1/uploads/initiate \\
  -H "X-API-Key: cv_live_..." \\
  -H "Content-Type: application/json" \\
  -d '{"filename":"doc.pdf","fileSize":1048576}'`
    navigator.clipboard.writeText(code)
    setCopiedCode(true)
    setTimeout(() => setCopiedCode(false), 2000)
  }

  // Handle direct file upload
  const handleStartUpload = async (e) => {
    e.preventDefault()
    if (!uploadFile) return
    const currentFileName = uploadFile.name
    setIsUploading(true)
    setUploadError(null)
    setUploadProgress(10)

    let sessionId = null

    try {
      // 1. Initiate upload
      const initRes = await uploadsApi.initiate({
        filename: currentFileName,
        fileSize: uploadFile.size,
        contentType: uploadFile.type || 'application/octet-stream',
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
      } else if (uploadFile.type) {
        uploadHeaders['Content-Type'] = uploadFile.type
      }

      const putRes = await fetch(putUrl, {
        method: 'PUT',
        body: uploadFile,
        headers: uploadHeaders,
      })

      if (!putRes.ok) {
        const errText = await putRes.text().catch(() => '')
        throw new Error(`Storage transfer failed (HTTP ${putRes.status}): ${errText || putRes.statusText || 'Upload rejected by storage provider'}`)
      }
      setUploadProgress(80)

      // 3. Complete upload with backend physical storage verification
      await uploadsApi.complete(sessionId)
      setUploadProgress(100)

      toast.success('UPLOAD SUCCESSFUL', `Your file "${currentFileName}" has been uploaded successfully.`)
      setIsUploadModalOpen(false)
      setUploadFile(null)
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

  // Metric values from authoritative storageUsage / usage response
  const effectiveUsage = usage ?? storageUsage
  const usedBytes = effectiveUsage?.usedStorageBytes ?? tenant?.storageUsedBytes ?? 0
  const quotaBytes = effectiveUsage?.maxStorageBytes ?? tenant?.storageQuotaBytes ?? 1000000000
  const quotaPercentLabel = formatUsagePercentage(
    effectiveUsage?.usagePercentage ?? tenant?.usagePercentage,
    usedBytes,
    quotaBytes
  )
  const totalFiles = effectiveUsage?.totalFiles ?? 0
  const totalUploads = effectiveUsage?.totalUploads ?? 0
  const totalDownloads = effectiveUsage?.totalDownloads ?? 0

  // Chart coordinate calculations for smooth SVG curve (uploads & deletions)
  const chartWidth = 560
  const chartHeight = 165
  const paddingLeft = 40
  const paddingRight = 20
  const paddingTop = 18
  const paddingBottom = 28

  const plotWidth = chartWidth - paddingLeft - paddingRight
  const plotHeight = chartHeight - paddingTop - paddingBottom

  const maxActivityVal = Math.max(
    1,
    ...activity.map((d) => Math.max(d.uploadCount ?? d.uploads ?? 0, d.deleteCount ?? d.deletes ?? 0))
  )
  const yTicks = [
    { label: `${maxActivityVal.toFixed(maxActivityVal >= 10 ? 0 : 1)}`, y: paddingTop },
    { label: `${(maxActivityVal * 0.75).toFixed(maxActivityVal >= 10 ? 0 : 1)}`, y: paddingTop + plotHeight * 0.25 },
    { label: `${(maxActivityVal * 0.5).toFixed(maxActivityVal >= 10 ? 0 : 1)}`, y: paddingTop + plotHeight * 0.5 },
    { label: `${(maxActivityVal * 0.25).toFixed(maxActivityVal >= 10 ? 0 : 1)}`, y: paddingTop + plotHeight * 0.75 },
    { label: '0', y: paddingTop + plotHeight },
  ]

  const buildSmoothPath = (pts, yAccessor) => {
    if (pts.length === 0) return ''
    let d = `M ${pts[0].x} ${yAccessor(pts[0])}`
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = i > 0 ? pts[i - 1] : pts[i]
      const p1 = pts[i]
      const p2 = pts[i + 1]
      const p3 = i !== pts.length - 2 ? pts[i + 2] : p2
      const y0 = yAccessor(p0)
      const y1 = yAccessor(p1)
      const y2 = yAccessor(p2)
      const y3 = yAccessor(p3)
      const cp1x = p1.x + (p2.x - p0.x) / 6
      const cp1y = Math.min(paddingTop + plotHeight, Math.max(paddingTop, y1 + (y2 - y0) / 6))
      const cp2x = p2.x - (p3.x - p1.x) / 6
      const cp2y = Math.min(paddingTop + plotHeight, Math.max(paddingTop, y2 - (y3 - y1) / 6))
      d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${y2}`
    }
    return d
  }

  const points = activity.map((item, index) => {
    const x = activity.length > 1
      ? paddingLeft + (index / (activity.length - 1)) * plotWidth
      : paddingLeft + plotWidth / 2
    const uploadCount = item.uploadCount ?? item.uploads ?? 0
    const uploadedBytes = item.uploadedBytes ?? item.bytesUploaded ?? 0
    const deleteCount = item.deleteCount ?? item.deletes ?? 0
    const y = paddingTop + plotHeight - (uploadCount / maxActivityVal) * plotHeight
    const deleteY = paddingTop + plotHeight - (deleteCount / maxActivityVal) * plotHeight
    return { ...item, x, y, deleteY, uploadCount, uploadedBytes, deleteCount }
  })

  const pathD = buildSmoothPath(points, (p) => p.y)
  const areaD = pathD
    ? `M ${points[0].x} ${paddingTop + plotHeight} L ${points[0].x} ${points[0].y}${pathD.substring(pathD.indexOf(' C'))} L ${points[points.length - 1].x} ${paddingTop + plotHeight} Z`
    : ''
  const deletePathD = buildSmoothPath(points, (p) => p.deleteY)

  return (
    <div>
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Infrastructure Overview</h1>
          <p className="page-subtitle">Real-time status for tenant {tenantName} ({planTier} Tier)</p>
        </div>
        <div className="page-actions">
          <button onClick={() => setIsUploadModalOpen(true)} className="btn btn-primary">
            <IconCloudUpload size={16} />
            <span>Upload File</span>
          </button>
          <button onClick={() => navigate('/ai-assistant')} className="btn btn-secondary">
            <IconSparkles size={16} />
            <span>Ask Documents</span>
          </button>
        </div>
      </div>

      {/* 4 Stat Cards */}
      <div className="stats-grid">
        {/* Card 1: Used Storage */}
        <div className="stat-card">
          <div className="stat-card-header">
            <span className="stat-card-label">USED STORAGE</span>
            <div className="stat-icon-box stat-icon-purple">
              <IconHardDrive size={18} />
            </div>
          </div>
          <div className="stat-card-value">{usedBytes === 0 ? '0 GB used' : formatBytes(usedBytes)}</div>
          <div className="stat-card-footer">
            <span>Quota: {formatBytes(quotaBytes)} ({quotaBytes > usedBytes ? `${formatBytes(quotaBytes - usedBytes)} available` : '0 GB available'})</span>
            <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{quotaPercentLabel}</span>
          </div>
        </div>

        {/* Card 2: Total Files */}
        <div className="stat-card">
          <div className="stat-card-header">
            <span className="stat-card-label">TOTAL FILES</span>
            <div className="stat-icon-box stat-icon-green">
              <IconFile size={18} />
            </div>
          </div>
          <div className="stat-card-value">{totalFiles}</div>
          <div className="stat-card-footer">
            <span>Active files in PostgreSQL & S3</span>
          </div>
        </div>

        {/* Card 3: Upload Sessions */}
        <div className="stat-card">
          <div className="stat-card-header">
            <span className="stat-card-label">UPLOAD SESSIONS</span>
            <div className="stat-icon-box stat-icon-blue">
              <IconCloudUpload size={18} />
            </div>
          </div>
          <div className="stat-card-value">{totalUploads}</div>
          <div className="stat-card-footer">
            <span>Multipart & direct uploads</span>
          </div>
        </div>

        {/* Card 4: Downloads Served */}
        <div className="stat-card">
          <div className="stat-card-header">
            <span className="stat-card-label">DOWNLOADS SERVED</span>
            <div className="stat-icon-box stat-icon-amber">
              <IconDownload size={18} />
            </div>
          </div>
          <div className="stat-card-value">{totalDownloads}</div>
          <div className="stat-card-footer">
            <span>Via presigned S3 URLs</span>
          </div>
        </div>
      </div>

      {/* Middle Split Grid (Upload Activity Chart + Developer Integration) */}
      <div className="dashboard-middle-grid">
        {/* Left: Upload Activity Chart */}
        <div className="card">
          <div className="card-header-row">
            <div>
              <h2 className="card-title">Upload Activity ({activityDays} Days)</h2>
              <p className="card-subtitle">Daily successful uploads, uploaded volume, and file deletions</p>
            </div>
            <div className="time-toggle-group">
              <button
                className={`time-toggle-btn ${activityDays === 7 ? 'active' : ''}`}
                onClick={() => setActivityDays(7)}
              >
                7 Days
              </button>
              <button
                className={`time-toggle-btn ${activityDays === 30 ? 'active' : ''}`}
                onClick={() => setActivityDays(30)}
              >
                30 Days
              </button>
            </div>
          </div>

          <div className="chart-legend">
            <span className="chart-legend-item">
              <span className="chart-legend-dot" style={{ background: '#6366f1' }}></span>
              <span>Uploads</span>
            </span>
            <span className="chart-legend-item">
              <span className="chart-legend-dot" style={{ background: 'var(--danger-color)' }}></span>
              <span>Deletions</span>
            </span>
          </div>

          {/* SVG Smooth Curve Chart */}
          <div className="chart-container" style={{ position: 'relative' }}>
            <svg
              className="chart-svg"
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              preserveAspectRatio="none"
              onMouseLeave={() => setHoveredPoint(null)}
            >
              <defs>
                <linearGradient id="curveGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366f1" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#6366f1" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Y Grid lines and labels */}
              {yTicks.map((tick, i) => (
                <g key={i}>
                  <line
                    x1={paddingLeft}
                    y1={tick.y}
                    x2={chartWidth - paddingRight}
                    y2={tick.y}
                    className="chart-grid-line"
                  />
                  <text
                    x={paddingLeft - 8}
                    y={tick.y + 3}
                    textAnchor="end"
                    className="chart-axis-text"
                  >
                    {tick.label}
                  </text>
                </g>
              ))}

              {/* X Date labels */}
              {points.map((pt, i) => {
                const step = activityDays === 30 ? 5 : 1
                if (i % step !== 0 && i !== points.length - 1) return null
                const label = formatCalendarDate(pt.date).shortLabel
                return (
                  <text
                    key={i}
                    x={pt.x}
                    y={chartHeight - 6}
                    textAnchor="middle"
                    className="chart-axis-text"
                  >
                    {label}
                  </text>
                )
              })}

              {/* Gradient Area Fill */}
              {areaD && <path d={areaD} fill="url(#curveGradient)" />}

              {/* Smooth Bezier Upload Line */}
              {pathD && (
                <path
                  d={pathD}
                  fill="none"
                  stroke="#6366f1"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Smooth Deletion Reference Curve */}
              {deletePathD && (
                <path
                  d={deletePathD}
                  fill="none"
                  stroke="var(--danger-color)"
                  strokeWidth="1.8"
                  strokeDasharray="4 3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Hover Guideline & Data Points */}
              {points.map((pt, i) => {
                const hoverY = Math.min(pt.y, pt.deleteY)
                return (
                  <g key={i}>
                    {hoveredPoint?.index === i && (
                      <line
                        x1={pt.x}
                        y1={paddingTop}
                        x2={pt.x}
                        y2={paddingTop + plotHeight}
                        stroke="rgba(99, 102, 241, 0.45)"
                        strokeDasharray="3 3"
                      />
                    )}
                    {/* Invisible vertical hit band across the column for easy hovering */}
                    <rect
                      x={pt.x - 14}
                      y={paddingTop - 6}
                      width="28"
                      height={plotHeight + 12}
                      fill="transparent"
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={() => setHoveredPoint({ ...pt, hoverY, index: i })}
                    />
                    {/* Visible deletion marker when deletions > 0 or hovered */}
                    {(pt.deleteCount > 0 || hoveredPoint?.index === i) && (
                      <circle
                        cx={pt.x}
                        cy={pt.deleteY}
                        r={hoveredPoint?.index === i ? 4.5 : 3}
                        fill={hoveredPoint?.index === i ? 'var(--bg-card)' : 'var(--danger-color)'}
                        stroke="var(--danger-color)"
                        strokeWidth={2}
                      />
                    )}
                    {/* Visible upload point circle */}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={hoveredPoint?.index === i ? 5 : (pt.uploadCount > 0 ? 3.5 : 2)}
                      fill={hoveredPoint?.index === i ? 'var(--bg-card)' : '#6366f1'}
                      stroke="#4f46e5"
                      strokeWidth={hoveredPoint?.index === i ? 3 : 1.5}
                    />
                  </g>
                )
              })}
            </svg>

            {/* Interactive Tooltip Card */}
            {hoveredPoint && (
              <div
                className="chart-tooltip-card"
                style={{
                  left: `${(hoveredPoint.x / chartWidth) * 100}%`,
                  top: `${(hoveredPoint.hoverY / chartHeight) * 100}%`,
                  transform: hoveredPoint.x > chartWidth * 0.72
                    ? 'translate(-92%, -108%)'
                    : hoveredPoint.x < chartWidth * 0.28
                      ? 'translate(-8%, -108%)'
                      : 'translate(-50%, -108%)',
                }}
              >
                <div className="chart-tooltip-day">
                  {formatCalendarDate(hoveredPoint.date).dayName}
                </div>
                <div className="chart-tooltip-date">
                  {formatCalendarDate(hoveredPoint.date).fullDate}
                </div>
                <div className="chart-tooltip-divider"></div>
                <div className="chart-tooltip-section">
                  <div className="chart-tooltip-section-label">FILES UPLOADED</div>
                  <div className="chart-tooltip-section-value">
                    {hoveredPoint.uploadCount || 0} {hoveredPoint.uploadCount === 1 ? 'file' : 'files'}
                  </div>
                </div>
                <div className="chart-tooltip-section">
                  <div className="chart-tooltip-section-label">TOTAL UPLOADED SIZE</div>
                  <div className="chart-tooltip-section-value">
                    {formatBytes(hoveredPoint.uploadedBytes || 0)}
                  </div>
                </div>
                <div className="chart-tooltip-section">
                  <div className="chart-tooltip-section-label">FILES DELETED</div>
                  <div className={`chart-tooltip-section-value ${hoveredPoint.deleteCount > 0 ? 'chart-tooltip-value-danger' : ''}`}>
                    {hoveredPoint.deleteCount || 0} {hoveredPoint.deleteCount === 1 ? 'file' : 'files'}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Developer Integration S3-Compatible API Access Card */}
        <div className="card">
          <div className="dev-card-tag">&gt;_ DEVELOPER INTEGRATION</div>
          <h2 className="dev-card-title">S3-Compatible API Access</h2>
          <p className="dev-card-desc">
            Integrate file uploads and downloads into your own apps with a single API key header:
          </p>

          <div className="dev-code-box">
            <button
              onClick={copyCurlCode}
              className="dev-code-copy-btn"
              title="Copy snippet"
            >
              {copiedCode ? <IconCheck size={12} /> : <IconCopy size={12} />}
              <span>{copiedCode ? 'Copied!' : 'Copy'}</span>
            </button>
            <pre>
              <span className="dev-code-comment"># Initiate Direct S3 Upload</span>{'\n'}
              <span className="dev-code-keyword">curl</span> -X POST \{'\n'}
              {'  '}http://localhost:8080/api/v1/uploads/initiate \{'\n'}
              {'  '}-H <span className="dev-code-string">"X-API-Key: cv_live_..."</span> \{'\n'}
              {'  '}-H <span className="dev-code-string">"Content-Type: application/json"</span> \{'\n'}
              {'  '}-d <span className="dev-code-string">'&#123;"filename":"doc.pdf","fileSize":1048576&#125;'</span>
            </pre>
          </div>

          <div className="dev-card-footer">
            <span style={{ color: 'var(--text-secondary)' }}>Authenticate requests</span>
            <Link to="/api-keys">
              <span>Manage Keys</span>
              <IconExternalLink size={13} />
            </Link>
          </div>
        </div>
      </div>

      {/* Bottom Section: Recent File Uploads Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '18px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', borderBottom: '1px solid var(--border-color)' }}>
          <div>
            <h2 className="card-title">Recent File Uploads</h2>
            <p className="card-subtitle">Live storage objects across all buckets</p>
          </div>
          <Link to="/files" className="accent-link" style={{ fontSize: '13px' }}>
            <span>View all files</span>
            <IconExternalLink size={13} />
          </Link>
        </div>

        {recentFiles.length === 0 ? (
          <div className="empty-folder-card" style={{ margin: '20px', border: 'none' }}>
            <div className="empty-folder-icon">
              <IconFile size={36} />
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
                {recentFiles.map((file) => {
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
                          title={`Open / Preview ${fname}`}
                        >
                          <IconFile size={16} style={{ color: 'var(--accent-text)', flexShrink: 0 }} />
                          <span className="table-file-label">{fname}</span>
                        </button>
                      </td>
                      <td className="table-col-mime" style={{ color: 'var(--text-secondary)' }}>{file.contentType || 'application/octet-stream'}</td>
                      <td className="table-col-nowrap">{formatBytes(file.fileSize)}</td>
                      <td className="table-col-nowrap">v{version}</td>
                      <td className="table-col-date" style={{ color: 'var(--text-secondary)' }}>{formatDate(file.createdAt)}</td>
                      <td className="table-col-nowrap">
                        <span className="badge badge-active">{status}</span>
                      </td>
                      <td className="table-col-checksum" style={{ fontFamily: 'monospace', fontSize: '11px', color: 'var(--text-muted)' }}>
                        {checksum ? `${checksum.substring(0, 10)}...` : '—'}
                      </td>
                      <td className="table-col-actions" style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '6px' }}>
                          <button
                            onClick={() => setPreviewFile(file)}
                            className="btn-icon-only"
                            title="Open / Preview"
                          >
                            <IconEye size={14} />
                          </button>
                          <button
                            onClick={(e) => handleDownload(file, e)}
                            className="btn-icon-only"
                            title="Download File"
                          >
                            <IconDownload size={14} />
                          </button>
                          <button
                            onClick={() => setDetailsFile(file)}
                            className="btn-icon-only"
                            title="File Details"
                          >
                            <IconInfo size={14} />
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
            <form onSubmit={handleStartUpload}>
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
                      if (e.target.files?.[0]) setUploadFile(e.target.files[0])
                    }}
                  />
                  <div style={{ color: 'var(--accent-text)', marginBottom: '8px' }}>
                    <IconCloudUpload size={32} />
                  </div>
                  {uploadFile ? (
                    <div>
                      <div className="dropzone-title">{uploadFile.name}</div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        {formatBytes(uploadFile.size)} • {uploadFile.type || 'unknown type'}
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="dropzone-title">Click to select a file</div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                        Direct client-to-storage upload via presigned S3 URLs
                      </div>
                    </div>
                  )}
                </div>

                {isUploading && (
                  <div style={{ marginTop: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                      <span>Uploading to S3...</span>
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
                  disabled={!uploadFile || isUploading}
                  className="btn btn-primary"
                >
                  {isUploading ? 'Uploading...' : 'Start Upload'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* File Preview Modal */}
      {previewFile && (
        <FilePreviewModal
          file={previewFile}
          onClose={() => setPreviewFile(null)}
          onDownload={handleDownload}
        />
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
