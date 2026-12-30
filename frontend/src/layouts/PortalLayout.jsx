import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Bell, ChevronDown, CirclePlus, FolderKanban, LayoutDashboard,
  LogOut, Menu, MessageSquare, MessageSquareWarning, Search, ShieldCheck,
  Users, Wallet, X, RefreshCw
} from 'lucide-react'
import useClientAuth from '../context/useClientAuth.js'
import useFreelancerAuth from '../context/useFreelancerAuth.js'
import clientPortalApi from '../services/clientPortalApi.js'
import './PortalLayout.css'

const links = {
  client: [
    ['dashboard', 'Overview'],
    ['projects', 'My Projects'],
    ['freelancers', 'Find Freelancers'],
    ['applications', 'Applications'],
    ['tasks', 'Contracts & Tasks'],
    ['messages', 'Messages'],
    ['notifications', 'Notifications'],
    ['profile', 'My Profile'],
    ['complaints', 'Complaints & Reports'],
  ],
  freelancer: [
    ['dashboard', 'Overview'],
    ['projects', 'Browse Projects'],
    ['applications', 'My Applications'],
    ['tasks', 'Contracts & Tasks'],
    ['messages', 'Messages'],
    ['notifications', 'Notifications'],
    ['profile', 'Professional Profile'],
    ['complaints', 'Complaints & Reports'],
  ],
}

export default function PortalLayout({ role }) {
  const isClient = role === 'client'
  const { client, signOut: signOutClient } = useClientAuth()
  const { freelancer, signOut: signOutFreelancer } = useFreelancerAuth()
  const account = isClient ? client : freelancer
  const signOut = isClient ? signOutClient : signOutFreelancer
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (isClient) {
    return <ClientPortalShell account={account} signOut={signOut} />
  }

  async function handleSignOut() {
    setBusy(true)
    setError('')
    try {
      await signOut()
      navigate(`/${role}/login`, { replace: true })
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to sign out. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="portal-shell">
      <header className="portal-topbar">
        <Link className="portal-brand" to={`/${role}/dashboard`} aria-label="FreelanceHub workspace">
          <span><ShieldCheck size={22} /></span> FreelanceHub
        </Link>
        <div className="portal-topbar__account">
          <span>{account?.name || (isClient ? 'Client' : 'Freelancer')}</span>
          <button type="button" onClick={() => void handleSignOut()} disabled={busy}>
            <LogOut size={16} /> {busy ? 'Signing out...' : 'Sign out'}
          </button>
        </div>
        <button className="portal-menu-toggle" type="button" aria-label="Toggle workspace navigation" onClick={() => setMenuOpen((value) => !value)}>
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </header>
      {error && <p className="portal-alert" role="alert">{error}</p>}
      <div className="portal-frame">
        <aside className={`portal-sidebar${menuOpen ? ' is-open' : ''}`}>
          <p className="portal-sidebar__eyebrow">{isClient ? 'CLIENT WORKSPACE' : 'FREELANCER WORKSPACE'}</p>
          <nav aria-label="Workspace navigation">
            {links[role].map(([path, label]) => (
              <NavLink key={path} to={`/${role}/${path}`} onClick={() => setMenuOpen(false)} className={({ isActive }) => `portal-nav-link${isActive ? ' is-active' : ''}`}>
                {label}
              </NavLink>
            ))}
          </nav>
          <Link className="portal-sidebar__home" to="/">Visit FreelanceHub</Link>
        </aside>
        <main className="portal-main" id="main-content"><Outlet /></main>
      </div>
    </div>
  )
}

const clientNavigation = [
  ['dashboard', 'Dashboard', LayoutDashboard],
  ['post-project', 'Post a Project', CirclePlus],
  ['projects', 'My Projects', FolderKanban],
  ['find-freelancers', 'Find Freelancers', Search],
  ['hired-freelancers', 'Hired Freelancers', Users],
  ['messages', 'Messages', MessageSquare],
  ['payments', 'Payments', Wallet],
  ['reviews-complaints', 'Reviews & Complaints', MessageSquareWarning],
]

const clientPageTitles = {
  '/client/dashboard': 'Dashboard',
  '/client/post-project': 'Post a Project',
  '/client/projects': 'My Projects',
  '/client/find-freelancers': 'Find Freelancers',
  '/client/hired-freelancers': 'Hired Freelancers',
  '/client/messages': 'Messages',
  '/client/payments': 'Payments',
  '/client/reviews-complaints': 'Reviews & Complaints',
  '/client/profile': 'My Profile',
  '/client/settings': 'Settings',
}

function ClientPortalShell({ account, signOut }) {
  const navigate = useNavigate()
  const location = useLocation()
  const headerActionsRef = useRef(null)
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('client-sidebar-collapsed') === 'true')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [logoutOpen, setLogoutOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [avatarSrc, setAvatarSrc] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const unreadCount = notifications.filter((item) => !item.readAt).length
  const messageCount = notifications.filter((item) => !item.readAt && item.type === 'new_message').length

  useEffect(() => {
    function closeMenus(event) {
      if (event.type === 'keydown' && event.key !== 'Escape') return
      if (event.type === 'pointerdown' && headerActionsRef.current?.contains(event.target)) return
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

  useEffect(() => {
    let active = true
    async function loadNotifications() {
      try {
        const { data } = await clientPortalApi.get('/workspace/alerts')
        if (active && data?.success === true) setNotifications(data.notifications || [])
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
    clientPortalApi.get('/profile/avatar', { responseType: 'blob' }).then(({ data }) => {
      if (!active) return
      objectUrl = URL.createObjectURL(data)
      setAvatarSrc(objectUrl)
    }).catch((requestError) => {
      if (!active) return
      setAvatarSrc('')
      if (requestError.response?.status !== 404) {
        setError(requestError.response?.data?.message || 'Profile picture could not be refreshed.')
      }
    })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [account?.avatarUpdatedAt])

  useEffect(() => {
    localStorage.setItem('client-sidebar-collapsed', String(collapsed))
  }, [collapsed])

  async function handleSignOut() {
    setBusy(true)
    setError('')
    try {
      await signOut()
      navigate('/client/login', { replace: true })
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to sign out. Please try again.')
    } finally {
      setBusy(false)
      setLogoutOpen(false)
    }
  }

  async function markNotificationRead(notification) {
    if (notification.readAt) return
    try {
      await clientPortalApi.patch(`/workspace/alerts/${notification._id}/read`)
      setNotifications((current) => current.map((item) => item._id === notification._id ? { ...item, readAt: new Date().toISOString() } : item))
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Notification could not be marked as read.')
    }
  }

  async function markAllRead() {
    try {
      await clientPortalApi.patch('/workspace/alerts/all/read')
      setNotifications((current) => current.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() })))
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Notifications could not be marked as read.')
    }
  }

  const initials = (account?.name || 'Client').split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()

  return (
    <div className={`portal-shell client-shell${collapsed ? ' is-collapsed' : ''}`}>
      {drawerOpen && <button className="client-drawer-backdrop" type="button" aria-label="Close navigation" onClick={() => setDrawerOpen(false)} />}
      <aside className={`client-sidebar${drawerOpen ? ' is-open' : ''}`}>
        <Link className="client-brand" to="/client/dashboard" aria-label="FreelanceHub dashboard">
          <span className="client-brand__mark"><ShieldCheck size={23} /></span>
          <span className="client-brand__name">FreelanceHub</span>
        </Link>
        <p className="client-sidebar__label">Client Panel</p>
        <nav className="client-nav" aria-label="Client navigation">
          {clientNavigation.map(([path, label, Icon]) => (
            <NavLink
              key={path}
              to={`/client/${path}`}
              title={collapsed ? label : undefined}
              onClick={() => setDrawerOpen(false)}
              className={({ isActive }) => `client-nav__link${isActive ? ' is-active' : ''}`}
            >
              <Icon size={20} aria-hidden="true" />
              <span>{label}</span>
              {path === 'messages' && messageCount > 0 && <small>{messageCount}</small>}
            </NavLink>
          ))}
        </nav>
        <button className="client-nav__link client-nav__logout" type="button" onClick={() => setLogoutOpen(true)} title={collapsed ? 'Logout' : undefined}>
          <LogOut size={20} aria-hidden="true" /><span>Logout</span>
        </button>
      </aside>

      <div className="client-app">
        <header className="client-header">
          <div className="client-header__left">
            <button type="button" className="client-header__toggle" aria-label="Toggle sidebar" onClick={() => {
              if (window.matchMedia('(max-width: 760px)').matches) setDrawerOpen((value) => !value)
              else setCollapsed((value) => !value)
            }}>
              {drawerOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <h1>{clientPageTitles[location.pathname] || 'Dashboard'}</h1>
          </div>
          <div className="client-header__actions" ref={headerActionsRef}>
            <button type="button" className="client-header__icon" aria-label="Refresh current page" title="Refresh" onClick={() => window.location.reload()}>
              <RefreshCw size={20} />
            </button>
            <div className="client-header__popover">
              <button type="button" className="client-header__icon" aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`} aria-expanded={notificationsOpen} onClick={() => {
                setNotificationsOpen((value) => !value)
                setProfileOpen(false)
              }}>
                <Bell size={20} />
                {unreadCount > 0 && <span className="client-header__badge">{unreadCount > 99 ? '99+' : unreadCount}</span>}
              </button>
              {notificationsOpen && (
                <div className="client-notification-menu">
                  <div className="client-notification-menu__heading"><strong>Notifications</strong><button type="button" onClick={() => void markAllRead()} disabled={!unreadCount}>Mark all read</button></div>
                  {notifications.slice(0, 8).map((item) => (
                    <Link key={item._id} to={item.href || '/client/dashboard'} className={`client-notification${item.readAt ? '' : ' is-unread'}`} onClick={() => {
                      void markNotificationRead(item)
                      setNotificationsOpen(false)
                    }}>
                      <strong>{item.title}</strong><span>{item.detail}</span><time>{new Date(item.createdAt).toLocaleString()}</time>
                    </Link>
                  ))}
                  {!notifications.length && <p className="portal-empty">You're all caught up.</p>}
                </div>
              )}
            </div>
            <div className="client-header__popover">
              <button type="button" className="client-profile-button" aria-expanded={profileOpen} onClick={() => {
                setProfileOpen((value) => !value)
                setNotificationsOpen(false)
              }}>
                {avatarSrc ? <img className="client-avatar client-avatar--image" src={avatarSrc} alt="" /> : <span className="client-avatar">{initials}</span>}
                <span className="client-profile-button__name">{account?.name || 'Client'}</span>
                <ChevronDown size={16} />
              </button>
              {profileOpen && (
                <div className="client-profile-menu">
                  <Link to="/client/profile" onClick={() => setProfileOpen(false)}>My Profile</Link>
                  <Link to="/client/settings" onClick={() => setProfileOpen(false)}>Settings</Link>
                  <button type="button" onClick={() => { setProfileOpen(false); setLogoutOpen(true) }}>Logout</button>
                </div>
              )}
            </div>
          </div>
        </header>
        {error && <p className="portal-error client-shell-alert" role="alert">{error}</p>}
        <main className="client-main" id="main-content"><Outlet /></main>
      </div>

      {logoutOpen && (
        <div className="client-modal-backdrop" role="presentation">
          <section className="client-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="logout-title">
            <h2 id="logout-title">Log out?</h2>
            <p>Are you sure you want to log out?</p>
            <div className="portal-action-row">
              <button type="button" className="portal-action--secondary" onClick={() => setLogoutOpen(false)} disabled={busy}>Cancel</button>
              <button type="button" className="portal-danger" onClick={() => void handleSignOut()} disabled={busy}>{busy ? 'Logging out...' : 'Logout'}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
