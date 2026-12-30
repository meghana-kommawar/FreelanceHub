import { useCallback, useEffect, useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  Ban,
  BadgeCheck,
  BriefcaseBusiness,
  Clock,
  MessageSquareWarning,
  MessageSquareHeart,
  RefreshCw,
  Users,
  UserCheck,
  UserX,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useNavigate } from 'react-router-dom'
import adminApi from '../../services/adminApi.js'
import useAdminAuth from '../../context/useAdminAuth.js'
import './AdminDashboard.css'

const unavailable = 'Unavailable'

function AnimatedCount({ value }) {
  const [shown, setShown] = useState(typeof value === 'number' ? 0 : value)
  useEffect(() => {
    if (typeof value !== 'number') {
      return undefined
    }
    const duration = 500
    const started = performance.now()
    let frame
    function tick(now) {
      const progress = Math.min((now - started) / duration, 1)
      setShown(Math.round(value * progress))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value])
  return <strong>{shown}</strong>
}

function StatCard({ title, value, icon: Icon, color, to, unavailable: isUnavailable, loading }) {
  const navigate = useNavigate()
  return (
    <motion.button
      type="button"
      className="admin-stat-card"
      style={{ '--stat-color': color }}
      onClick={() => to && navigate(to)}
      whileHover={{ y: -3 }}
      transition={{ duration: 0.16 }}
    >
      <span className="admin-stat-card__icon"><Icon size={21} /></span>
      <span className="admin-stat-card__copy">
        <span>{title}</span>
        {loading ? <strong className="admin-stat-card__loading">Loading</strong> : isUnavailable ? <strong>{unavailable}</strong> : <AnimatedCount value={value} />}
      </span>
    </motion.button>
  )
}

function EmptyChart({ message }) {
  return <div className="admin-chart-empty" role="status">{message}</div>
}

function formatDate(value) {
  if (!value) return '-'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleDateString()
}

function statusBadge(status) {
  const normalized = status || 'pending'
  return <span className={`admin-status admin-status--${normalized}`}>{normalized[0].toUpperCase() + normalized.slice(1)}</span>
}

export default function AdminDashboard() {
  const { admin } = useAdminAuth()
  const navigate = useNavigate()
  const prefersReducedMotion = useReducedMotion()
  const [summary, setSummary] = useState(null)
  const [metrics, setMetrics] = useState(null)
  const [trends, setTrends] = useState(null)
  const [summaryError, setSummaryError] = useState('')
  const [summaryLoading, setSummaryLoading] = useState(true)
  const [clients, setClients] = useState([])
  const [freelancers, setFreelancers] = useState([])
  const [accountsLoading, setAccountsLoading] = useState(true)
  const [accountsError, setAccountsError] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [selectedApplication, setSelectedApplication] = useState(null)

  const loadDashboard = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true)
    setSummaryLoading(true)
    setAccountsLoading(true)
    setSummaryError('')
    setAccountsError('')

    const [summaryResult, metricsResult, analyticsResult, clientsResult, freelancersResult] = await Promise.allSettled([
      adminApi.get('/dashboard'),
      adminApi.get('/dashboard/metrics'),
      adminApi.get('/analytics', { params: { months: 12 } }),
      adminApi.get('/accounts/clients'),
      adminApi.get('/accounts/freelancers'),
    ])

    if (summaryResult.status === 'fulfilled' && summaryResult.value.data?.success === true) {
      setSummary(summaryResult.value.data.summary)
    } else {
      setSummary(null)
      setSummaryError(
        summaryResult.status === 'rejected'
          ? summaryResult.reason?.response?.data?.message || 'Dashboard summary could not be loaded.'
          : 'Dashboard summary could not be loaded.',
      )
    }

    if (metricsResult.status === 'fulfilled' && metricsResult.value.data?.success === true) {
      setMetrics(metricsResult.value.data.metrics)
    } else {
      setMetrics(null)
    }
    if (analyticsResult.status === 'fulfilled' && analyticsResult.value.data?.success === true) {
      setTrends(analyticsResult.value.data.trends)
    } else {
      setTrends(null)
    }

    const nextClients = clientsResult.status === 'fulfilled' && clientsResult.value.data?.success === true
      ? clientsResult.value.data.accounts || []
      : null
    const nextFreelancers = freelancersResult.status === 'fulfilled' && freelancersResult.value.data?.success === true
      ? freelancersResult.value.data.accounts || []
      : null
    setClients(nextClients || [])
    setFreelancers(nextFreelancers || [])
    if (!nextClients || !nextFreelancers) {
      setAccountsError(clientsResult.reason?.response?.data?.message || freelancersResult.reason?.response?.data?.message || 'Account information could not be loaded.')
    }

    setSummaryLoading(false)
    setAccountsLoading(false)
    if (manual) setRefreshing(false)
  }, [])

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      void loadDashboard()
    })
    return () => cancelAnimationFrame(frame)
  }, [loadDashboard])

  const clientStats = summary?.clients
  const freelancerStats = summary?.freelancers
  const pendingApprovals = typeof summary?.pendingApprovals === 'number'
    ? summary.pendingApprovals
    : null
  const hasApprovalCounts = ['approved', 'pending', 'rejected'].every(
    (status) => Number.isFinite(freelancerStats?.[status]),
  )

  const latestFreelancers = useMemo(
    () => [...freelancers].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5),
    [freelancers],
  )
  const latestClients = useMemo(
    () => [...clients].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5),
    [clients],
  )

  const registrationData = useMemo(() => {
    const months = new Map()
    for (const [key, values] of Object.entries(trends || {})) {
      for (const value of values) {
        if (!months.has(value._id)) months.set(value._id, { month: value._id, clients: 0, freelancers: 0, projects: 0, contracts: 0 })
        months.get(value._id)[key] = value.count
      }
    }
    return [...months.values()].sort((left, right) => left.month.localeCompare(right.month))
  }, [trends])

  const approvalData = hasApprovalCounts ? [
    { name: 'Approved', value: freelancerStats.approved, color: '#04765F' },
    { name: 'Pending', value: freelancerStats.pending, color: '#F59E0B' },
    { name: 'Rejected', value: freelancerStats.rejected, color: '#EF4444' },
  ] : []

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good Morning' : hour < 18 ? 'Good Afternoon' : 'Good Evening'
  const adminName = admin?.name || 'Administrator'

  const statCards = [
    { title: 'Total Clients', value: clientStats?.total, icon: Users, color: '#DBEAFE', to: '/admin/clients', unavailable: !summaryLoading && !Number.isFinite(clientStats?.total), loading: summaryLoading },
    { title: 'Total Freelancers', value: freelancerStats?.total, icon: BriefcaseBusiness, color: '#D1FAE5', to: '/admin/freelancers', unavailable: !summaryLoading && !Number.isFinite(freelancerStats?.total), loading: summaryLoading },
    { title: 'Pending Approvals', value: pendingApprovals, icon: Clock, color: '#FFEDD5', to: '/admin/approvals', unavailable: !summaryLoading && pendingApprovals == null, loading: summaryLoading },
    { title: 'Approved Freelancers', value: freelancerStats?.approved, icon: BadgeCheck, color: '#DCFCE7', to: '/admin/verification', unavailable: !summaryLoading && !Number.isFinite(freelancerStats?.approved), loading: summaryLoading },
    { title: 'Rejected Freelancers', value: freelancerStats?.rejected, icon: UserX, color: '#FEE2E2', to: '/admin/verification', unavailable: !summaryLoading && !Number.isFinite(freelancerStats?.rejected), loading: summaryLoading },
    { title: 'Blocked Accounts', value: metrics?.blockedAccounts, icon: Ban, color: '#EDE9FE', to: '/admin/blocked-accounts', unavailable: !summaryLoading && !Number.isFinite(metrics?.blockedAccounts), loading: summaryLoading },
    { title: 'Total Complaints', value: metrics?.complaints, icon: MessageSquareWarning, color: '#FCE7F3', to: '/admin/complaints', unavailable: !summaryLoading && !Number.isFinite(metrics?.complaints), loading: summaryLoading },
    { title: 'Total Feedback', value: metrics?.feedback, icon: MessageSquareHeart, color: '#CFFAFE', to: '/admin/feedback', unavailable: !summaryLoading && !Number.isFinite(metrics?.feedback), loading: summaryLoading },
  ]

  return (
    <motion.div className="admin-dashboard" initial={prefersReducedMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }}>
      <section className="admin-welcome">
        <div>
          <h2>{greeting}, {adminName}</h2>
          <p>Here's what's happening on FreelanceHub today.</p>
        </div>
        <button type="button" className="admin-welcome__refresh" onClick={() => loadDashboard(true)} disabled={refreshing}>
          <RefreshCw size={17} className={refreshing ? 'is-spinning' : ''} />
          {refreshing ? 'Refreshing...' : 'Refresh Dashboard'}
        </button>
      </section>

      {(summaryLoading || summaryError) && (
        <div className={`admin-section-message${summaryError ? ' admin-section-message--error' : ''}`} role={summaryError ? 'alert' : 'status'}>
          {summaryLoading ? 'Loading dashboard statistics...' : `${summaryError} `}
          {summaryError && <button type="button" onClick={() => loadDashboard(true)}>Retry</button>}
        </div>
      )}

      {accountsError && (
        <div className="admin-section-message admin-section-message--error" role="alert">
          {accountsError}
          <button type="button" onClick={() => loadDashboard(true)}>Retry</button>
        </div>
      )}

      <section className="admin-stat-grid" aria-label="Platform statistics">
        {statCards.map((card) => <StatCard key={card.title} {...card} />)}
      </section>

      <section className="admin-panel admin-quick-actions">
        <div className="admin-panel__header"><div><h3>Quick Actions</h3><p>Common administration tasks</p></div></div>
        <div className="admin-quick-actions__grid">
          {[
            ['Manage Clients', '/admin/clients', Users],
            ['Manage Freelancers', '/admin/freelancers', BriefcaseBusiness],
            ['Verify Freelancers', '/admin/verification', BadgeCheck],
            ['Verify Clients', '/admin/client-verification', UserCheck],
            ['Pending Approvals', '/admin/approvals', Clock],
            ['View Complaints', '/admin/complaints', MessageSquareWarning],
            ['View Feedback', '/admin/feedback', MessageSquareHeart],
          ].map(([label, to, Icon]) => (
            <button key={label} type="button" onClick={() => navigate(to)}>
              <Icon size={20} />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="admin-panel admin-recent-activity">
        <div className="admin-panel__header"><div><h3>Recent Activity</h3><p>Actual available platform events</p></div></div>
        {summaryLoading ? (
          <EmptyChart message="Loading activity..." />
        ) : summary?.activities?.length ? (
          <ul>
            {summary.activities.slice(0, 8).map((activity) => (
              <li key={activity.id}>
                <span className="admin-recent-activity__dot" />
                <div>
                  <strong>{activity.title}</strong>
                  <p>{activity.detail || '-'}</p>
                </div>
                <time>{formatDate(activity.createdAt)}</time>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyChart message={summaryError ? 'Activity unavailable.' : 'No recent activity found.'} />
        )}
      </section>

      <section className="admin-chart-grid">
        <article className="admin-panel">
          <div className="admin-panel__header"><div><h3>Platform Growth</h3><p>Monthly registrations, projects and contracts</p></div></div>
          {summaryLoading ? <EmptyChart message="Loading analytics..." /> : registrationData.length ? (
            <ResponsiveContainer width="100%" height={250}>
              <AreaChart data={registrationData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Area type="monotone" dataKey="clients" stroke="#3B82F6" fill="#DBEAFE" />
                <Area type="monotone" dataKey="freelancers" stroke="#04765F" fill="#D1FAE5" />
                <Area type="monotone" dataKey="projects" stroke="#D97706" fill="#FEF3C7" />
              </AreaChart>
            </ResponsiveContainer>
          ) : <EmptyChart message="Analytics data is unavailable." />}
        </article>

        <article className="admin-panel">
          <div className="admin-panel__header"><div><h3>Freelancer Approval Status</h3><p>Verified account approval counts</p></div></div>
          {!summaryLoading && hasApprovalCounts ? (
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={approvalData} dataKey="value" nameKey="name" innerRadius={58} outerRadius={88} paddingAngle={3}>
                  {approvalData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          ) : <EmptyChart message={summaryLoading ? 'Loading approval status...' : 'Unavailable'} />}
        </article>

        <article className="admin-panel">
          <div className="admin-panel__header"><div><h3>Complaints Overview</h3><p>Database complaint statuses</p></div></div>
          {metrics?.complaintStatuses ? (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={Object.entries(metrics.complaintStatuses).map(([status, value]) => ({ status, value }))}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" /><XAxis dataKey="status" /><YAxis allowDecimals={false} /><Tooltip />
                <Bar dataKey="value" fill="#04765F" />
              </BarChart>
            </ResponsiveContainer>
          ) : <EmptyChart message="Complaint analytics are unavailable." />}
        </article>
        <article className="admin-panel">
          <div className="admin-panel__header"><div><h3>Feedback Ratings</h3><p>Submitted website feedback ratings</p></div></div>
          {metrics?.feedbackRatings ? (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={metrics.feedbackRatings}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" /><XAxis dataKey="rating" /><YAxis allowDecimals={false} /><Tooltip />
                <Bar dataKey="count" fill="#F59E0B" />
              </BarChart>
            </ResponsiveContainer>
          ) : <EmptyChart message="Feedback analytics are unavailable." />}
        </article>
      </section>

      <section className="admin-table-grid">
        <article className="admin-panel">
          <div className="admin-panel__header">
            <div><h3>Recent Freelancer Applications</h3><p>Latest five applications</p></div>
            <button type="button" className="admin-link-button" onClick={() => navigate('/admin/verification')}>View All</button>
          </div>
          {accountsLoading ? <EmptyChart message="Loading applications..." /> : (
            <div className="admin-table-scroll">
              <table className="admin-table">
                <thead><tr><th>Freelancer Name</th><th>Email Verification</th><th>Skills</th><th>Registration Date</th><th>Approval Status</th><th>View Details</th></tr></thead>
                <tbody>
                  {latestFreelancers.map((account) => (
                    <tr key={account._id}>
                      <td>{account.name || '-'}</td><td>{account.emailVerified ? 'Verified' : 'Unverified'}</td><td>{Array.isArray(account.skills) ? account.skills.slice(0, 3).join(', ') : account.skills || '-'}</td><td>{formatDate(account.createdAt)}</td><td>{statusBadge(account.approvalStatus)}</td>
                      <td><button type="button" className="admin-link-button" onClick={() => setSelectedApplication(account)}>View Details</button></td>
                    </tr>
                  ))}
                  {!latestFreelancers.length && <tr><td colSpan="6"><EmptyChart message="No freelancer applications found." /></td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </article>

        <article className="admin-panel">
          <div className="admin-panel__header"><div><h3>Recently Registered Clients</h3><p>Latest five client accounts</p></div></div>
          {accountsLoading ? <EmptyChart message="Loading clients..." /> : (
            <div className="admin-table-scroll">
              <table className="admin-table">
                <thead><tr><th>Client Name</th><th>Email</th><th>Verification Status</th><th>Registration Date</th><th>Account Status</th></tr></thead>
                <tbody>
                  {latestClients.map((account) => (
                    <tr key={account._id}><td>{account.name || '-'}</td><td>{account.email || '-'}</td><td>{account.emailVerified ? 'Verified' : 'Unverified'}</td><td>{formatDate(account.createdAt)}</td><td>{statusBadge(account.approvalStatus)}</td></tr>
                  ))}
                  {!latestClients.length && <tr><td colSpan="5"><EmptyChart message="No clients found." /></td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </article>
      </section>

      {selectedApplication && (
        <div className="admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedApplication(null) }}>
          <section className="admin-modal admin-details-modal" role="dialog" aria-modal="true" aria-labelledby="application-title">
            <h2 id="application-title">Freelancer Application</h2>
            <dl>
              <dt>Full Name</dt><dd>{selectedApplication.name || '-'}</dd>
              <dt>Email Address</dt><dd>{selectedApplication.email || '-'}</dd>
              <dt>Email Verification</dt><dd>{selectedApplication.emailVerified ? 'Verified' : 'Unverified'}</dd>
              <dt>Skills</dt><dd>{Array.isArray(selectedApplication.skills) ? selectedApplication.skills.join(', ') : selectedApplication.skills || '-'}</dd>
              <dt>LinkedIn</dt><dd>{selectedApplication.linkedinUrl ? <a href={selectedApplication.linkedinUrl} target="_blank" rel="noreferrer">View LinkedIn</a> : '-'}</dd>
              <dt>GitHub</dt><dd>{selectedApplication.githubUrl ? <a href={selectedApplication.githubUrl} target="_blank" rel="noreferrer">View GitHub</a> : '-'}</dd>
              <dt>Registration Date</dt><dd>{formatDate(selectedApplication.createdAt)}</dd>
              <dt>Approval Status</dt><dd>{statusBadge(selectedApplication.approvalStatus)}</dd>
            </dl>
            <div className="admin-modal__actions"><button type="button" className="admin-button admin-button--secondary" onClick={() => setSelectedApplication(null)}>Close</button></div>
          </section>
        </div>
      )}
    </motion.div>
  )
}
