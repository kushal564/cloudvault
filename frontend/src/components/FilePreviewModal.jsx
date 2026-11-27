import React, { useEffect, useState } from 'react'
import { filesApi, resolveStorageUrl } from '../services/api'
import { formatBytes } from '../utils/formatters'
import { IconDownload, IconExternalLink, IconFile, IconX, IconAlertCircle } from './Icons'

const IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/gif',
  'image/webp',
])

const getPreviewKind = (file) => {
  if (!file) return 'unsupported'
  const mime = (file.contentType || '').toLowerCase().split(';')[0].trim()
  const name = (file.originalFilename || file.filename || '').toLowerCase()

  if (mime === 'application/pdf' || name.endsWith('.pdf')) {
    return 'pdf'
  }
  if (
    IMAGE_MIME_TYPES.has(mime) ||
    /\.(jpe?g|png|gif|webp)$/i.test(name)
  ) {
    return 'image'
  }
  return 'unsupported'
}

export const FilePreviewModal = ({ file, onClose, onDownload }) => {
  const [previewUrl, setPreviewUrl] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const [mediaLoadError, setMediaLoadError] = useState(false)

  const filename = file?.originalFilename || file?.filename || 'Untitled'
  const contentType = file?.contentType || 'application/octet-stream'
  const previewKind = getPreviewKind(file)

  useEffect(() => {
    if (!file) return
    setPreviewUrl(null)
    setError(null)
    setMediaLoadError(false)

    if (previewKind === 'unsupported') {
      return
    }

    let cancelled = false
    const loadPreviewUrl = async () => {
      setIsLoading(true)
      try {
        const res = await filesApi.preview(file.id)
        const rawUrl = res?.data?.data?.url || res?.data?.data?.downloadUrl
        if (!rawUrl) {
          throw new Error('Storage provider did not return an inline preview URL.')
        }
        if (!cancelled) {
          setPreviewUrl(resolveStorageUrl(rawUrl))
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message || err.message || 'Unable to generate secure preview URL.')
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    loadPreviewUrl()
    return () => {
      cancelled = true
    }
  }, [file, previewKind])

  if (!file) return null

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label={`Preview ${filename}`}>
      <div className="modal-content modal-preview-dialog" onClick={(e) => e.stopPropagation()}>
        {/* Preview Header */}
        <div className="modal-header preview-modal-header">
          <div className="preview-header-meta">
            <div className="preview-file-icon">
              <IconFile size={18} />
            </div>
            <div style={{ minWidth: 0 }}>
              <h3 className="modal-title preview-file-title" title={filename}>
                {filename}
              </h3>
              <div className="preview-file-submeta">
                <span>{formatBytes(file.fileSize)}</span>
                <span>•</span>
                <span className="font-mono">{contentType}</span>
              </div>
            </div>
          </div>

          <div className="preview-header-actions">
            {previewUrl && (
              <a
                href={previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary btn-sm"
                title="Open in new browser tab"
              >
                <IconExternalLink size={14} />
                <span>Open Tab</span>
              </a>
            )}
            <button
              type="button"
              onClick={(e) => onDownload?.(file, e)}
              className="btn btn-primary btn-sm"
              title="Download file"
            >
              <IconDownload size={14} />
              <span>Download</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="btn-icon-only"
              aria-label="Close preview"
              title="Close preview"
            >
              <IconX size={16} />
            </button>
          </div>
        </div>

        {/* Preview Body */}
        <div className="modal-body preview-modal-body">
          {previewKind === 'unsupported' ? (
            <div className="preview-unsupported-box">
              <IconAlertCircle size={40} style={{ color: 'var(--accent-text)', marginBottom: '12px' }} />
              <div className="preview-unsupported-title">Preview Not Available</div>
              <p className="preview-unsupported-desc">
                In-app preview is supported for PDF documents and JPEG/PNG images. Files of type{' '}
                <code className="font-mono">{contentType}</code> can be downloaded to inspect locally.
              </p>
              <button
                type="button"
                onClick={(e) => onDownload?.(file, e)}
                className="btn btn-primary"
              >
                <IconDownload size={15} />
                <span>Download "{filename}"</span>
              </button>
            </div>
          ) : isLoading ? (
            <div className="loading-container">
              <div className="spinner"></div>
              <span>Generating secure AWS S3 preview link...</span>
            </div>
          ) : error || mediaLoadError ? (
            <div className="preview-unsupported-box">
              <IconAlertCircle size={40} style={{ color: 'var(--danger-color)', marginBottom: '12px' }} />
              <div className="preview-unsupported-title">Unable to Render Preview</div>
              <p className="preview-unsupported-desc">
                {error || 'The browser could not render this object inline. You can still download it securely.'}
              </p>
              <button
                type="button"
                onClick={(e) => onDownload?.(file, e)}
                className="btn btn-primary"
              >
                <IconDownload size={15} />
                <span>Download "{filename}"</span>
              </button>
            </div>
          ) : previewKind === 'image' && previewUrl ? (
            <div className="preview-image-stage">
              <img
                src={previewUrl}
                alt={filename}
                className="preview-image-element"
                onError={() => setMediaLoadError(true)}
              />
            </div>
          ) : previewKind === 'pdf' && previewUrl ? (
            <div className="preview-pdf-stage">
              <iframe
                src={previewUrl}
                title={`PDF preview: ${filename}`}
                className="preview-pdf-frame"
              />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
