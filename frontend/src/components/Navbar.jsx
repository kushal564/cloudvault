import React, { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { storageApi } from '../services/api'
import { IconSun, IconMoon, IconUser, IconSettings, IconLogOut, IconMenu } from './Icons'

export const Navbar = ({ onToggleMobileMenu }) => {
  const { user, tenant, logout } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [storageStatus, setStorageStatus] = useState(null)
  const dropdownRef = useRef(null)
  const navigate = useNavigate()

  const userName = user?.fullName || (user?.email ? user.email.split('@')[0] : 'User')
  const tenantName = tenant?.name || 'Organization'
  const roleName = user?.role || 'MEMBER'

  // Calculate user initials
  const initials = userName
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .substring(0, 2)
    .toUpperCase() || 'JD'

  // Fetch real storage provider status
  useEffect(() => {
    let isMounted = true
    const fetchStorageStatus = async () => {
      try {
        const res = await storageApi.status()
        if (isMounted && res?.data?.data) {
          setStorageStatus(res.data.data)
        }
      } catch (err) {
        if (isMounted) {
          setStorageStatus({
            provider: 'unknown',
            engineName: 'Storage Engine',
            healthy: false,
            statusMessage: 'Unable to query storage status',
          })
        }
      }
    }
    fetchStorageStatus()
    return () => { isMounted = false }
  }, [])

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  // Determine display label for engine status
  const engineLabel = storageStatus?.engineName
    ? `${storageStatus.engineName} ${storageStatus.healthy ? 'Online' : 'Degraded'}`
    : 'S3 Engine Online'

  return (
    <header className="header">
      {/* Left: Mobile Menu Toggle & Engine Status Pill */}
      <div className="header-left">
        {onToggleMobileMenu && (
          <button
            type="button"
            className="mobile-menu-btn"
            onClick={onToggleMobileMenu}
            aria-label="Open navigation menu"
          >
            <IconMenu size={18} />
          </button>
        )}
        <div
          className="header-status-pill"
          title={storageStatus?.statusMessage || 'Storage Engine'}
          style={{ cursor: 'pointer' }}
          onClick={() => navigate('/analytics')}
        >
          <span>API Version: v1</span>
          <span
            className="pulse-dot"
            style={{
              backgroundColor: storageStatus?.healthy === false ? '#f59e0b' : '#10b981',
              boxShadow: storageStatus?.healthy === false
                ? '0 0 8px rgba(245, 158, 11, 0.6)'
                : '0 0 8px rgba(16, 185, 129, 0.6)',
            }}
          ></span>
          <span className="header-status-label">{engineLabel}</span>
        </div>
      </div>

      {/* Right: Theme Toggle & User Info */}
      <div className="header-right" ref={dropdownRef}>
        <button
          className="theme-toggle-btn"
          title={theme === 'light' ? 'Switch to Dark Theme' : 'Switch to Light Theme'}
          onClick={toggleTheme}
          aria-label="Toggle Color Theme"
        >
          {theme === 'light' ? <IconMoon size={17} /> : <IconSun size={17} />}
        </button>

        <button
          className="user-profile-btn"
          onClick={() => setDropdownOpen((prev) => !prev)}
        >
          <span className="user-badge-role">{roleName}</span>
          <div className="user-name-tenant">
            <span className="name">{userName}</span>
            <span className="tenant">• {tenantName}</span>
          </div>
          <div className="user-avatar-circle">{initials}</div>
        </button>

        {/* Dropdown Menu */}
        {dropdownOpen && (
          <div className="user-dropdown">
            <button
              className="user-dropdown-item"
              onClick={() => {
                setDropdownOpen(false)
                navigate('/account')
              }}
            >
              <IconUser size={15} />
              <span>Account & Organization</span>
            </button>
            <button
              className="user-dropdown-item"
              onClick={() => {
                setDropdownOpen(false)
                navigate('/subscription')
              }}
            >
              <IconSettings size={15} />
              <span>Subscription & Plan</span>
            </button>
            <button
              className="user-dropdown-item user-dropdown-item-danger"
              onClick={() => {
                setDropdownOpen(false)
                handleLogout()
              }}
            >
              <IconLogOut size={15} />
              <span>Sign Out</span>
            </button>
          </div>
        )}
      </div>
    </header>
  )
}
