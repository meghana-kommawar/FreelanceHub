import {
  BarChart3,
  BriefcaseBusiness,
  Clock,
  LayoutDashboard,
  LogOut,
  MessageSquareHeart,
  MessageSquareWarning,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useEffect, useState } from 'react'
import adminApi from '../../services/adminApi.js'
import './AdminSidebar.css'

const groups = [
  {
    label: 'Overview',
    items: [{ label: 'Dashboard', to: '/admin/dashboard', Icon: LayoutDashboard }],
  },
  {
    label: 'User Management',
    items: [
      { label: 'Manage Clients', to: '/admin/clients', Icon: Users },
      { label: 'Manage Freelancers', to: '/admin/freelancers', Icon: BriefcaseBusiness },
      { label: 'Freelancer Verification', to: '/admin/verification', Icon: UserCheck },
      { label: 'Client Verification', to: '/admin/client-verification', Icon: UserCheck },
      { label: 'Pending Approvals', to: '/admin/approvals', Icon: Clock, badge: 'approvalCount' },
    ],
  },
  {
    label: 'Support',
    items: [
      { label: 'Complaints & Reports', to: '/admin/complaints', Icon: MessageSquareWarning },
      { label: 'Feedback', to: '/admin/feedback', Icon: MessageSquareHeart },
    ],
  },
  {
    label: 'System',
    items: [
      { label: 'Analytics', to: '/admin/analytics', Icon: BarChart3 },
    ],
  },
]

export default function AdminSidebar({ collapsed, mobileOpen, onClose, onRequestLogout }) {
  const [pendingCount, setPendingCount] = useState(null)

  useEffect(() => {
    let active = true
    async function loadPendingCount() {
      try {
        const { data } = await adminApi.get('/dashboard')
        if (active && data?.success === true) {
          setPendingCount(
            typeof data.summary?.pendingApprovals === 'number'
              ? data.summary.pendingApprovals
              : null,
          )
        }
      } catch {
        if (active) setPendingCount(null)
      }
    }
    void loadPendingCount()
    return () => { active = false }
  }, [])

  return (
    <>
      {mobileOpen && <button className="admin-sidebar__scrim" type="button" aria-label="Close sidebar" onClick={onClose} />}
      <aside className={`admin-sidebar${collapsed ? ' admin-sidebar--collapsed' : ''}${mobileOpen ? ' admin-sidebar--mobile-open' : ''}`}>
        <div className="admin-sidebar__brand">
          <div className="admin-sidebar__brand-row">
            <span className="admin-sidebar__mark"><BriefcaseBusiness size={20} /></span>
            <div className="admin-sidebar__brand-copy">
              <strong>Freelance<span>Hub</span></strong>
              <small>Admin Panel</small>
            </div>
            <button className="admin-sidebar__close" type="button" aria-label="Close sidebar" onClick={onClose}><X size={19} /></button>
          </div>
        </div>
        <nav className="admin-sidebar__nav" aria-label="Admin navigation">
          {groups.map((group) => (
            <div className="admin-sidebar__group" key={group.label}>
              <p className="admin-sidebar__group-label">{group.label}</p>
              {group.items.map(({ label, to, Icon, badge }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) => `admin-sidebar__item${isActive ? ' admin-sidebar__item--active' : ''}`}
                  title={collapsed ? label : undefined}
                >
                  <Icon aria-hidden="true" size={19} />
                  <span className="admin-sidebar__item-label">{label}</span>
                  {badge === 'approvalCount' && pendingCount != null && (
                    <span className="admin-sidebar__badge">{pendingCount}</span>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <button className="admin-sidebar__item admin-sidebar__logout" type="button" title={collapsed ? 'Logout' : undefined} onClick={onRequestLogout}>
          <LogOut aria-hidden="true" size={19} />
          <span className="admin-sidebar__item-label">Logout</span>
        </button>
      </aside>
    </>
  )
}
