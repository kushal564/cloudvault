import React from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { AccountDropdown } from './AccountDropdown'
import { ThemeSwitcher } from './ThemeSwitcher'
import {
  LayoutDashboard,
  FolderOpen,
  UploadCloud,
  Sparkles,
  GitBranch,
  Share2,
  KeyRound,
  Webhook,
  BarChart3,
  Archive,
  ShieldCheck,
  Users,
  CreditCard,
  HardDrive,
  Building2,
} from 'lucide-react'

export const Layout: React.FC = () => {
  const { user, tenant } = useAuth()

  const formatBytes = (bytes: number) => {
    if (!bytes || bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`
  }

  const formatPercent = (used: number, total: number): string => {
    if (!total || total <= 0 || !used || used <= 0) return '0%'
    const pct = (used / total) * 100
    if (pct < 0.01) return '< 0.01%'
    if (pct < 1) return `${pct.toFixed(2)}%`
    return `${pct.toFixed(1)}%`
  }

  const usedBytes = tenant?.storageUsedBytes || 0
  const quotaBytes = tenant?.storageQuotaBytes || 0
  const quotaPercentLabel = formatPercent(usedBytes, quotaBytes)
  const quotaPercentWidth = quotaBytes > 0
    ? Math.min(100, Math.max(usedBytes > 0 ? 0.8 : 0, (usedBytes / quotaBytes) * 100))
    : 0

  const isAdmin = user?.role === 'ADMIN'

  const navItems = [
    { to: '/', label: 'Overview', icon: LayoutDashboard },
    { to: '/files', label: 'Files & Folders', icon: FolderOpen },
    { to: '/uploads', label: 'Upload Sessions', icon: UploadCloud },
    { to: '/ai', label: 'AI Document Assistant', icon: Sparkles, badge: 'RAG' },
    { to: '/versions', label: 'File Versions', icon: GitBranch },
    { to: '/sharing', label: 'Shared Links', icon: Share2 },
    { to: '/api-keys', label: 'API Keys', icon: KeyRound },
    { to: '/webhooks', label: 'Webhooks', icon: Webhook },
    { to: '/storage', label: 'Storage Analytics', icon: BarChart3 },
    { to: '/subscription', label: 'Subscription & Quota', icon: CreditCard },
    { to: '/lifecycle', label: 'Lifecycle & Trash', icon: Archive },
    { to: '/audit-logs', label: 'Audit Logs', icon: ShieldCheck },
  ]

  return (
    <div className="flex h-screen bg-surface dark:bg-[#0b0f19] text-slate-800 dark:text-slate-100 overflow-hidden font-sans transition-colors duration-150">
      {/* Sidebar */}
      <aside className="w-64 bg-white dark:bg-[#0e1424] text-slate-700 dark:text-slate-300 flex flex-col flex-shrink-0 border-r border-slate-200 dark:border-slate-800/80 transition-colors duration-150">
        {/* Brand */}
        <div className="h-16 flex items-center gap-3 px-6 border-b border-slate-200 dark:border-slate-800/80 bg-slate-50 dark:bg-[#0a0f1d] transition-colors duration-150">
          <div className="p-2 bg-indigo-600 rounded-xl text-white shadow-md shadow-indigo-500/20">
            <HardDrive className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-slate-900 dark:text-white text-lg tracking-tight">CloudVault</span>
            <span className="block text-[10px] text-indigo-600 dark:text-indigo-400 font-mono tracking-wider uppercase font-semibold">
              Storage Engine
            </span>
          </div>
        </div>

        {/* Tenant Header Card */}
        {tenant && (
          <div className="p-4 border-b border-slate-200 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#111827]/60 transition-colors duration-150">
            <div className="flex items-center gap-2 mb-1.5">
              <Building2 className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Tenant</span>
              <span className="ml-auto text-[10px] font-mono px-2 py-0.2 rounded bg-indigo-50 dark:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-700/50 uppercase font-bold">
                {tenant.plan}
              </span>
            </div>
            <div className="font-semibold text-slate-900 dark:text-white truncate text-sm">{tenant.name}</div>
            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">ID: {tenant.id.substring(0, 8)}...</div>

            {/* Quota bar */}
            <div className="mt-3">
              <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                <span>Storage ({quotaPercentLabel})</span>
                <span>{formatBytes(usedBytes)} / {formatBytes(quotaBytes)}</span>
              </div>
              <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    quotaPercentWidth > 90 ? 'bg-rose-500' : quotaPercentWidth > 75 ? 'bg-amber-400' : 'bg-indigo-500'
                  }`}
                  style={{ width: `${quotaPercentWidth}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Navigation list */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/30'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                  }`
                }
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                <span className="flex-1 truncate">{item.label}</span>
                {item.badge && (
                  <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            )
          })}

          {/* Admin-Only User Management Nav Item */}
          {isAdmin && (
            <div className="pt-2 mt-2 border-t border-slate-200 dark:border-slate-800/80">
              <span className="px-3 text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 block mb-1">
                Administration
              </span>
              <NavLink
                to="/users"
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/30'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                  }`
                }
              >
                <Users className="w-4 h-4 flex-shrink-0 text-indigo-500 dark:text-indigo-400" />
                <span className="flex-1 truncate">User Management</span>
                <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.2 rounded bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                  ADMIN
                </span>
              </NavLink>
            </div>
          )}
        </nav>

        {/* User Mini Footer */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800/80 bg-slate-50 dark:bg-[#0a0f1d] flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 transition-colors duration-150">
          <div className="flex items-center gap-2 truncate">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span className="truncate">{user?.fullName || user?.email}</span>
          </div>
          <span className="text-[10px] font-mono uppercase bg-slate-200 dark:bg-slate-800 px-1.5 py-0.5 rounded text-slate-700 dark:text-slate-300">
            {user?.role}
          </span>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-slate-50 dark:bg-[#0b0f19] transition-colors duration-150">
        {/* Top Header */}
        <header className="h-16 bg-white dark:bg-[#111827] border-b border-slate-200 dark:border-slate-800/90 flex items-center justify-between px-6 sm:px-8 flex-shrink-0 transition-colors duration-150 z-20 shadow-sm">
          {/* Left section: API Version & Engine Status */}
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
              API Version: v1
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:flex items-center gap-1.5 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              S3 Engine Online
            </span>
          </div>

          {/* Right section: Theme Switcher, Organization Name, Dynamic User Role, Profile Avatar Dropdown */}
          <div className="flex items-center gap-3 sm:gap-4">
            <ThemeSwitcher />
            <div className="h-5 w-px bg-slate-200 dark:bg-slate-800" />
            <AccountDropdown />
          </div>
        </header>

        {/* Viewport Outlet */}
        <main className="flex-1 overflow-y-auto p-6 sm:p-8 bg-slate-50/70 dark:bg-[#0b0f19] transition-colors duration-150">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
