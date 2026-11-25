import React, { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useTheme } from '../contexts/ThemeContext'
import {
  User,
  Settings,
  CreditCard,
  Shield,
  Bell,
  Sun,
  Moon,
  LogOut,
  ChevronDown,
  Building2,
  Check,
  Sparkles,
} from 'lucide-react'

export const AccountDropdown: React.FC = () => {
  const { user, tenant, logout } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      document.addEventListener('keydown', handleKeyDown)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  const handleNavigate = (path: string) => {
    setIsOpen(false)
    navigate(path)
  }

  const handleSignOut = () => {
    setIsOpen(false)
    logout()
    navigate('/login')
  }

  const getRoleBadgeColor = (role?: string) => {
    switch (role?.toUpperCase()) {
      case 'ADMIN':
        return 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300 dark:border-indigo-800/80'
      case 'EMPLOYEE':
        return 'bg-blue-100 text-blue-700 dark:bg-blue-950/80 dark:text-blue-300 dark:border-blue-800/80'
      case 'VIEWER':
        return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
      default:
        return 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
    }
  }

  const initials = user?.fullName
    ? user.fullName
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : user?.email?.[0]?.toUpperCase() || 'U'

  return (
    <div className="relative" ref={menuRef}>
      {/* Trigger Button */}
      <button
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex items-center gap-3 p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        aria-haspopup="true"
        aria-expanded={isOpen}
      >
        <div className="hidden sm:block text-right">
          <p className="text-xs font-semibold text-slate-900 dark:text-white leading-tight truncate max-w-[140px]">
            {user?.fullName || user?.email}
          </p>
          <div className="flex items-center justify-end gap-1.5 mt-0.5">
            <span
              className={`text-[10px] font-bold font-mono px-1.5 py-0.2 rounded border uppercase tracking-wider ${getRoleBadgeColor(
                user?.role
              )}`}
            >
              {user?.role || 'USER'}
            </span>
            <span className="text-[11px] text-slate-400 dark:text-slate-500 truncate max-w-[90px]">
              • {tenant?.name}
            </span>
          </div>
        </div>

        {/* Avatar with status glow */}
        <div className="relative">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-indigo-500 text-white flex items-center justify-center text-xs font-bold shadow-md shadow-indigo-500/20 ring-2 ring-white dark:ring-slate-800">
            {initials}
          </div>
          <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 border-2 border-white dark:border-slate-900 rounded-full" />
        </div>

        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 dark:text-slate-500 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-indigo-500' : ''
          }`}
        />
      </button>

      {/* Popover Menu */}
      {isOpen && (
        <div
          className="absolute right-0 mt-2 w-72 sm:w-80 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 shadow-2xl z-50 overflow-hidden transform opacity-100 scale-100 transition ease-out duration-150 animate-in fade-in-50 zoom-in-95"
          role="menu"
        >
          {/* Header Account Info */}
          <div className="p-4 bg-slate-50/80 dark:bg-slate-900/80 border-b border-slate-100 dark:border-slate-800/80">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-600 to-indigo-500 text-white flex items-center justify-center text-sm font-bold shadow-md shadow-indigo-600/30 flex-shrink-0">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {user?.fullName || 'CloudVault User'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate font-mono">
                  {user?.email}
                </p>
                <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                  <span
                    className={`text-[10px] font-bold font-mono px-2 py-0.5 rounded border uppercase tracking-wider ${getRoleBadgeColor(
                      user?.role
                    )}`}
                  >
                    {user?.role || 'USER'}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300 font-medium px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <Building2 className="w-3 h-3 text-indigo-500" />
                    <span className="truncate max-w-[120px]">{tenant?.name}</span>
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Navigation Options */}
          <div className="p-2 space-y-0.5">
            <button
              onClick={() => handleNavigate('/profile')}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition"
              role="menuitem"
            >
              <div className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                <User className="w-4 h-4" />
              </div>
              <div className="flex-1 text-left">
                <span className="block">My Profile</span>
                <span className="text-[10px] text-slate-400 dark:text-slate-500 font-normal">
                  Personal credentials & full name
                </span>
              </div>
            </button>

            <button
              onClick={() => handleNavigate('/settings')}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition"
              role="menuitem"
            >
              <div className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                <Settings className="w-4 h-4" />
              </div>
              <div className="flex-1 text-left">
                <span className="block">Manage Account</span>
                <span className="text-[10px] text-slate-400 dark:text-slate-500 font-normal">
                  Organization configuration & preferences
                </span>
              </div>
            </button>

            <button
              onClick={() => handleNavigate('/subscription')}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition"
              role="menuitem"
            >
              <div className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                <CreditCard className="w-4 h-4" />
              </div>
              <div className="flex-1 text-left">
                <div className="flex items-center gap-1.5">
                  <span>Subscription & Billing</span>
                  <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 font-bold uppercase">
                    {tenant?.plan || 'FREE'}
                  </span>
                </div>
                <span className="text-[10px] text-slate-400 dark:text-slate-500 font-normal">
                  Storage quotas & plan upgrades
                </span>
              </div>
            </button>

            <button
              onClick={() => handleNavigate('/settings/security')}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition"
              role="menuitem"
            >
              <div className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
                <Shield className="w-4 h-4" />
              </div>
              <div className="flex-1 text-left">
                <span className="block">Security Settings</span>
                <span className="text-[10px] text-slate-400 dark:text-slate-500 font-normal">
                  Active sessions & password safety
                </span>
              </div>
            </button>

            <button
              onClick={() => handleNavigate('/settings/notifications')}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition"
              role="menuitem"
            >
              <div className="p-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
                <Bell className="w-4 h-4" />
              </div>
              <div className="flex-1 text-left">
                <span className="block">Notification Preferences</span>
                <span className="text-[10px] text-slate-400 dark:text-slate-500 font-normal">
                  Storage alert threshold emails
                </span>
              </div>
            </button>

            {/* Theme Toggle within Menu */}
            <div className="pt-1 border-t border-slate-100 dark:border-slate-800/80">
              <button
                onClick={toggleTheme}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition"
                role="menuitem"
              >
                <div className="flex items-center gap-3">
                  <div className="p-1.5 rounded-lg bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400">
                    {theme === 'dark' ? (
                      <Moon className="w-4 h-4" />
                    ) : (
                      <Sun className="w-4 h-4" />
                    )}
                  </div>
                  <div className="text-left">
                    <span className="block">Interface Theme</span>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 font-normal capitalize">
                      {theme} Mode Active
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-mono text-slate-600 dark:text-slate-300">
                  <span>{theme === 'dark' ? 'Dark' : 'Light'}</span>
                </div>
              </button>
            </div>
          </div>

          {/* Footer Sign out */}
          <div className="p-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
            <button
              onClick={handleSignOut}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
              role="menuitem"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out of Console</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
