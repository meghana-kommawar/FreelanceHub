import { useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import AdminSidebar from '../components/admin/AdminSidebar.jsx'
import AdminHeader from '../components/admin/AdminHeader.jsx'
import useAdminAuth from '../context/useAdminAuth.js'
import './AdminLayout.css'

const titleMap = {
  '/admin/dashboard': 'Dashboard',
  '/admin/clients': 'Manage Clients',
  '/admin/freelancers': 'Manage Freelancers',
  '/admin/verification': 'Freelancer Verification',
  '/admin/client-verification': 'Client Verification',
  '/admin/approvals': 'Pending Approvals',
  '/admin/complaints': 'Complaints & Reports',
  '/admin/feedback': 'Feedback',
  '/admin/analytics': 'Analytics',
  '/admin/notifications': 'Settings',
  '/admin/settings': 'Settings',
  '/admin/blocked-accounts': 'Blocked Accounts',
}

export default function AdminLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [logoutOpen, setLogoutOpen] = useState(false)
  const { logout, admin } = useAdminAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const title = titleMap[location.pathname] || 'Admin Panel'
  const [logoutError, setLogoutError] = useState('')
  const [logoutBusy, setLogoutBusy] = useState(false)

  async function confirmLogout() {
    setLogoutBusy(true)
    setLogoutError('')
    try {
      await logout()
      setLogoutOpen(false)
      navigate('/admin/login', { replace: true })
    } catch (error) {
      setLogoutError(error.response?.data?.message || error.message || 'Administrator could not be signed out.')
    } finally {
      setLogoutBusy(false)
    }
  }

  return (
    <div className={`admin-layout${collapsed ? ' admin-layout--collapsed' : ''}`}>
      <AdminSidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        onRequestLogout={() => setLogoutOpen(true)}
      />
      <div className="admin-layout__main">
        <AdminHeader
          title={title}
          admin={admin}
          onToggle={() => {
            if (window.innerWidth <= 820) setMobileOpen((open) => !open)
            else setCollapsed((value) => !value)
          }}
          onRequestLogout={() => setLogoutOpen(true)}
        />
        <main className="admin-layout__content" id="main-content">
          <Outlet />
        </main>
      </div>

      {logoutOpen && (
        <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setLogoutOpen(false)
        }}>
          <section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="logout-title">
            <h2 id="logout-title">Logout Confirmation</h2>
            <p>Are you sure you want to log out of the admin panel?</p>
            {logoutError && <p className="admin-section-message admin-section-message--error" role="alert">{logoutError}</p>}
            <div className="admin-modal__actions">
              <button type="button" className="admin-button admin-button--secondary" onClick={() => setLogoutOpen(false)}>Cancel</button>
              <button type="button" className="admin-button admin-button--danger" onClick={() => void confirmLogout()} disabled={logoutBusy}>{logoutBusy ? 'Signing out...' : 'Logout'}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
