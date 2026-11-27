import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { authApi } from '../services/api'
import { IconMail, IconLock } from '../components/Icons'

export const LoginPage = () => {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    setIsSubmitting(true)

    try {
      const response = await authApi.login({
        email: email.trim(),
        password,
      })
      if (response.data?.success && response.data?.data) {
        const { accessToken, refreshToken, user, tenant } = response.data.data
        login(accessToken, refreshToken, user, tenant)
        navigate('/')
      } else {
        setError(response.data?.message || 'Authentication failed')
      }
    } catch (err) {
      console.error('Login error:', err)
      const msg = err.response?.data?.message || err.response?.data?.error || 'Invalid email or password'
      setError(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        {/* Top Logo with Purple Glow */}
        <div className="auth-logo-center">
          <div className="auth-logo-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <rect width="20" height="8" x="2" y="3" rx="2"></rect>
              <rect width="20" height="8" x="2" y="13" rx="2"></rect>
              <line x1="6" x2="6.01" y1="7" y2="7"></line>
              <line x1="6" x2="6.01" y1="17" y2="17"></line>
            </svg>
          </div>
        </div>

        {/* Headings */}
        <h1 className="auth-title">Sign In to CloudVault</h1>
        <p className="auth-subtitle">Access your isolated storage partition and developer engine</p>

        {error && (
          <div className="alert alert-danger">
            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="email">ADMIN WORK EMAIL</label>
            <div className="input-with-icon">
              <IconMail size={16} />
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@example.com"
                className="form-input"
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="password">PASSWORD</label>
            <div className="input-with-icon">
              <IconLock size={16} />
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="form-input"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-auth-submit"
          >
            {isSubmitting ? 'Authenticating...' : 'Sign In →'}
          </button>
        </form>

        <div className="auth-footer">
          Don't have an organization account?{' '}
          <Link to="/register">Create one</Link>
        </div>
      </div>
    </div>
  )
}
