import React, { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { tenantApi } from '../lib/api'
import {
  Users,
  UserPlus,
  Search,
  Filter,
  Shield,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  MoreVertical,
  Mail,
  User,
  Trash2,
  Edit2,
  AlertTriangle,
  AlertCircle,
  X,
  RefreshCw,
  Lock,
  UserCheck,
  UserX,
} from 'lucide-react'

export const UserManagementPage: React.FC = () => {
  const { user: currentUser, tenant } = useAuth()
  const [users, setUsers] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  // Invite Modal State
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteName, setInviteName] = useState('')
  const [inviteRole, setInviteRole] = useState<'EMPLOYEE' | 'VIEWER' | 'ADMIN'>('EMPLOYEE')
  const [invitePassword, setInvitePassword] = useState('')
  const [isInviting, setIsInviting] = useState(false)

  // Edit Role Modal State
  const [roleModalUser, setRoleModalUser] = useState<any | null>(null)
  const [selectedNewRole, setSelectedNewRole] = useState<'ADMIN' | 'EMPLOYEE' | 'VIEWER'>('EMPLOYEE')
  const [isUpdatingRole, setIsUpdatingRole] = useState(false)

  // Feedback banner
  const [alertMessage, setAlertMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const loadUsers = async () => {
    setIsLoading(true)
    try {
      const res = await tenantApi.listUsers()
      if (res.data?.success && res.data?.data) {
        setUsers(res.data.data)
      }
    } catch (err: any) {
      setAlertMessage({
        type: 'error',
        text: err.response?.data?.message || 'Failed to load organization members',
      })
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadUsers()
  }, [])

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setAlertMessage(null)
    setIsInviting(true)

    try {
      const res = await tenantApi.inviteUser({
        email: inviteEmail.trim(),
        fullName: inviteName.trim(),
        role: inviteRole,
        temporaryPassword: invitePassword.trim() || undefined,
      })

      if (res.data?.success) {
        setAlertMessage({
          type: 'success',
          text: `User ${inviteEmail} successfully invited and added to organization!`,
        })
        setIsInviteModalOpen(false)
        setInviteEmail('')
        setInviteName('')
        setInvitePassword('')
        loadUsers()
      } else {
        setAlertMessage({ type: 'error', text: res.data?.message || 'Failed to invite user' })
      }
    } catch (err: any) {
      setAlertMessage({
        type: 'error',
        text: err.response?.data?.message || 'Failed to invite user to organization',
      })
    } finally {
      setIsInviting(false)
    }
  }

  const handleRoleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!roleModalUser) return
    setIsUpdatingRole(true)
    setAlertMessage(null)

    try {
      const res = await tenantApi.updateUserRole(roleModalUser.userId, selectedNewRole)
      if (res.data?.success) {
        setAlertMessage({
          type: 'success',
          text: `Role for ${roleModalUser.fullName} updated to ${selectedNewRole}!`,
        })
        setRoleModalUser(null)
        loadUsers()
      } else {
        setAlertMessage({ type: 'error', text: res.data?.message || 'Failed to update role' })
      }
    } catch (err: any) {
      setAlertMessage({
        type: 'error',
        text: err.response?.data?.message || 'Role change rejected by security policy',
      })
    } finally {
      setIsUpdatingRole(false)
    }
  }

  const handleToggleStatus = async (user: any) => {
    const newStatus = user.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED'
    const confirmPrompt =
      newStatus === 'SUSPENDED'
        ? `Are you sure you want to suspend access for ${user.fullName}? They will be blocked from logging in.`
        : `Reactivate access for ${user.fullName}?`

    if (!confirm(confirmPrompt)) return

    try {
      const res = await tenantApi.updateUserStatus(user.userId, newStatus)
      if (res.data?.success) {
        setAlertMessage({
          type: 'success',
          text: `User ${user.fullName} status updated to ${newStatus}`,
        })
        loadUsers()
      }
    } catch (err: any) {
      setAlertMessage({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update user status',
      })
    }
  }

  const handleRemoveUser = async (user: any) => {
    if (!confirm(`Permanently remove ${user.fullName} (${user.email}) from ${tenant?.name}?`)) {
      return
    }

    try {
      const res = await tenantApi.removeUser(user.userId)
      if (res.data?.success) {
        setAlertMessage({
          type: 'success',
          text: `User ${user.fullName} removed from organization`,
        })
        loadUsers()
      }
    } catch (err: any) {
      setAlertMessage({
        type: 'error',
        text: err.response?.data?.message || 'Removal rejected: cannot remove the last administrator.',
      })
    }
  }

  // Filtered users
  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      !searchQuery.trim() ||
      u.fullName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email?.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesRole = !roleFilter || u.role === roleFilter
    const matchesStatus = !statusFilter || u.status === statusFilter
    return matchesSearch && matchesRole && matchesStatus
  })

  const getRoleBadge = (role: string) => {
    switch (role?.toUpperCase()) {
      case 'ADMIN':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold font-mono px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 uppercase">
            <Shield className="w-3 h-3" /> ADMIN
          </span>
        )
      case 'EMPLOYEE':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold font-mono px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 uppercase">
            <User className="w-3 h-3" /> EMPLOYEE
          </span>
        )
      case 'VIEWER':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 uppercase">
            VIEWER
          </span>
        )
      default:
        return (
          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            {role}
          </span>
        )
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status?.toUpperCase()) {
      case 'ACTIVE':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold font-mono px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> ACTIVE
          </span>
        )
      case 'INVITED':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold font-mono px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 uppercase">
            INVITED
          </span>
        )
      case 'SUSPENDED':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold font-mono px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 uppercase">
            SUSPENDED
          </span>
        )
      default:
        return (
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600">
            {status}
          </span>
        )
    }
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              User & Access Management
            </h1>
            <span className="text-[10px] font-mono uppercase font-extrabold px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
              Admin Exclusive
            </span>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Manage organization members, assign roles (Admin, Employee, Viewer), and manage access privileges
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsInviteModalOpen(true)}
            className="btn-primary text-xs flex items-center gap-2 self-start sm:self-auto"
          >
            <UserPlus className="w-4 h-4" /> Invite New Member
          </button>
        </div>
      </div>

      {alertMessage && (
        <div
          className={`p-4 rounded-xl border text-xs flex items-center gap-2.5 ${
            alertMessage.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300'
          }`}
        >
          {alertMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
          )}
          <span>{alertMessage.text}</span>
        </div>
      )}

      {/* Search & Filters Bar */}
      <div className="card p-4 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by member name or email..."
            className="input pl-9 text-xs"
          />
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="input text-xs py-2 w-full sm:w-40"
          >
            <option value="">All Roles</option>
            <option value="ADMIN">ADMIN</option>
            <option value="EMPLOYEE">EMPLOYEE</option>
            <option value="VIEWER">VIEWER</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input text-xs py-2 w-full sm:w-40"
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="INVITED">INVITED</option>
            <option value="SUSPENDED">SUSPENDED</option>
          </select>

          <button
            onClick={loadUsers}
            title="Refresh"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Users Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-6 py-3.5">Name</th>
                <th className="px-6 py-3.5">Email</th>
                <th className="px-6 py-3.5">Role</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5">Joined</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-400 text-xs">
                    No members matched the given search filter criteria.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const isCurrent = u.userId === currentUser?.id
                  const initials = u.fullName
                    ? u.fullName
                        .split(' ')
                        .map((n: string) => n[0])
                        .slice(0, 2)
                        .join('')
                        .toUpperCase()
                    : u.email?.[0]?.toUpperCase() || 'U'

                  return (
                    <tr key={u.membershipId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition">
                      {/* Name with Avatar */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-600 to-indigo-500 text-white font-bold text-xs flex items-center justify-center flex-shrink-0 shadow-sm">
                            {initials}
                          </div>
                          <div>
                            <span className="font-semibold text-slate-900 dark:text-white block">
                              {u.fullName || 'Member'}
                            </span>
                            {isCurrent && (
                              <span className="text-[10px] text-indigo-500 font-semibold font-mono">
                                (You)
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Email */}
                      <td className="px-6 py-4 text-xs font-mono text-slate-600 dark:text-slate-300">
                        {u.email}
                      </td>

                      {/* Role */}
                      <td className="px-6 py-4">{getRoleBadge(u.role)}</td>

                      {/* Status */}
                      <td className="px-6 py-4">{getStatusBadge(u.status)}</td>

                      {/* Joined Date */}
                      <td className="px-6 py-4 text-xs text-slate-500 dark:text-slate-400 font-mono">
                        {u.joinedAt ? new Date(u.joinedAt).toLocaleDateString() : '—'}
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {/* Role Edit Button */}
                          <button
                            onClick={() => {
                              setRoleModalUser(u)
                              setSelectedNewRole(u.role)
                            }}
                            title="Change Role"
                            className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 rounded-lg transition"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>

                          {/* Toggle Suspend/Active Button */}
                          <button
                            onClick={() => handleToggleStatus(u)}
                            title={u.status === 'SUSPENDED' ? 'Activate User' : 'Suspend User'}
                            className={`p-1.5 rounded-lg transition ${
                              u.status === 'SUSPENDED'
                                ? 'text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/60'
                                : 'text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/60'
                            }`}
                          >
                            {u.status === 'SUSPENDED' ? (
                              <UserCheck className="w-4 h-4" />
                            ) : (
                              <UserX className="w-4 h-4" />
                            )}
                          </button>

                          {/* Remove User Button */}
                          <button
                            onClick={() => handleRemoveUser(u)}
                            title="Remove Member from Organization"
                            className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-lg transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Invite Member Modal */}
      {isInviteModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="card max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
              <h3 className="font-bold text-slate-900 dark:text-white text-lg flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-indigo-500" /> Invite Organization Member
              </h3>
              <button
                onClick={() => setIsInviteModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleInviteSubmit} className="space-y-4">
              <div>
                <label className="label">Work Email</label>
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="employee@company.com"
                  className="input"
                />
              </div>

              <div>
                <label className="label">Full Name</label>
                <input
                  type="text"
                  required
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="e.g. Alex Taylor"
                  className="input"
                />
              </div>

              <div>
                <label className="label">Assigned Role</label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as any)}
                  className="input py-2"
                >
                  <option value="EMPLOYEE">EMPLOYEE (Upload, manage files, share links)</option>
                  <option value="VIEWER">VIEWER (Read-only access, cannot upload/delete)</option>
                  <option value="ADMIN">ADMIN (Full organization control & billing)</option>
                </select>
              </div>

              <div>
                <label className="label">Initial Temporary Password (Optional)</label>
                <input
                  type="text"
                  value={invitePassword}
                  onChange={(e) => setInvitePassword(e.target.value)}
                  placeholder="Auto-generated if left empty"
                  className="input font-mono text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsInviteModalOpen(false)}
                  className="btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isInviting || !inviteEmail || !inviteName}
                  className="btn-primary text-xs flex items-center gap-1.5"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  {isInviting ? 'Inviting...' : 'Send Invitation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Role Modal */}
      {roleModalUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="card max-w-sm w-full p-6 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
              <h3 className="font-bold text-slate-900 dark:text-white text-base">Change Role</h3>
              <button
                onClick={() => setRoleModalUser(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRoleUpdate} className="space-y-4">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Member:</p>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {roleModalUser.fullName}
                </p>
                <p className="text-xs text-slate-400 font-mono">{roleModalUser.email}</p>
              </div>

              <div>
                <label className="label">Select New Role</label>
                <select
                  value={selectedNewRole}
                  onChange={(e) => setSelectedNewRole(e.target.value as any)}
                  className="input py-2"
                >
                  <option value="ADMIN">ADMIN (Full organization control)</option>
                  <option value="EMPLOYEE">EMPLOYEE (Upload and manage files)</option>
                  <option value="VIEWER">VIEWER (Read-only access)</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setRoleModalUser(null)}
                  className="btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingRole}
                  className="btn-primary text-xs"
                >
                  {isUpdatingRole ? 'Updating...' : 'Confirm Role'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
