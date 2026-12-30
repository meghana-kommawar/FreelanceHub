import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BriefcaseBusiness, FileText, FolderKanban, Wallet } from 'lucide-react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import clientPortalApi from '../../services/clientPortalApi.js'
import useClientAuth from '../../context/useClientAuth.js'
import '../portal/PortalDashboard.css'

function ClientDashboard() {
  const { client } = useClientAuth()
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const analytics = summary?.analytics
  const projectMonthly = analytics?.projectMonthly || []
  const applicationMonthly = analytics?.applicationMonthly || []
  const projectStatus = (analytics?.projectStatus || []).map((item) => ({
    name: item._id || 'Unknown',
    value: item.count || 0,
  }))
  const hiringStatus = (analytics?.hiringStats || []).map((item) => ({
    name: item._id || 'Unknown',
    value: item.count || 0,
  }))
  const budget = analytics?.budgetStats || {}

  useEffect(() => {
    let active = true
    clientPortalApi.get('/workspace/summary').then(({ data }) => {
      if (!active) return
      if (data?.success !== true || !data.summary) throw new Error('Workspace summary could not be loaded.')
      setSummary(data.summary)
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.message || requestError.message || 'Workspace summary could not be loaded.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  return (
    <section>
      <header className="client-dashboard-welcome">
        <h1>Welcome back, {client?.name || 'Client'}</h1>
        <Link className="portal-action client-post-project-action" to="/client/post-project">＋ Post a Project</Link>
      </header>
      {error && <p className="portal-error" role="alert">{error}</p>}
      <div className="portal-stat-grid">
        {[
          ['Total Projects', summary?.projects, '/client/projects', FolderKanban, 'blue'],
          ['Active Projects', summary?.activeProjects, '/client/projects?status=open', BriefcaseBusiness, 'mint'],
          ['Received Applications', summary?.applications, '/client/projects?tab=applications', FileText, 'orange'],
          ['Total Paid', summary?.totalPaidPaise, '/client/payments?tab=history', Wallet, 'purple'],
        ].map(([label, count, to, Icon, tone]) => (
          <Link className={`client-stat-card client-stat-card--${tone}`} to={to} key={label}>
            <span className="client-stat-card__icon"><Icon size={22} /></span>
            <span>{label}</span>
            <strong>{loading ? '…' : label === 'Total Paid' ? formatINR(count) : count ?? '—'}</strong>
          </Link>
        ))}
      </div>
      <div className="dashboard-chart-grid">
        <article className="dashboard-chart-card">
          <div className="dashboard-section-heading"><div><h2>Project Activity</h2><p>Projects posted over the last 12 months</p></div></div>
          {projectMonthly.length ? (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={projectMonthly.map((item) => ({ month: item._id, projects: item.count }))}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Area type="monotone" dataKey="projects" stroke="#04765f" fill="#d1fae5" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          ) : <p className="dashboard-empty">No project activity yet.</p>}
        </article>
        <article className="dashboard-chart-card">
          <div className="dashboard-section-heading"><div><h2>Applications Received</h2><p>Monthly proposals from freelancers</p></div></div>
          {applicationMonthly.length ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={applicationMonthly.map((item) => ({ month: item._id, applications: item.count }))}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="applications" fill="#04765f" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : <p className="dashboard-empty">No applications yet.</p>}
        </article>
        <article className="dashboard-chart-card">
          <div className="dashboard-section-heading"><div><h2>Project Status</h2><p>Current portfolio distribution</p></div></div>
          {projectStatus.length ? (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={projectStatus} dataKey="value" nameKey="name" innerRadius={55} outerRadius={82} paddingAngle={3}>
                  {projectStatus.map((item, index) => <Cell key={item.name} fill={['#04765f', '#5bb49b', '#a7d8c3', '#94a3b8'][index % 4]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          ) : <p className="dashboard-empty">No project status data.</p>}
        </article>
        <article className="dashboard-chart-card">
          <div className="dashboard-section-heading"><div><h2>Hiring Performance</h2><p>Contracts created from applications</p></div></div>
          {hiringStatus.length ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={hiringStatus} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                <YAxis type="category" dataKey="name" width={90} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="value" fill="#04765f" radius={[0, 5, 5, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : <p className="dashboard-empty">No hiring activity yet.</p>}
          <div className="dashboard-budget-row">
            <span><small>Total budget</small><strong>{formatINR((budget.totalBudget || 0) * 100)}</strong></span>
            <span><small>Average budget</small><strong>{formatINR((budget.averageBudget || 0) * 100)}</strong></span>
          </div>
        </article>
      </div>
      <div className="client-dashboard-columns">
        <article className="portal-panel">
          <div className="client-section-heading"><h2>Recent Projects</h2><Link to="/client/projects">View All</Link></div>
          {summary?.recentProjects?.length ? summary.recentProjects.map((project) => (
            <Link className="client-dashboard-row" to={`/client/projects?tab=projects&project=${project._id}`} key={project._id}>
              <span><strong>{project.title}</strong><small>{project.category} · {project.deadline ? new Date(project.deadline).toLocaleDateString() : 'No deadline'}</small></span>
              <span className="portal-status">{project.status}</span>
            </Link>
          )) : <p className="portal-empty">You haven't posted a project yet.</p>}
        </article>
        <article className="portal-panel">
          <div className="client-section-heading"><h2>Recent Applications</h2><Link to="/client/projects?tab=applications">View All</Link></div>
          {summary?.recentApplications?.length ? summary.recentApplications.map((application) => (
            <Link className="client-dashboard-row" to={`/client/projects?tab=applications&project=${application.project?._id || ''}`} key={application._id}>
              <span><strong>{application.freelancer?.name || 'Freelancer'}</strong><small>{application.project?.title || 'Project'} · {application.proposalAmount ? formatINR(application.proposalAmount * 100) : 'Proposal received'}</small></span>
              <span className="portal-status">{application.applicationStatus}</span>
            </Link>
          )) : <p className="portal-empty">No applications received yet.</p>}
        </article>
      </div>
    </section>
  )
}

function formatINR(amountPaise = 0) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(amountPaise / 100)
}

export default ClientDashboard
