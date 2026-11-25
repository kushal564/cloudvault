import React, { useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { userApi } from '../lib/api'
import {
  User,
  Mail,
  Building2,
  Shield,
  Calendar,
  Lock,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Camera,
  Save,
  RotateCcw,
} from 'lucide-react'

export const ProfilePage: React.FC = () => {
  const { user, tenant, updateUser } = useAuth()

  // Profile Edit State
  const [fullName, setFullName] = useState(user?.fullName || '')
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileMessage, setProfileMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  // Password Change State
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showCurrentPass, setShowCurrentPass] = useState(false)
  const [showNewPass, setShowNewPass] = useState(false)
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [passwordMessage, setPasswordMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  // Avatar Selection State
  const [avatarColor, setAvatarColor] = useState('indigo')

  const initials = fullName
    ? fullName
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : user?.email?.[0]?.toUpperCase() || 'U'

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setProfileMessage(null)

    if (!fullName.trim() || fullName.trim().length < 2) {
      setProfileMessage({ type: 'error', text: 'Full name must be at least 2 characters' })
      return
    }

    setProfileSaving(true)
    try {
      const res = await userApi.updateProfile({ fullName: fullName.trim() })
      if (res.data?.success) {
        updateUser({ fullName: fullName.trim() })
        setProfileMessage({ type: 'success', text: 'Profile name successfully updated!' })
      } else {
        setProfileMessage({ type: 'error', text: res.data?.message || 'Failed to update profile' })
      }
    } catch (err: any) {
      setProfileMessage({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update profile. Please try again.',
      })
    } finally {
      setProfileSaving(false)
    }
  }

  const handleResetProfile = () => {
    setFullName(user?.fullName || '')
    setProfileMessage(null)
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPasswordMessage(null)

    if (newPassword.length < 8) {
      setPasswordMessage({ type: 'error', text: 'New password must be at least 8 characters long' })
      return
    }

    if (newPassword !== confirmPassword) {
      setPasswordMessage({ type: 'error', text: 'New password and confirmation do not match' })
      return
    }

    if (currentPassword === newPassword) {
      setPasswordMessage({ type: 'error', text: 'New password must be different from current password' })
      return
    }

    setPasswordSaving(true)
    try {
      const res = await userApi.changePassword({ currentPassword, newPassword })
      if (res.data?.success) {
        setPasswordMessage({ type: 'success', text: 'Password successfully changed!' })
        setCurrentPassword('')
        setNewPassword('')
        setConfirmPassword('')
      } else {
        setPasswordMessage({ type: 'error', text: res.data?.message || 'Failed to change password' })
      }
    } catch (err: any) {
      setPasswordMessage({
        type: 'error',
        text: err.response?.data?.message || 'Current password incorrect or validation error.',
      })
    } finally {
      setPasswordSaving(false)
    }
  }

  const joinedFormatted = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : 'Active member'

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
          My Profile & Credentials
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Manage your personal details, role assignments, and security settings
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Avatar & Account Card */}
        <div className="space-y-6">
          <div className="card p-6 text-center">
            <div className="relative inline-block mx-auto mb-4">
              <div
                className={`w-24 h-24 rounded-2xl flex items-center justify-center text-2xl font-extrabold text-white shadow-xl shadow-indigo-500/20 ring-4 ring-white dark:ring-slate-800 ${
                  avatarColor === 'indigo'
                    ? 'bg-gradient-to-tr from-indigo-600 to-indigo-400'
                    : avatarColor === 'purple'
                    ? 'bg-gradient-to-tr from-purple-600 to-purple-400'
                    : 'bg-gradient-to-tr from-blue-600 to-cyan-400'
                }`}
              >
                {initials}
              </div>
            </div>

            <h2 className="text-lg font-bold text-slate-900 dark:text-white truncate">
              {fullName || user?.email}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5 truncate">
              {user?.email}
            </p>

            {/* Avatar Theme Chips */}
            <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800/80">
              <span className="text-[11px] font-semibold uppercase text-slate-400 dark:text-slate-500 block mb-2">
                Avatar Gradient
              </span>
              <div className="flex items-center justify-center gap-2">
                {[
                  { id: 'indigo', bg: 'bg-indigo-600' },
                  { id: 'purple', bg: 'bg-purple-600' },
                  { id: 'blue', bg: 'bg-blue-600' },
                ].map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setAvatarColor(c.id)}
                    className={`w-6 h-6 rounded-full ${c.bg} ring-2 transition-all ${
                      avatarColor === c.id
                        ? 'ring-indigo-400 scale-110'
                        : 'ring-transparent hover:scale-105'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Read-Only Account Details */}
            <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800/80 space-y-3 text-left">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-indigo-500" /> Organization
                </span>
                <span className="font-semibold text-slate-900 dark:text-slate-200">
                  {tenant?.name}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-indigo-500" /> Assigned Role
                </span>
                <span className="font-mono font-bold text-[10px] px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                  {user?.role}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-indigo-500" /> Joined Organization
                </span>
                <span className="text-slate-600 dark:text-slate-300 font-mono text-[11px]">
                  {joinedFormatted}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Columns: Edit Profile & Change Password */}
        <div className="lg:col-span-2 space-y-8">
          {/* Section 1: Personal Details */}
          <div className="card p-6 sm:p-7">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <User className="w-4 h-4 text-indigo-500" /> Personal Information
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-6">
              Update your display name across CloudVault workspace activity
            </p>

            {profileMessage && (
              <div
                className={`mb-5 p-3.5 rounded-xl border text-xs flex items-center gap-2.5 ${
                  profileMessage.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800/80 text-emerald-800 dark:text-emerald-300'
                    : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800/80 text-rose-800 dark:text-rose-300'
                }`}
              >
                {profileMessage.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                )}
                <span>{profileMessage.text}</span>
              </div>
            )}

            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div>
                <label className="label">Full Name</label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Jane Doe"
                    className="input"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="label mb-0">Email Address</label>
                  <span className="text-[11px] text-slate-400 dark:text-slate-500 flex items-center gap-1 font-mono">
                    <Lock className="w-3 h-3 text-slate-400" /> Read-only security policy
                  </span>
                </div>
                <div className="relative">
                  <input
                    type="email"
                    disabled
                    value={user?.email || ''}
                    className="input bg-slate-50 dark:bg-slate-800/40 text-slate-500 dark:text-slate-400 cursor-not-allowed border-dashed"
                  />
                </div>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1.5">
                  To change your account email, please contact your tenant organization administrator.
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={handleResetProfile}
                  className="btn-secondary text-xs flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Cancel
                </button>
                <button
                  type="submit"
                  disabled={profileSaving || fullName === user?.fullName}
                  className="btn-primary text-xs flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  {profileSaving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>

          {/* Section 2: Security & Password */}
          <div className="card p-6 sm:p-7">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Lock className="w-4 h-4 text-indigo-500" /> Change Password
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-6">
              Ensure your password is at least 8 characters long and contains letters and numbers
            </p>

            {passwordMessage && (
              <div
                className={`mb-5 p-3.5 rounded-xl border text-xs flex items-center gap-2.5 ${
                  passwordMessage.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800/80 text-emerald-800 dark:text-emerald-300'
                    : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800/80 text-rose-800 dark:text-rose-300'
                }`}
              >
                {passwordMessage.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                )}
                <span>{passwordMessage.text}</span>
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label className="label">Current Password</label>
                <div className="relative">
                  <input
                    type={showCurrentPass ? 'text' : 'password'}
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                    className="input pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPass(!showCurrentPass)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600"
                  >
                    {showCurrentPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">New Password</label>
                  <div className="relative">
                    <input
                      type={showNewPass ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Min. 8 characters"
                      className="input pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPass(!showNewPass)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600"
                    >
                      {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="label">Confirm New Password</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="input"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="submit"
                  disabled={passwordSaving || !currentPassword || !newPassword || !confirmPassword}
                  className="btn-primary text-xs flex items-center gap-1.5"
                >
                  <Lock className="w-3.5 h-3.5" />
                  {passwordSaving ? 'Verifying & Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}
