import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Bell, ChevronDown, FileText, FolderKanban, LayoutDashboard, LogOut,
  Menu, MessageSquare, MessageSquareWarning, Search, Settings, Wallet, X,
  RefreshCw,
} from 'lucide-react'
import useFreelancerAuth from '../context/useFreelancerAuth.js'
import freelancerWorkspaceApi from '../services/freelancerWorkspaceApi.js'
import freelancerAuthApi from '../services/freelancerAuthApi.js'
import './FreelancerLayout.css'

const navigation = [
  ['/freelancer/dashboard', 'Dashboard', LayoutDashboard],
  ['/freelancer/find-projects', 'Find Projects', Search],
  ['/freelancer/applications', 'My Applications', FileText],
  ['/freelancer/projects', 'My Projects', FolderKanban],
  ['/freelancer/messages', 'Messages', MessageSquare],
  ['/freelancer/earnings', 'Earnings & Payments', Wallet],
  ['/freelancer/reviews-complaints', 'Reviews & Complaints', MessageSquareWarning],
]

const pageTitles = {
  '/freelancer/dashboard': 'Dashboard',
  '/freelancer/find-projects': 'Find Projects',
  '/freelancer/applications': 'My Applications',
  '/freelancer/projects': 'My Projects',
  '/freelancer/messages': 'Messages',
  '/freelancer/earnings': 'Earnings & Payments',
  '/freelancer/reviews-complaints': 'Reviews & Complaints',
  '/freelancer/profile': 'My Profile',
  '/freelancer/portfolio': 'My Portfolio',
  '/freelancer/payment-qr': 'My Payment QR Code',
  '/freelancer/settings': 'Settings',
}

export default function FreelancerLayout() {
  const { freelancer, signOut } = useFreelancerAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const popoverRef = useRef(null)
  const [collapsed, setCollapsed] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [logoutOpen, setLogoutOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [avatarSrc, setAvatarSrc] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const loadNotifications = async () => {
      try {
        const { data } = await freelancerWorkspaceApi.get('/alerts')
        if (active && data?.success) setNotifications(data.notifications || [])
      } catch {
        if (active) setError('Notifications could not be refreshed.')
      }
    }
    void loadNotifications()
    const timer = window.setInterval(loadNotifications, 30000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])

  useEffect(() => {
    let active = true
    let objectUrl = ''
    freelancerAuthApi.get('/profile/avatar', { responseType: 'blob' }).then(({ data }) => {
      if (!active) return
      objectUrl = URL.createObjectURL(data)
      setAvatarSrc(objectUrl)
    }).catch(() => { if (active) setAvatarSrc('') })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [freelancer?.profileImageUpdatedAt])

  useEffect(() => {
    const closeMenus = (event) => {
      if (event.type === 'keydown' && event.key !== 'Escape') return
      if (event.type === 'pointerdown' && popoverRef.current?.contains(event.target)) return
      setProfileOpen(false)
      setNotificationsOpen(false)
    }
    document.addEventListener('pointerdown', closeMenus)
    document.addEventListener('keydown', closeMenus)
    return () => {
      document.removeEventListener('pointerdown', closeMenus)
      document.removeEventListener('keydown', closeMenus)
    }
  }, [])

  const unread = notifications.filter((item) => !item.readAt).length
  const initials = (freelancer?.name || 'Freelancer')
    .split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()

  async function markRead(item) {
    if (!item.readAt) {
      try {
        await freelancerWorkspaceApi.patch(`/alerts/${item._id}/read`)
        setNotifications((current) => current.map((entry) =>
          entry._id === item._id ? { ...entry, readAt: new Date().toISOString() } : entry))
      } catch {
        setError('This notification could not be marked as read.')
      }
    }
    setNotificationsOpen(false)
  }

  async function markAllRead() {
    try {
      await freelancerWorkspaceApi.patch('/alerts/all/read')
      setNotifications((current) => current.map((item) => ({
        ...item, readAt: item.readAt || new Date().toISOString(),
      })))
    } catch {
      setError('Notifications could not be marked as read.')
    }
  }

  async function logout() {
    setBusy(true)
    setError('')
    try {
      await signOut()
      navigate('/freelancer/login', { replace: true })
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'You could not be logged out. Please try again.')
    } finally {
      setBusy(false)
      setLogoutOpen(false)
    }
  }

  return (
    <div className={`freelancer-shell${collapsed ? ' is-collapsed' : ''}`}>
      {drawerOpen && <button className="freelancer-backdrop" type="button" aria-label="Close navigation" onClick={() => setDrawerOpen(false)} />}
      <aside className={`freelancer-sidebar${drawerOpen ? ' is-open' : ''}`}>
        <Link className="freelancer-brand" to="/freelancer/dashboard"><span className="freelancer-brand__mark">F</span><span className="freelancer-brand__name">FreelanceHub</span></Link>
        <nav className="freelancer-nav" aria-label="Freelancer navigation">
          {navigation.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end={to.endsWith('dashboard')} title={collapsed ? label : undefined}
              onClick={() => setDrawerOpen(false)} className={({ isActive }) => `freelancer-nav__link${isActive ? ' is-active' : ''}`}>
              <Icon size={19} aria-hidden="true" /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <button className="freelancer-nav__link freelancer-nav__logout" type="button" onClick={() => setLogoutOpen(true)} title={collapsed ? 'Logout' : undefined}>
          <LogOut size={19} aria-hidden="true" /><span>Logout</span>
        </button>
      </aside>
      <div className="freelancer-app">
        <header className="freelancer-header">
          <div className="freelancer-header__left">
            <button type="button" className="freelancer-header__toggle" aria-label="Toggle sidebar" onClick={() => {
              if (window.matchMedia('(max-width: 760px)').matches) setDrawerOpen((value) => !value)
              else setCollapsed((value) => !value)
            }}>{drawerOpen ? <X size={20} /> : <Menu size={20} />}</button>
            <h1>{pageTitles[location.pathname] || 'Freelancer Dashboard'}</h1>
          </div>
          <div className="freelancer-header__actions" ref={popoverRef}>
            <button type="button" className="freelancer-header__icon" aria-label="Refresh current page" title="Refresh" onClick={() => window.location.reload()}>
              <RefreshCw size={20} />
            </button>
            <div className="freelancer-popover">
              <button type="button" className="freelancer-header__icon" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} aria-expanded={notificationsOpen}
                onClick={() => { setNotificationsOpen((value) => !value); setProfileOpen(false) }}>
                <Bell size={20} />{unread > 0 && <span className="freelancer-badge">{unread > 99 ? '99+' : unread}</span>}
              </button>
              {notificationsOpen && <div className="freelancer-notifications">
                <div className="freelancer-popover__heading"><span>Notifications</span><button type="button" onClick={() => void markAllRead()} disabled={!unread}>Mark all read</button></div>
                {notifications.slice(0, 8).map((item) => (
                  <Link key={item._id} to={item.href || '/freelancer/dashboard'} className={`freelancer-notification${item.readAt ? '' : ' is-unread'}`} onClick={() => void markRead(item)}>
                    <span>{item.title}</span><small>{item.detail}</small><time>{new Date(item.createdAt).toLocaleString()}</time>
                  </Link>
                ))}
                {!notifications.length && <p className="freelancer-empty">No notifications yet.</p>}
              </div>}
            </div>
            <div className="freelancer-popover">
              <button type="button" className="freelancer-profile-button" aria-expanded={profileOpen} onClick={() => { setProfileOpen((value) => !value); setNotificationsOpen(false) }}>
                {avatarSrc ? <img className="freelancer-avatar freelancer-avatar--image" src={avatarSrc} alt="" /> : <span className="freelancer-avatar">{initials}</span>}<span className="freelancer-profile-button__name">{freelancer?.name || 'Freelancer'}</span><ChevronDown size={16} />
              </button>
              {profileOpen && <div className="freelancer-profile-menu">
                <Link to="/freelancer/profile" onClick={() => setProfileOpen(false)}>My Profile</Link>
                <Link to="/freelancer/portfolio" onClick={() => setProfileOpen(false)}>My Portfolio</Link>
                <Link to="/freelancer/payment-qr" onClick={() => setProfileOpen(false)}>Payment QR Code</Link>
                <Link to="/freelancer/settings" onClick={() => setProfileOpen(false)}><Settings size={15} /> Settings</Link>
                <button type="button" onClick={() => { setProfileOpen(false); setLogoutOpen(true) }}>Logout</button>
              </div>}
            </div>
          </div>
        </header>
        {error && <p className="freelancer-shell-alert" role="alert">{error}</p>}
        <main className="freelancer-main" id="main-content"><Outlet /></main>
      </div>
      {logoutOpen && <div className="freelancer-modal-backdrop" role="presentation"><section className="freelancer-dialog" role="dialog" aria-modal="true" aria-labelledby="freelancer-logout-title">
        <h2 id="freelancer-logout-title">Log out?</h2><p>Are you sure you want to log out?</p>
        <div className="freelancer-actions"><button type="button" className="fh-button fh-button--secondary" onClick={() => setLogoutOpen(false)} disabled={busy}>Cancel</button><button type="button" className="fh-button fh-button--danger" onClick={() => void logout()} disabled={busy}>{busy ? 'Logging out…' : 'Logout'}</button></div>
      </section></div>}
    </div>
  )
}
