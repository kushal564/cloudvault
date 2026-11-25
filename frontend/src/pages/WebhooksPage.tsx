import React, { useState, useEffect } from 'react'
import { webhooksApi } from '../lib/api'
import {
  Webhook,
  Plus,
  Trash2,
  CheckCircle2,
  XCircle,
  Clock,
  Send,
  X,
  Code,
  ShieldCheck,
} from 'lucide-react'

export const WebhooksPage: React.FC = () => {
  const [endpoints, setEndpoints] = useState<any[]>([])
  const [deliveries, setDeliveries] = useState<any[]>([])
  const [selectedEndpointId, setSelectedEndpointId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  // Create Modal
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [url, setUrl] = useState('')
  const [description, setDescription] = useState('')
  const [selectedEvents, setSelectedEvents] = useState<string[]>([
    'FILE_UPLOADED',
    'FILE_PROCESSED',
  ])
  const [isCreating, setIsCreating] = useState(false)

  const availableEvents = [
    { id: 'FILE_UPLOADED', label: 'file.uploaded' },
    { id: 'FILE_PROCESSED', label: 'file.processed' },
    { id: 'FILE_DELETED', label: 'file.deleted' },
    { id: 'VERSION_CREATED', label: 'version.created' },
    { id: 'SHARE_ACCESSED', label: 'share.accessed' },
  ]

  const loadEndpoints = async () => {
    setIsLoading(true)
    try {
      const res = await webhooksApi.listEndpoints()
      if (res?.data?.data) {
        setEndpoints(res.data.data)
        if (res.data.data.length > 0 && !selectedEndpointId) {
          setSelectedEndpointId(res.data.data[0].id)
        }
      }
    } catch (err) {
      console.error('Failed to load webhook endpoints:', err)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadEndpoints()
  }, [])

  useEffect(() => {
    if (!selectedEndpointId) return
    const loadDeliveries = async () => {
      try {
        const res = await webhooksApi.listDeliveries(selectedEndpointId)
        if (res?.data?.data) {
          setDeliveries(res.data.data)
        }
      } catch (err) {
        console.error('Failed to load webhook deliveries:', err)
      }
    }
    loadDeliveries()
  }, [selectedEndpointId])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!url.trim() || selectedEvents.length === 0) return
    setIsCreating(true)

    try {
      await webhooksApi.createEndpoint({
        url: url.trim(),
        description: description.trim() || undefined,
        events: selectedEvents,
      })
      setIsModalOpen(false)
      setUrl('')
      setDescription('')
      loadEndpoints()
    } catch (err) {
      alert('Failed to register webhook endpoint')
    } finally {
      setIsCreating(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this webhook endpoint and stop deliveries?')) return
    try {
      await webhooksApi.deleteEndpoint(id)
      loadEndpoints()
    } catch (err) {
      alert('Failed to delete webhook endpoint')
    }
  }

  const toggleEvent = (eventId: string) => {
    if (selectedEvents.includes(eventId)) {
      setSelectedEvents(selectedEvents.filter((e) => e !== eventId))
    } else {
      setSelectedEvents([...selectedEvents, eventId])
    }
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Webhook Notifications</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Deliver real-time HTTP POST notifications with HMAC-SHA256 signatures on storage events
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="btn-primary text-xs flex items-center gap-2 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" /> Add Webhook Endpoint
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Endpoints List */}
        <div className="card p-4 space-y-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-2">
            Configured Endpoints ({endpoints.length})
          </span>

          {endpoints.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No webhook endpoints registered</p>
          ) : (
            endpoints.map((ep) => (
              <div
                key={ep.id}
                onClick={() => setSelectedEndpointId(ep.id)}
                className={`p-3.5 rounded-xl border text-xs cursor-pointer transition ${
                  selectedEndpointId === ep.id
                    ? 'bg-indigo-50/60 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40 border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[180px]">{ep.url}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      handleDelete(ep.id)
                    }}
                    className="text-slate-400 hover:text-rose-500 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 font-mono truncate">Secret: whsec_{ep.secretKey?.substring(0, 8)}...</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {ep.events?.map((ev: string, idx: number) => (
                    <span
                      key={idx}
                      className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-mono"
                    >
                      {ev}
                    </span>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Deliveries History */}
        <div className="lg:col-span-2 card p-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Delivery Event Logs</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Retry queue with exponential backoff</p>
            </div>
            <span className="text-xs font-mono px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" />
              HMAC Signature: X-CloudVault-Signature
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-900/60 text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-2.5">Event</th>
                  <th className="px-4 py-2.5">HTTP Status</th>
                  <th className="px-4 py-2.5">Attempts</th>
                  <th className="px-4 py-2.5">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {deliveries.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-slate-400 text-xs">
                      No delivery attempts logged for this endpoint yet.
                    </td>
                  </tr>
                ) : (
                  deliveries.map((del) => (
                    <tr key={del.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-mono font-medium text-slate-900 dark:text-white">{del.eventType}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 rounded font-mono font-bold text-[10px] ${
                            del.responseStatusCode >= 200 && del.responseStatusCode < 300
                              ? 'bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300'
                              : 'bg-rose-50 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {del.responseStatusCode || 'ERR'}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono">{del.attemptCount || 1} / 3</td>
                      <td className="px-4 py-3 text-slate-400 font-mono">
                        {new Date(del.createdAt).toLocaleTimeString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Add Endpoint Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="card max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-slate-900 dark:text-white text-lg">Add Webhook Endpoint</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              <div>
                <label className="label">
                  Payload URL
                </label>
                <input
                  type="url"
                  required
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://api.yourdomain.com/webhooks/cloudvault"
                  className="input font-mono text-xs"
                />
              </div>

              <div>
                <label className="label">
                  Description (Optional)
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Document Indexer Pipeline"
                  className="input"
                />
              </div>

              <div>
                <label className="label">
                  Subscribe to Events
                </label>
                <div className="space-y-2">
                  {availableEvents.map((ev) => (
                    <label key={ev.id} className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedEvents.includes(ev.id)}
                        onChange={() => toggleEvent(ev.id)}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span className="font-mono">{ev.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="btn-primary text-xs"
                >
                  {isCreating ? 'Registering...' : 'Register Endpoint'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
