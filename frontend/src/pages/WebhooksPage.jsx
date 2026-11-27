import React, { useState, useEffect } from 'react'
import { webhooksApi } from '../services/api'
import { useToast } from '../context/ToastContext'
import { formatDate } from '../utils/formatters'
import { IconWebhook, IconTrash, IconRefresh, IconX, IconCheckCircle, IconExternalLink } from '../components/Icons'

export const WebhooksPage = () => {
  const { toast } = useToast()
  const [webhooks, setWebhooks] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [url, setUrl] = useState('')
  const [description, setDescription] = useState('')
  const [selectedEvents, setSelectedEvents] = useState(['FILE_UPLOADED', 'FILE_DELETED'])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [deliveriesModal, setDeliveriesModal] = useState(null)
  const [deliveries, setDeliveries] = useState([])
  const [isLoadingDeliveries, setIsLoadingDeliveries] = useState(false)
  const [testingId, setTestingId] = useState(null)

  const availableEvents = [
    { id: 'FILE_UPLOADED', label: 'File Upload Completed' },
    { id: 'FILE_DELETED', label: 'File Soft-Deleted' },
    { id: 'FILE_PURGED', label: 'File Permanently Purged' },
    { id: 'FILE_RESTORED', label: 'File Restored' },
    { id: 'SHARE_ACCESSED', label: 'Shared Link Downloaded' },
  ]

  const loadWebhooks = async () => {
    setIsLoading(true)
    try {
      const res = await webhooksApi.list()
      setWebhooks(res?.data?.data || [])
    } catch (err) {
      console.error('Failed to load webhooks:', err)
      setWebhooks([])
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadWebhooks()
  }, [])

  const handleToggleEvent = (eventId) => {
    if (selectedEvents.includes(eventId)) {
      setSelectedEvents(selectedEvents.filter((e) => e !== eventId))
    } else {
      setSelectedEvents([...selectedEvents, eventId])
    }
  }

  const handleCreateWebhook = async (e) => {
    e.preventDefault()
    if (!url.trim()) return
    setIsSubmitting(true)
    try {
      await webhooksApi.create({
        url: url.trim(),
        description: description.trim() || 'CloudVault storage notifications',
        subscribedEvents: selectedEvents,
      })
      toast.success('WEBHOOK REGISTERED', `Endpoint "${url.trim()}" registered successfully.`)
      setUrl('')
      setDescription('')
      setIsCreateOpen(false)
      loadWebhooks()
    } catch (err) {
      const errMsg = err.response?.data?.message || 'Failed to register webhook'
      toast.error('REGISTRATION FAILED', errMsg)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDeleteWebhook = async (wh) => {
    if (!window.confirm(`Delete webhook endpoint ${wh.url}?`)) return
    try {
      await webhooksApi.delete(wh.id)
      toast.success('WEBHOOK DELETED', `Endpoint "${wh.url}" removed.`)
      loadWebhooks()
    } catch (err) {
      const errMsg = err.response?.data?.message || 'Failed to delete webhook'
      toast.error('DELETE FAILED', errMsg)
    }
  }

  const handleViewDeliveries = async (wh) => {
    setDeliveriesModal(wh)
    setIsLoadingDeliveries(true)
    try {
      const res = await webhooksApi.deliveries(wh.id)
      setDeliveries(res?.data?.data?.content || [])
    } catch (err) {
      console.error('Failed to load deliveries:', err)
      setDeliveries([])
    } finally {
      setIsLoadingDeliveries(false)
    }
  }

  const handleTestPing = async (wh) => {
    setTestingId(wh.id)
    try {
      const res = await webhooksApi.test(wh.id)
      const delivery = res?.data?.data
      toast.success(
        'TEST PING DISPATCHED',
        `Status: ${delivery?.status || 'SENT'} (HTTP ${delivery?.responseStatusCode ?? 'Response Pending'}) to ${wh.url}`
      )
    } catch (err) {
      const errMsg = err.response?.data?.message || err.message || 'Test ping failed'
      toast.error('TEST PING FAILED', errMsg)
    } finally {
      setTestingId(null)
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Event Webhooks</h1>
          <p className="page-subtitle">Stream real-time storage event notifications to your HTTP webhooks</p>
        </div>
        <div className="page-actions">
          <button onClick={() => setIsCreateOpen(true)} className="btn btn-primary">
            <IconWebhook size={15} />
            <span>Add Webhook Endpoint</span>
          </button>
          <button onClick={loadWebhooks} className="btn btn-secondary btn-sm">
            <IconRefresh size={14} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {webhooks.length === 0 ? (
          <div className="empty-folder-card" style={{ border: 'none', margin: '40px 0' }}>
            <IconWebhook size={40} style={{ color: 'var(--text-dim)', marginBottom: '8px' }} />
            <div className="empty-folder-title">No webhook endpoints configured</div>
            <p className="empty-folder-desc">Register HTTP endpoints to receive HMAC-signed notifications when files are uploaded or deleted.</p>
            <button onClick={() => setIsCreateOpen(true)} className="btn btn-secondary btn-sm" style={{ marginTop: '8px' }}>
              <span>Register Endpoint</span>
            </button>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>PAYLOAD URL</th>
                  <th>SUBSCRIBED EVENTS</th>
                  <th>CREATED AT</th>
                  <th>STATUS</th>
                  <th style={{ textAlign: 'right' }}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {webhooks.map((wh) => (
                  <tr key={wh.id}>
                    <td>
                      <div style={{ fontFamily: 'monospace', fontWeight: 600, color: 'var(--text-primary)', maxWidth: '280px', overflowWrap: 'anywhere' }}>
                        {wh.url}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                        {(wh.subscribedEvents || ['FILE_UPLOADED']).map((ev) => (
                          <span key={ev} className="badge" style={{ background: 'var(--badge-neutral-bg)', color: 'var(--badge-neutral-text)', fontSize: '10px' }}>
                            {ev}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>{formatDate(wh.createdAt)}</td>
                    <td>
                      <span className="badge badge-active">{wh.status || 'ACTIVE'}</span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '6px' }}>
                        <button
                          onClick={() => handleTestPing(wh)}
                          disabled={testingId === wh.id}
                          className="btn btn-secondary btn-sm"
                          title="Trigger a test ping event"
                          style={{ color: 'var(--accent-text)', borderColor: 'var(--accent-subtle-border)' }}
                        >
                          {testingId === wh.id ? 'Pinging...' : 'Ping Test'}
                        </button>
                        <button
                          onClick={() => handleViewDeliveries(wh)}
                          className="btn btn-secondary btn-sm"
                          title="View delivery history"
                        >
                          Deliveries
                        </button>
                        <button
                          onClick={() => handleDeleteWebhook(wh)}
                          className="btn-icon-only"
                          title="Delete webhook"
                          style={{ color: 'var(--danger-text)' }}
                        >
                          <IconTrash size={14} />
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

      {/* Deliveries Modal */}
      {deliveriesModal && (
        <div className="modal-overlay" onClick={() => setDeliveriesModal(null)}>
          <div className="modal-content" style={{ maxWidth: '640px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Deliveries: {deliveriesModal.url}</h3>
              <button onClick={() => setDeliveriesModal(null)} className="btn-icon-only">
                <IconX size={16} />
              </button>
            </div>
            <div className="modal-body" style={{ maxHeight: '400px', overflowY: 'auto' }}>
              {isLoadingDeliveries ? (
                <div className="loading-container">
                  <div className="spinner"></div>
                  <span>Loading delivery logs...</span>
                </div>
              ) : deliveries.length === 0 ? (
                <div className="empty-folder-card" style={{ border: 'none', margin: '20px 0' }}>
                  <div className="empty-folder-title">No delivery attempts yet</div>
                  <p className="empty-folder-desc">When files are uploaded or deleted, HTTP dispatch attempts appear here.</p>
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>EVENT</th>
                        <th>STATUS CODE</th>
                        <th>ATTEMPTS</th>
                        <th>TIMESTAMP</th>
                      </tr>
                    </thead>
                    <tbody>
                      {deliveries.map((d) => (
                        <tr key={d.id}>
                          <td>
                            <span className="badge" style={{ background: 'var(--accent-subtle-bg)', color: 'var(--accent-text)', fontFamily: 'monospace' }}>
                              {d.eventType}
                            </span>
                          </td>
                          <td>
                            <span className={`badge ${d.responseStatusCode >= 200 && d.responseStatusCode < 300 ? 'badge-active' : 'badge-danger'}`}>
                              {d.responseStatusCode || 'Failed'}
                            </span>
                          </td>
                          <td>{d.attemptCount || 1}</td>
                          <td style={{ color: 'var(--text-secondary)' }}>{formatDate(d.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button onClick={() => setDeliveriesModal(null)} className="btn btn-secondary">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Register Webhook Modal */}
      {isCreateOpen && (
        <div className="modal-overlay" onClick={() => !isSubmitting && setIsCreateOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Register Webhook Endpoint</h3>
              <button onClick={() => setIsCreateOpen(false)} className="btn-icon-only">
                <IconX size={16} />
              </button>
            </div>
            <form onSubmit={handleCreateWebhook}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">PAYLOAD DESTINATION URL</label>
                  <input
                    type="url"
                    required
                    placeholder="https://api.yourdomain.com/webhooks/cloudvault"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    className="form-input"
                    autoFocus
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">DESCRIPTION (OPTIONAL)</label>
                  <input
                    type="text"
                    placeholder="e.g. S3 Upload Ingestion Listener"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="form-input"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">EVENT TRIGGERS</label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '6px' }}>
                    {availableEvents.map((ev) => (
                      <label key={ev.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: 'var(--text-main)', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={selectedEvents.includes(ev.id)}
                          onChange={() => handleToggleEvent(ev.id)}
                        />
                        <span>{ev.label}</span>
                        <code style={{ fontSize: '10px', color: 'var(--accent-text)', background: 'var(--accent-subtle-bg)', padding: '1px 4px', borderRadius: '4px' }}>{ev.id}</code>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => setIsCreateOpen(false)} className="btn btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting || selectedEvents.length === 0} className="btn btn-primary">
                  {isSubmitting ? 'Registering...' : 'Save Webhook'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
