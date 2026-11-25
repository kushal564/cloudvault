import React, { useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import {
  Settings,
  Shield,
  Bell,
  HardDrive,
  Building2,
  Lock,
  CheckCircle2,
  KeyRound,
  ExternalLink,
} from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'

export const SettingsPage: React.FC = () => {
  const { user, tenant } = useAuth()
  const location = useLocation()

  // Determine active tab based on path
  const initialTab = location.pathname.includes('/security')
    ? 'security'
    : location.pathname.includes('/notifications')
    ? 'notifications'
    : 'general'

  const [activeTab, setActiveTab] = useState<'general' | 'security' | 'notifications'>(initialTab)

  // Notifications state
  const [emailAlerts, setEmailAlerts] = useState(true)
  const [quotaWarnings, setQuotaWarnings] = useState(true)
  const [securityEvents, setSecurityEvents] = useState(true)
  const [notifSaved, setNotifSaved] = useState(false)

  const handleSaveNotifications = (e: React.FormEvent) => {
    e.preventDefault()
    setNotifSaved(true)
    setTimeout(() => setNotifSaved(false), 3000)
  }

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
          Account & Organization Settings
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Configure organization defaults, session safety, and automated email alerts
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-6 text-sm font-semibold">
        <button
          onClick={() => setActiveTab('general')}
          className={`pb-3 flex items-center gap-2 transition ${
            activeTab === 'general'
              ? 'border-b-2 border-indigo-600 text-indigo-600 dark:text-indigo-400'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Settings className="w-4 h-4" /> General Organization
        </button>

        <button
          onClick={() => setActiveTab('security')}
          className={`pb-3 flex items-center gap-2 transition ${
            activeTab === 'security'
              ? 'border-b-2 border-indigo-600 text-indigo-600 dark:text-indigo-400'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Shield className="w-4 h-4" /> Security & Sessions
        </button>

        <button
          onClick={() => setActiveTab('notifications')}
          className={`pb-3 flex items-center gap-2 transition ${
            activeTab === 'notifications'
              ? 'border-b-2 border-indigo-600 text-indigo-600 dark:text-indigo-400'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Bell className="w-4 h-4" /> Notifications
        </button>
      </div>

      {/* General Organization Tab */}
      {activeTab === 'general' && (
        <div className="card p-6 sm:p-7 space-y-6">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Building2 className="w-4 h-4 text-indigo-500" /> Tenant Information
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Tenant Name</label>
              <input
                type="text"
                disabled
                value={tenant?.name || ''}
                className="input bg-slate-50 dark:bg-slate-800/40 text-slate-500 dark:text-slate-400 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="label">Tenant Identifier (Slug)</label>
              <input
                type="text"
                disabled
                value={tenant?.slug || ''}
                className="input bg-slate-50 dark:bg-slate-800/40 text-slate-500 dark:text-slate-400 cursor-not-allowed font-mono text-xs"
              />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/60 text-xs text-slate-700 dark:text-slate-300 space-y-1.5">
            <p className="font-semibold text-indigo-900 dark:text-indigo-300">
              Multi-Tenant Isolation Notice
            </p>
            <p className="leading-relaxed">
              All files, S3 buckets, folders, vectors, and audit logs are strictly isolated under Tenant ID:{' '}
              <code className="font-mono font-bold text-indigo-600 dark:text-indigo-400">{tenant?.id}</code>.
            </p>
          </div>

          <div className="pt-2 flex justify-between items-center text-xs text-slate-500">
            <span>Need to change subscription capacity?</span>
            <Link to="/subscription" className="text-indigo-600 dark:text-indigo-400 hover:underline font-semibold flex items-center gap-1">
              Go to Subscription & Billing <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}

      {/* Security Tab */}
      {activeTab === 'security' && (
        <div className="space-y-6">
          <div className="card p-6 sm:p-7 space-y-5">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Shield className="w-4 h-4 text-indigo-500" /> Authentication & Session Safety
            </h2>

            <div className="space-y-3">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Password Credentials
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Encrypted with BCrypt (salted rounds)
                  </p>
                </div>
                <Link to="/profile" className="btn-secondary text-xs">
                  Change Password
                </Link>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Developer API Keys
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    High-entropy SHA-256 tokens for external programmatic access
                  </p>
                </div>
                <Link to="/api-keys" className="btn-secondary text-xs">
                  Manage API Keys
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Notifications Tab */}
      {activeTab === 'notifications' && (
        <div className="card p-6 sm:p-7 space-y-6">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Bell className="w-4 h-4 text-indigo-500" /> Automated Email Notifications
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 -mt-3">
            Configure system alerts delivered to <code className="font-mono">{user?.email}</code>
          </p>

          {notifSaved && (
            <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span>Notification preferences saved!</span>
            </div>
          )}

          <form onSubmit={handleSaveNotifications} className="space-y-4">
            <label className="flex items-start gap-3 cursor-pointer p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
              <input
                type="checkbox"
                checked={quotaWarnings}
                onChange={(e) => setQuotaWarnings(e.target.checked)}
                className="mt-1 rounded text-indigo-600 focus:ring-indigo-500"
              />
              <div>
                <span className="text-xs font-semibold text-slate-900 dark:text-white block">
                  Storage Quota Threshold Alerts (80% & 95%)
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Notify organization administrators when storage usage approaches quota limits
                </span>
              </div>
            </label>

            <label className="flex items-start gap-3 cursor-pointer p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
              <input
                type="checkbox"
                checked={securityEvents}
                onChange={(e) => setSecurityEvents(e.target.checked)}
                className="mt-1 rounded text-indigo-600 focus:ring-indigo-500"
              />
              <div>
                <span className="text-xs font-semibold text-slate-900 dark:text-white block">
                  Security & API Key Events
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Alert when a new developer API key is generated or a public share link is created
                </span>
              </div>
            </label>

            <div className="flex justify-end pt-3">
              <button type="submit" className="btn-primary text-xs">
                Save Preferences
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
