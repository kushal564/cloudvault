import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { authApi } from '../services/api'
import { IconBuilding, IconUser, IconMail, IconLock } from '../components/Icons'

export const RegisterPage = () => {
  const [companyName, setCompanyName] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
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

    const fullName = `${firstName.trim()} ${lastName.trim()}`.trim()

    try {
      const response = await authApi.register({
        fullName,
        email: email.trim(),
        companyName: companyName.trim(),
        password,
      })
      if (response.data?.success && response.data?.data) {
        const { accessToken, refreshToken, user, tenant } = response.data.data
        login(accessToken, refreshToken, user, tenant)
        navigate('/')
      } else {
        setError(response.data?.message || 'Registration failed')
      }
    } catch (err) {
      console.error('Registration error:', err)
      const msg = err.response?.data?.message || err.response?.data?.error || 'Registration failed. Check inputs.'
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
        <h1 className="auth-title">Create CloudVault Account</h1>
        <p className="auth-subtitle">Provision an isolated tenant with 1 GB Free Storage</p>

        {error && (
          <div className="alert alert-danger">
            <span>{error}</span>
          </div>
        )}

        {/* Registration Form */}
        <form onSubmit={handleSubmit}>
          {/* Organization / Company Name */}
          <div className="form-group">
            <label className="form-label" htmlFor="companyName">ORGANIZATION / COMPANY NAME</label>
            <div className="input-with-icon">
              <IconBuilding size={16} />
              <input
                id="companyName"
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="CloudVault Technologies"
                className="form-input"
              />
            </div>
          </div>

          {/* First Name & Last Name (Side by Side) */}
          <div className="form-group form-row-2">
            <div>
              <label className="form-label" htmlFor="firstName">FIRST NAME</label>
              <div className="input-with-icon">
                <IconUser size={16} />
                <input
                  id="firstName"
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Alex"
                  className="form-input"
                />
              </div>
            </div>
            <div>
              <label className="form-label" htmlFor="lastName">LAST NAME</label>
              <input
                id="lastName"
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Dev"
                className="form-input"
              />
            </div>
          </div>

          {/* Admin Work Email */}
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
                placeholder="alex@acme.com"
                className="form-input"
              />
            </div>
          </div>

          {/* Password */}
          <div className="form-group">
            <label className="form-label" htmlFor="password">PASSWORD</label>
            <div className="input-with-icon">
              <IconLock size={16} />
              <input
                id="password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 8 characters"
                className="form-input"
              />
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-auth-submit"
          >
            {isSubmitting ? 'Provisioning Tenant...' : 'Initialize Tenant →'}
          </button>
        </form>

        {/* Footer Link */}
        <div className="auth-footer">
          Already have an account?{' '}
          <Link to="/login">Sign In</Link>
        </div>
      </div>
    </div>
  )
}
