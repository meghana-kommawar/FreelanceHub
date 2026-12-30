import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { MoreVertical } from 'lucide-react'
import { createContractApi } from '../../services/contractApi.js'
import clientPortalApi from '../../services/clientPortalApi.js'
import '../portal/PortalDashboard.css'
import '../portal/PortalModulePage.css'

const pageSize = 8
const statusOptions = [
  ['all', 'All Projects'],
  ['open', 'Open'],
  ['paused', 'Paused'],
  ['closed', 'Closed'],
]

function money(value) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value || 0)
}

export default function ClientProjectsPage() {
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const tab = params.get('tab') === 'applications' ? 'applications' : 'projects'
  const statusFilter = params.get('status') || 'all'
  const selectedProjectId = params.get('project') || ''
  const [projects, setProjects] = useState([])
  const [applications, setApplications] = useState([])
  const [contracts, setContracts] = useState([])
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [selectedApplication, setSelectedApplication] = useState(null)
  const [selectedProject, setSelectedProject] = useState(null)
  const [hireAmount, setHireAmount] = useState('')
  const [confirmAction, setConfirmAction] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(location.state?.message || '')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [projectResponse, applicationResponse, contractResponse] = await Promise.all([
        clientPortalApi.get('/projects'),
        clientPortalApi.get('/workspace/applications'),
        clientPortalApi.get('/workspace/contracts'),
      ])
      setProjects(projectResponse.data.projects || [])
      setApplications(applicationResponse.data.applications || [])
      setContracts(contractResponse.data.contracts || [])
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Projects and applications could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => { void load() })
    return () => window.cancelAnimationFrame(frame)
  }, [load])

  const visibleProjects = useMemo(() => projects.filter((project) => {
    const matchesStatus = statusFilter === 'all' || project.status === statusFilter
    const matchesProject = !selectedProjectId || String(project._id) === selectedProjectId
    const matchesSearch = `${project.title} ${project.category} ${project.requiredSkills}`.toLowerCase().includes(search.toLowerCase())
    return matchesStatus && matchesProject && matchesSearch
  }), [projects, search, statusFilter, selectedProjectId])

  const visibleApplications = useMemo(() => applications.filter((application) => {
    const matchesProject = !selectedProjectId || String(application.project?._id) === selectedProjectId
    const matchesSearch = `${application.project?.title || ''} ${application.freelancer?.name || ''} ${application.freelancer?.skills || ''}`.toLowerCase().includes(search.toLowerCase())
    return matchesProject && matchesSearch
  }), [applications, search, selectedProjectId])

  const rows = tab === 'projects' ? visibleProjects : visibleApplications
  const pageRows = rows.slice(page * pageSize, (page + 1) * pageSize)

  function chooseTab(nextTab) {
    const next = new URLSearchParams(params)
    next.set('tab', nextTab)
    if (nextTab === 'projects') next.delete('project')
    setParams(next)
    setPage(0)
  }

  async function changeProjectStatus(project, status) {
    setBusy(true)
    setError('')
    try {
      const { data } = await clientPortalApi.patch(`/projects/${project._id}/status`, { status })
      if (data?.success !== true) throw new Error(data?.message || 'Project status could not be changed.')
      setProjects((current) => current.map((item) => item._id === project._id ? data.project : item))
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function decideApplication() {
    if (!selectedApplication) return
    setBusy(true)
    setError('')
    try {
      if (confirmAction === 'hire') {
        const { data } = await createContractApi('client').post(
          `/conversations/${selectedApplication.conversationId}`,
          { contractAmount: Number(hireAmount) },
        )
        if (data?.success !== true) throw new Error(data?.message || 'The freelancer could not be hired.')
        setNotice('Freelancer hired. A three-milestone contract was created.')
      } else {
        const { data } = await clientPortalApi.patch(
          `/workspace/applications/${selectedApplication.conversationId}`,
          { status: 'rejected' },
        )
        if (data?.success !== true) throw new Error(data?.message || 'Application could not be rejected.')
        setNotice('Application declined.')
      }
      setConfirmAction('')
      setSelectedApplication(null)
      await load()
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Application could not be updated.')
    } finally {
      setBusy(false)
    }
  }

  function viewApplication(application) {
    setSelectedApplication(application)
    setHireAmount(String(application.proposalAmount || ''))
  }

  return (
    <section>
      <header className="portal-page-heading">
        <p className="portal-eyebrow">PROJECT MANAGEMENT</p>
        <h1>My Projects</h1>
        <p>Manage project progress and review proposals in one place.</p>
      </header>
      <div className="client-tabs" role="tablist" aria-label="Projects and applications">
        <button type="button" role="tab" aria-selected={tab === 'projects'} className={tab === 'projects' ? 'is-selected' : ''} onClick={() => chooseTab('projects')}>My Projects</button>
        <button type="button" role="tab" aria-selected={tab === 'applications'} className={tab === 'applications' ? 'is-selected' : ''} onClick={() => chooseTab('applications')}>Received Applications <span>{applications.length}</span></button>
      </div>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {notice && <p className="portal-success" role="status">{notice}</p>}
      <div className="portal-module__toolbar client-project-toolbar">
        <input aria-label="Search projects or proposals" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0) }} placeholder="Search projects, freelancers or skills..." />
        {tab === 'projects' && (
          <select aria-label="Filter project status" value={statusFilter} onChange={(event) => {
            const next = new URLSearchParams(params)
            if (event.target.value === 'all') next.delete('status')
            else next.set('status', event.target.value)
            setParams(next)
            setPage(0)
          }}>
            {statusOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        )}
        {tab === 'applications' && (
          <select aria-label="Filter by project" value={selectedProjectId} onChange={(event) => {
            const next = new URLSearchParams(params)
            if (event.target.value) next.set('project', event.target.value)
            else next.delete('project')
            setParams(next)
            setPage(0)
          }}>
            <option value="">All projects</option>
            {projects.map((project) => <option key={project._id} value={project._id}>{project.title}</option>)}
          </select>
        )}
        <Link className="portal-action" to="/client/post-project">＋ Post a Project</Link>
      </div>
      {loading ? <p className="portal-loading" role="status">Loading your workspace...</p> : (
        tab === 'projects' ? (
          <div className="client-project-list">
            {pageRows.map((project) => {
              return (
                <article className="client-project-card" key={project._id}>
                  <div className="client-project-card__top">
                    <span className="portal-status">{project.status}</span>
                    <details className="client-project-menu">
                      <summary aria-label={`More actions for ${project.title}`}><MoreVertical size={18} /></summary>
                      <div className="client-project-menu__items">
                        {project.status !== 'closed' && !contracts.some((item) => String(item.project?._id || item.project) === String(project._id)) && <Link to={`/client/post-project?edit=${project._id}`}>Edit Project</Link>}
                        <Link to={`/client/projects?tab=applications&project=${project._id}`}>View Applications</Link>
                        <Link to={`/client/hired-freelancers?project=${project._id}`}>View Hired Freelancers</Link>
                        <Link to={`/client/payments?project=${project._id}&tab=milestones`}>View Payments</Link>
                        {project.status !== 'closed' && !contracts.some((item) => String(item.project?._id || item.project) === String(project._id)) && <button type="button" onClick={() => void changeProjectStatus(project, 'closed')} disabled={busy}>Cancel Project</button>}
                      </div>
                    </details>
                  </div>
                  <h2>{project.title}</h2>
                  <div className="client-project-card__meta">
                    <span><small>Budget</small><strong>{money(project.budget)}</strong></span>
                    <span><small>Deadline</small><strong>{project.deadline ? new Date(project.deadline).toLocaleDateString() : 'Not set'}</strong></span>
                    <span><small>Applications</small><strong>{applications.filter((item) => String(item.project?._id) === String(project._id)).length}</strong></span>
                  </div>
                  <div className="portal-action-row">
                    <button type="button" className="portal-action--secondary" onClick={() => setSelectedProject(project)}>View Details</button>
                    <Link className="client-project-application-count" to={`/client/projects?tab=applications&project=${project._id}`}>View Applications</Link>
                  </div>
                </article>
              )
            })}
            {!pageRows.length && <p className="portal-empty">{projects.length ? 'No projects match these filters.' : "You haven't posted a project yet."}</p>}
          </div>
        ) : (
          <div className="client-project-list">
            {pageRows.map((application) => (
              <article className="client-project-card" key={application._id}>
                <div className="client-project-card__top"><strong>{application.freelancer?.name || 'Freelancer'}</strong><span className="portal-status">{application.status}</span></div>
                <p><strong>{application.project?.title || 'Project'}</strong> · {application.freelancer?.professionalTitle || 'Freelancer'}</p>
                <p>Skills: {application.freelancer?.skills || 'Not listed'} · Proposed {money(application.proposalAmount)} · {application.proposalTimeline || 'Timeline not provided'}</p>
                <small>Received {new Date(application.createdAt).toLocaleDateString()}</small>
                <div className="portal-inline-actions">
                  <button type="button" className="portal-action" onClick={() => viewApplication(application)}>View Proposal</button>
                  <Link className="portal-action--secondary" to={`/client/find-freelancers?freelancer=${application.freelancer?._id || ''}`}>View Freelancer</Link>
                </div>
              </article>
            ))}
            {!pageRows.length && <p className="portal-empty">No applications received for this project.</p>}
          </div>
        )
      )}
      {!loading && rows.length > pageSize && (
        <div className="client-pagination">
          <button type="button" className="portal-action--secondary" disabled={page === 0} onClick={() => setPage((value) => value - 1)}>Previous</button>
          <span>Page {page + 1} of {Math.ceil(rows.length / pageSize)}</span>
          <button type="button" className="portal-action--secondary" disabled={(page + 1) * pageSize >= rows.length} onClick={() => setPage((value) => value + 1)}>Next</button>
        </div>
      )}
      {selectedApplication && (
        <div className="client-modal-backdrop" role="presentation">
          <section className="client-confirm-modal client-proposal-modal" role="dialog" aria-modal="true" aria-labelledby="proposal-title">
            <button type="button" className="client-modal-close" aria-label="Close proposal" onClick={() => { setSelectedApplication(null); setConfirmAction('') }}>×</button>
            <h2 id="proposal-title">Proposal from {selectedApplication.freelancer?.name || 'Freelancer'}</h2>
            <p><strong>Project:</strong> {selectedApplication.project?.title}</p>
            <p><strong>Proposed amount:</strong> {money(selectedApplication.proposalAmount)}</p>
            <p><strong>Estimated duration:</strong> {selectedApplication.proposalTimeline}</p>
            <p className="client-proposal-text">{selectedApplication.coverLetter || 'No proposal note was provided.'}</p>
            <Link className="portal-action--secondary" to={`/client/find-freelancers?tab=all&freelancer=${selectedApplication.freelancer?._id || ''}`} onClick={() => setSelectedApplication(null)}>View Freelancer Profile</Link>
            {selectedApplication.status !== 'rejected' && selectedApplication.status !== 'contract sent' && (
              <>
                <label className="client-field">Agreed contract amount (INR)
                  <input type="number" min="334" max="10000000" step="1" value={hireAmount} onChange={(event) => setHireAmount(event.target.value)} />
                </label>
                <p className="client-form-hint">Hiring creates exactly three milestones (30%, 40%, 30%) from this final amount.</p>
                <div className="portal-action-row">
                  <button type="button" className="portal-action" disabled={busy || !hireAmount} onClick={() => setConfirmAction('hire')}>Accept and Hire</button>
                  <button type="button" className="portal-danger" disabled={busy} onClick={() => setConfirmAction('reject')}>Reject Application</button>
                </div>
              </>
            )}
            {selectedProject && (
              <div className="client-modal-backdrop" role="presentation">
                <section className="client-confirm-modal client-project-details-modal" role="dialog" aria-modal="true" aria-labelledby="client-project-details-title">
                  <button type="button" className="client-modal-close" aria-label="Close project details" onClick={() => setSelectedProject(null)}>×</button>
                  <h2 id="client-project-details-title">{selectedProject.title}</h2>
                  <p>{selectedProject.category} · <span className="portal-status">{selectedProject.status}</span></p>
                  <p>{selectedProject.description}</p>
                  <dl className="client-project-details">
                    <div><dt>Budget range</dt><dd>{money(selectedProject.minimumBudget || selectedProject.budget)}–{money(selectedProject.maximumBudget || selectedProject.budget)}</dd></div>
                    <div><dt>Deadline</dt><dd>{selectedProject.deadline ? new Date(selectedProject.deadline).toLocaleDateString() : '—'}</dd></div>
                    <div><dt>Required skills</dt><dd>{selectedProject.requiredSkills || '—'}</dd></div>
                    <div><dt>Experience</dt><dd>{selectedProject.experienceLevel || '—'}</dd></div>
                    <div><dt>Freelancer positions</dt><dd>{selectedProject.freelancerCount || 1}</dd></div>
                  </dl>
                  <Link className="portal-action" to={`/client/projects?tab=applications&project=${selectedProject._id}`} onClick={() => setSelectedProject(null)}>View Applications</Link>
                </section>
              </div>
            )}
          </section>
        </div>
      )}
      {confirmAction && selectedApplication && (
        <div className="client-modal-backdrop client-modal-backdrop--confirm" role="presentation">
          <section className="client-confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="decision-title">
            <h2 id="decision-title">{confirmAction === 'hire' ? 'Confirm hiring' : 'Reject this proposal?'}</h2>
            <p>{confirmAction === 'hire' ? `Hire ${selectedApplication.freelancer?.name || 'this freelancer'} for ${money(Number(hireAmount))}?` : 'The freelancer will be notified that this application was declined.'}</p>
            <div className="portal-action-row">
              <button type="button" className="portal-action--secondary" onClick={() => setConfirmAction('')} disabled={busy}>Cancel</button>
              <button type="button" className={confirmAction === 'hire' ? 'portal-action' : 'portal-danger'} onClick={() => void decideApplication()} disabled={busy}>{busy ? 'Saving...' : confirmAction === 'hire' ? 'Confirm Hire' : 'Confirm Rejection'}</button>
            </div>
          </section>
        </div>
      )}
    </section>
  )
}
