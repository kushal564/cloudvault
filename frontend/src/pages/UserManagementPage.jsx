import React, { useState, useEffect } from 'react'
import { tenantApi } from '../services/api'
import { useToast } from '../context/ToastContext'
import { formatDate } from '../utils/formatters'
import { IconUsers, IconUser, IconRefresh, IconX, IconCheckCircle, IconMail } from '../components/Icons'

export const UserManagementPage = () => {
  const { toast } = useToast()
  const [users, setUsers] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [isInviteOpen, setIsInviteOpen] = useState(false)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteFullName, setInviteFullName] = useState('')
  const [inviteRole, setInviteRole] = useState('MEMBER')
  const [invitePassword, setInvitePassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [actionMsg, setActionMsg] = useState(null)

  const loadUsers = async () => {
    setIsLoading(true)
    try {
      const res = await tenantApi.listUsers()
      setUsers(res?.data?.data || [])
    } catch (err) {
      console.error('Failed to load tenant users:', err)
      setUsers([])
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadUsers()
  }, [])

  const handleInviteUser = async (e) => {
    e.preventDefault()
    if (!inviteEmail.trim()) return
    setIsSubmitting(true)
    try {
      await tenantApi.inviteUser({
        email: inviteEmail.trim(),
        fullName: inviteFullName.trim(),
        role: inviteRole,
        temporaryPassword: invitePassword.trim() || undefined,
        password: invitePassword.trim() || undefined,
      })
      toast.success('USER ADDED', `User "${inviteEmail}" has been added to organization.`)
      setInviteEmail('')
      setInviteFullName('')
      setInvitePassword('')
      setIsInviteOpen(false)
      loadUsers()
    } catch (err) {
      const errMsg = err.response?.data?.message || 'Failed to add user'
      toast.error('INVITE FAILED', errMsg)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleRoleChange = async (user, newRole) => {
    if (user.role === newRole) return
    try {
      await tenantApi.updateUserRole(user.userId || user.id, { role: newRole })
      toast.success('ROLE UPDATED', `Updated ${user.email} role to ${newRole}.`)
      loadUsers()
    } catch (err) {
      const errMsg = err.response?.data?.message || 'Failed to update user role'
      toast.error('ROLE UPDATE FAILED', errMsg)
    }
  }

  const handleRemoveUser = async (user) => {
    if (!window.confirm(`Remove user ${user.fullName || user.email} from organization?`)) return
    try {
      await tenantApi.removeUser(user.userId || user.id)
      toast.success('USER REMOVED', `User ${user.fullName || user.email} removed from organization.`)
      loadUsers()
    } catch (err) {
      const errMsg = err.response?.data?.message || 'Failed to remove user'
      toast.error('REMOVE FAILED', errMsg)
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">User & Access Management</h1>
          <p className="page-subtitle">Manage organization team members, assign RBAC permissions, and invite users</p>
        </div>
        <div className="page-actions">
          <button onClick={() => setIsInviteOpen(true)} className="btn btn-primary">
            <IconUsers size={15} />
            <span>Add Team Member</span>
          </button>
          <button onClick={loadUsers} className="btn btn-secondary btn-sm">
            <IconRefresh size={14} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {actionMsg && (
        <div className="alert alert-success">
          <IconCheckCircle size={16} />
          <span>{actionMsg}</span>
        </div>
      )}

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>TEAM MEMBER</th>
                <th>EMAIL</th>
                <th>ROLE</th>
                <th>JOINED DATE</th>
                <th>STATUS</th>
                <th style={{ textAlign: 'right' }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.userId || u.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div className="user-avatar-circle" style={{ width: '28px', height: '28px', fontSize: '11px' }}>
                        {u.fullName?.charAt(0)?.toUpperCase() || 'U'}
                      </div>
                      <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{u.fullName || 'Member'}</span>
                    </div>
                  </td>
                  <td style={{ color: 'var(--text-secondary)' }}>{u.email}</td>
                  <td>
                    <select
                      value={u.role || 'MEMBER'}
                      onChange={(e) => handleRoleChange(u, e.target.value)}
                      className="select-input"
                      style={{ padding: '4px 8px', fontSize: '12px' }}
                    >
                      <option value="ADMIN">ADMIN</option>
                      <option value="MEMBER">MEMBER</option>
                      <option value="VIEWER">VIEWER</option>
                    </select>
                  </td>
                  <td style={{ color: 'var(--text-secondary)' }}>{formatDate(u.createdAt || u.joinedAt)}</td>
                  <td>
                    <span className="badge badge-active">{u.status || 'ACTIVE'}</span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <button
                      onClick={() => handleRemoveUser(u)}
                      className="btn btn-danger btn-sm"
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Member Modal */}
      {isInviteOpen && (
        <div className="modal-overlay" onClick={() => !isSubmitting && setIsInviteOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Add Organization Member</h3>
              <button onClick={() => setIsInviteOpen(false)} className="btn-icon-only">
                <IconX size={16} />
              </button>
            </div>
            <form onSubmit={handleInviteUser}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">FULL NAME</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Sarah Connor"
                    value={inviteFullName}
                    onChange={(e) => setInviteFullName(e.target.value)}
                    className="form-input"
                    autoFocus
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">EMAIL ADDRESS</label>
                  <input
                    type="email"
                    required
                    placeholder="member@company.com"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    className="form-input"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">INITIAL PASSWORD</label>
                  <input
                    type="password"
                    required
                    placeholder="Min. 8 characters"
                    value={invitePassword}
                    onChange={(e) => setInvitePassword(e.target.value)}
                    className="form-input"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">ORGANIZATION ROLE</label>
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value)}
                    className="form-input"
                  >
                    <option value="MEMBER">MEMBER (Standard Read & Upload)</option>
                    <option value="ADMIN">ADMIN (Full Tenant Control)</option>
                    <option value="VIEWER">VIEWER (Read-Only Access)</option>
                  </select>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => setIsInviteOpen(false)} className="btn btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting} className="btn btn-primary">
                  {isSubmitting ? 'Adding...' : 'Add Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
