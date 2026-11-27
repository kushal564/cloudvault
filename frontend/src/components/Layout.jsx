import React, { useState, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { Navbar } from './Navbar'

export const Layout = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const { pathname } = useLocation()
  const isChat = pathname === '/ai-assistant'

  useEffect(() => {
    window.scrollTo(0, 0)
    setMobileMenuOpen(false)
  }, [pathname])

  return (
    <div className={`app-container ${isChat ? 'app-container-chat' : ''}`}>
      {mobileMenuOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}
      <Sidebar mobileOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />
      <div className={`main-wrapper ${isChat ? 'main-wrapper-chat' : ''}`}>
        <Navbar onToggleMobileMenu={() => setMobileMenuOpen((prev) => !prev)} />
        <main className={`content-container ${isChat ? 'content-container-chat' : ''}`}>
          <Outlet />
        </main>
      </div>
    </div>
  )
}
