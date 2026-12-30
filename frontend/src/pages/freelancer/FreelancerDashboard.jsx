import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BriefcaseBusiness, CheckCircle2, FileText, Wallet } from 'lucide-react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import useFreelancerAuth from '../../context/useFreelancerAuth.js'
import freelancerWorkspaceApi from '../../services/freelancerWorkspaceApi.js'
import freelancerAuthApi from '../../services/freelancerAuthApi.js'
import TabNavigation from '../../components/freelancer/TabNavigation.jsx'
import './FreelancerPages.css'

const money = (paise) => `₹${(Number(paise || 0) / 100).toLocaleString('en-IN')}`

export default function FreelancerDashboard() {
  const { freelancer } = useFreelancerAuth()
  const [applications, setApplications] = useState([])
  const [contracts, setContracts] = useState([])
  const [summary, setSummary] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reminderDismissed, setReminderDismissed] = useState(
    () => window.localStorage.getItem('freelancer-profile-reminder-dismissed') === 'true',
  )

  useEffect(() => {
    let active = true
    Promise.all([
      freelancerWorkspaceApi.get('/summary'),
      freelancerWorkspaceApi.get('/applications'),
      freelancerWorkspaceApi.get('/contracts'),
      freelancerAuthApi.get('/profile'),
    ]).then(([summaryResult, applicationResult, contractResult, profileResult]) => {
      if (!active) return
      setSummary(summaryResult.data.summary || null)
      setApplications(applicationResult.data.applications || [])
      setContracts(contractResult.data.contracts || [])
      setProfile(profileResult.data.profile || null)
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.message || 'Dashboard information could not be loaded.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const activeContracts = contracts.filter((item) =>
    ['active', 'payment_sent'].includes(item.status))
  const myApplications = applications.filter((item) => item.initiatedBy === 'freelancer')
  const earnings = Number(summary?.earningsPaise || 0)
  const profileIncomplete = !profile?.professionalTitle || !profile?.professionalSummary || !profile?.skills
  const analytics = summary?.analytics || {}
  const applicationOutcome = (analytics.applicationOutcome || []).map((item) => ({
    name: item._id || 'No response',
    value: item.count || 0,
  }))
  const workProgress = (analytics.workProgress || []).map((item) => ({
    name: item._id || 'Unknown',
    value: item.count || 0,
  }))
  const ratingStats = analytics.ratingStats || { averageRating: 0, totalReviews: 0 }

  const cards = [
    { title: 'Total Applications', value: summary?.applications || 0, to: '/freelancer/applications', Icon: FileText, tone: 'blue' },
    { title: 'Active Projects', value: summary?.activeProjects || 0, to: '/freelancer/projects?tab=active', Icon: BriefcaseBusiness, tone: 'mint' },
    { title: 'Completed Projects', value: summary?.completedProjects || 0, to: '/freelancer/projects?tab=completed', Icon: CheckCircle2, tone: 'purple' },
    { title: 'Total Earnings', value: money(earnings), to: '/freelancer/earnings?tab=history', Icon: Wallet, tone: 'orange' },
  ]

  return (
    <section className="fh-page fh-section">
      <div className="fh-dashboard-welcome">
        <h1>Welcome back, {freelancer?.name || 'Freelancer'}</h1>
        <Link className="fh-button" to="/freelancer/find-projects">Find Projects <ArrowRight size={16} /></Link>
      </div>
      <TabNavigation
        ariaLabel="Freelancer project sections"
        activeId="projects"
        items={[
          { id: 'projects', label: 'My Projects', href: '/freelancer/projects' },
          { id: 'applications', label: 'My Applications', count: myApplications.length, href: '/freelancer/applications' },
        ]}
      />
      {error && <p className="fh-error" role="alert">{error}</p>}
      {profileIncomplete && !reminderDismissed && <div className="fh-profile-reminder">
        <span>Complete your profile to help clients discover you.</span>
        <Link to="/freelancer/profile" className="fh-button fh-button--secondary">Complete Profile</Link>
        <button type="button" aria-label="Dismiss profile reminder" onClick={() => {
          window.localStorage.setItem('freelancer-profile-reminder-dismissed', 'true')
          setReminderDismissed(true)
        }}>×</button>
      </div>}
      <div className="fh-stat-grid">
        {cards.map(({ title, value, to, Icon, tone }) => (
          <Link className={`fh-stat-card fh-stat-card--${tone}`} to={to} key={title}>
            <span className="fh-stat-card__label"><Icon size={18} />{title}</span>
            <span className="fh-stat-card__value">{loading ? '…' : value}</span>
          </Link>
        ))}
      </div>
      <div className="dashboard-chart-grid">
        <article className="dashboard-chart-card">
          <div className="dashboard-section-heading"><div><h2>Monthly Earnings</h2><p>Paid milestone earnings</p></div></div>
          {(analytics.earningsMonthly || []).length ? (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={(analytics.earningsMonthly || []).map((item) => ({ month: item._id, earnings: item.earningsPaise / 100 }))}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(value) => `₹${Number(value).toLocaleString('en-IN')}`} />
                <Area type="monotone" dataKey="earnings" stroke="#04765f" fill="#d1fae5" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          ) : <p className="dashboard-empty">No paid earnings yet.</p>}
        </article>
        <article className="dashboard-chart-card">
          <div className="dashboard-section-heading"><div><h2>Application Outcomes</h2><p>Accepted and pending applications</p></div></div>
          {applicationOutcome.length ? (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={applicationOutcome} dataKey="value" nameKey="name" innerRadius={55} outerRadius={82} paddingAngle={3}>
                  {applicationOutcome.map((item, index) => <Cell key={item.name} fill={['#04765f', '#5bb49b', '#a7d8c3', '#94a3b8'][index % 4]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          ) : <p className="dashboard-empty">No application data yet.</p>}
        </article>
        <article className="dashboard-chart-card">
          <div className="dashboard-section-heading"><div><h2>Work Progress</h2><p>Milestones by current status</p></div></div>
          {workProgress.length ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={workProgress}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="value" fill="#04765f" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : <p className="dashboard-empty">No milestone work yet.</p>}
        </article>
        <article className="dashboard-chart-card">
          <div className="dashboard-section-heading"><div><h2>Ratings</h2><p>Client feedback summary</p></div></div>
          <div className="dashboard-rating-summary">
            <strong>{Number(ratingStats.averageRating || 0).toFixed(1)}</strong>
            <span>★</span>
            <small>{ratingStats.totalReviews || 0} {(ratingStats.totalReviews || 0) === 1 ? 'review' : 'reviews'}</small>
          </div>
          <ResponsiveContainer width="100%" height={150}>
            <BarChart data={[
              { name: 'Rating', value: Number(ratingStats.averageRating || 0) },
              { name: 'Maximum', value: 5 },
            ]}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis domain={[0, 5]} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="value" fill="#04765f" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </article>
      </div>
      <div className="fh-dashboard-lists">
        <section className="fh-card">
          <header className="fh-list-heading"><h2>Recent Projects</h2><Link to="/freelancer/projects">View All</Link></header>
          {loading ? <p className="fh-muted">Loading…</p> : activeContracts.slice(0, 5).map((contract) => (
            <Link className="fh-list-row" to="/freelancer/projects" key={contract._id}>
              <span>{contract.project?.title || 'Project contract'}</span><small>{contract.status.replaceAll('_', ' ')}</small>
            </Link>
          ))}
          {!loading && !activeContracts.length && <p className="fh-empty">No active projects yet.</p>}
        </section>
        <section className="fh-card">
          <header className="fh-list-heading"><h2>Recent Applications</h2><Link to="/freelancer/applications">View All</Link></header>
          {loading ? <p className="fh-muted">Loading…</p> : myApplications.slice(0, 5).map((application) => (
            <Link className="fh-list-row" to="/freelancer/applications" key={application._id}>
              <span>{application.project?.title || 'Project'}</span><small>{application.status}</small>
            </Link>
          ))}
          {!loading && !myApplications.length && <p className="fh-empty">No applications yet.</p>}
        </section>
      </div>
    </section>
  )
}
