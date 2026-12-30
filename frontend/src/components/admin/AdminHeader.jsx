import { ChevronDown, Menu, Bell } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { io } from 'socket.io-client'
import adminApi from '../../services/adminApi.js'
import { chatSocketUrl } from '../../services/chatApi.js'
import './AdminHeader.css'

export default function AdminHeader({ title, admin, onToggle, onRequestLogout }) {
  const [open, setOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const navigate = useNavigate()
  const location = useLocation()
  const name = admin?.name || 'Administrator'
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
  const date = new Intl.DateTimeFormat('en', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }).format(new Date())
  const crumbs = location.pathname.split('/').filter(Boolean)

  useEffect(() => {
    const adminToken = sessionStorage.getItem('freelancehub_admin_token')
    if (!adminToken) return undefined

    adminApi.get('/notifications').then(({ data }) => {
      if (data?.success === true) {
        setUnreadCount((data.notifications || []).filter((item) => !item.readAt).length)
      }
    }).catch(() => {})

    const socket = io(chatSocketUrl, { auth: { adminToken } })
    socket.on('admin:notification', (notification) => {
      if (!notification.readAt) setUnreadCount((count) => count + 1)
    })
    const handleRead = () => setUnreadCount((count) => Math.max(0, count - 1))
    const handleReadAll = () => setUnreadCount(0)
    window.addEventListener('admin-notification-read', handleRead)
    window.addEventListener('admin-notifications-read-all', handleReadAll)
    return () => {
      socket.disconnect()
      window.removeEventListener('admin-notification-read', handleRead)
      window.removeEventListener('admin-notifications-read-all', handleReadAll)
    }
  }, [])

  return (
    <header className="admin-header">
      <div className="admin-header__left">
        <button className="admin-header__toggle" type="button" aria-label="Toggle sidebar" onClick={onToggle}><Menu size={20} /></button>
        <div>
          <nav className="admin-header__breadcrumbs" aria-label="Breadcrumb">
            <span>Admin</span>
            {crumbs.slice(1).map((crumb) => <span key={crumb}> / {title}</span>)}
          </nav>
          <h1>{title}</h1>
        </div>
      </div>
      <div className="admin-header__right">
        <time>{date}</time>
        <button className="admin-header__icon" type="button" aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`} onClick={() => navigate('/admin/notifications')}>
          <Bell size={19} />{unreadCount > 0 && <span className="admin-header__badge">{unreadCount > 99 ? '99+' : unreadCount}</span>}
        </button>
        <div className="admin-header__profile-wrap">
          <button className="admin-header__profile" type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
            <span className="admin-header__avatar">{initials}</span>
            <span className="admin-header__name">{name}</span>
            <ChevronDown size={16} />
          </button>
          {open && (
            <div className="admin-header__menu">
              <button type="button" onClick={() => { setOpen(false); navigate('/admin/settings') }}>My Profile</button>
              <button type="button" onClick={() => { setOpen(false); navigate('/admin/settings') }}>Settings</button>
              <button type="button" onClick={() => { setOpen(false); onRequestLogout() }}>Logout</button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
