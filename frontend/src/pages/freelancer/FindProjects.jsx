import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Filter, Search } from 'lucide-react'
import freelancerProjectApi from '../../services/freelancerProjectApi.js'
import freelancerWorkspaceApi from '../../services/freelancerWorkspaceApi.js'
import useFreelancerAuth from '../../context/useFreelancerAuth.js'
import TabNavigation from '../../components/freelancer/TabNavigation.jsx'
import './FreelancerPages.css'

const getSkills = (value) => String(value || '').split(/[,|]/).map((item) => item.trim()).filter(Boolean)

function ApplicationModal({ project, onClose, onSubmit, busy }) {
  const [form, setForm] = useState({ proposalAmount: '', proposalTimeline: '', coverLetter: '' })
  return <div className="fh-modal-backdrop" role="presentation"><form className="fh-modal fh-page" role="dialog" aria-modal="true" aria-labelledby="fh-apply-title" onSubmit={(event) => {
    event.preventDefault()
    onSubmit(form)
  }}>
    <h2 id="fh-apply-title">Apply for {project.title}</h2>
    <label>Proposal message<textarea required minLength="10" maxLength="2000" value={form.coverLetter} onChange={(event) => setForm({ ...form, coverLetter: event.target.value })} /></label>
    <label>Proposed amount (INR)<input type="number" min="100" max="10000000" step="1" required value={form.proposalAmount} onChange={(event) => setForm({ ...form, proposalAmount: event.target.value })} /></label>
    <label>Estimated completion time<input required maxLength="120" value={form.proposalTimeline} onChange={(event) => setForm({ ...form, proposalTimeline: event.target.value })} placeholder="e.g. 3 weeks" /></label>
    <div className="fh-form-actions"><button type="button" className="fh-button fh-button--secondary" onClick={onClose} disabled={busy}>Cancel</button><button type="submit" className="fh-button" disabled={busy}>{busy ? 'Submitting…' : 'Submit Proposal'}</button></div>
  </form></div>
}

function ProjectCard({ project, recommended = false, onDetails, matchScore, matchedSkills }) {
  const skills = getSkills(project.requiredSkills)
  return <article className="fh-card fh-project-card">
    <div className="fh-project-card__top"><div><h3>{project.title}</h3><span className="fh-muted">{project.client?.name || 'Verified client'} · {project.category}</span></div>
      {Number.isFinite(matchScore) && <span className="fh-match-score">{matchScore}% match</span>}
    </div>
    {recommended && <p className="fh-recommendation-note">{matchedSkills.length ? `Relevant skills: ${matchedSkills.join(', ')}` : 'Based on your profile and project details.'}</p>}
    <p>{project.description?.slice(0, 240)}{project.description?.length > 240 ? '…' : ''}</p>
    <div className="fh-tag-list">{skills.slice(0, 4).map((skill) => <span className="fh-tag" key={skill}>{skill}</span>)}{skills.length > 4 && <span className="fh-tag">+{skills.length - 4}</span>}</div>
    <div className="fh-project-meta"><span>Budget: ₹{Number(project.budget || 0).toLocaleString('en-IN')}</span><span>Deadline: {project.deadline ? new Date(project.deadline).toLocaleDateString() : 'Not specified'}</span><span>Positions: {project.positionsAvailable ?? project.freelancerCount ?? 1}</span></div>
    <button className="fh-project-details-link" type="button" onClick={() => onDetails(project)}>View Details</button>
  </article>
}

export default function FindProjects() {
  const { freelancer } = useFreelancerAuth()
  const [params, setParams] = useSearchParams()
  const [projects, setProjects] = useState([])
  const [matches, setMatches] = useState([])
  const [applications, setApplications] = useState([])
  const [tab, setTab] = useState(params.get('tab') === 'ai' ? 'ai' : 'all')
  const [search, setSearch] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [filters, setFilters] = useState({ category: '', skills: '', min: '', max: '', experience: '', deadline: '', posted: '' })
  const [selected, setSelected] = useState(null)
  const [applying, setApplying] = useState(null)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [aiFallback, setAiFallback] = useState(false)

  useEffect(() => {
    let active = true
    const requestParams = {
      ...(search.trim() ? { q: search.trim() } : {}),
      ...(filters.posted ? { postedDays: filters.posted } : {}),
    }
    setLoading(true)
    Promise.all([
      freelancerProjectApi.get('/', { params: requestParams }),
      freelancerWorkspaceApi.get('/applications'),
    ]).then(([projectResult, appResult]) => {
      if (!active) return
      setError('')
      setProjects(projectResult.data.projects || [])
      setApplications(appResult.data.applications || [])
      setLoading(false)
    }).catch((requestError) => {
      if (!active) return
      setError(requestError.response?.data?.message || 'Projects could not be loaded.')
      setLoading(false)
    })

    freelancerProjectApi.get('/matches', { timeout: 8000 }).then(({ data }) => {
      if (!active) return
      setMatches(data.matches || [])
      setAiFallback(false)
    }).catch(() => {
      if (!active) return
      setMatches([])
      setAiFallback(true)
    })

    return () => { active = false }
  }, [filters.posted, search])

  useEffect(() => {
    setParams({ tab }, { replace: true })
  }, [tab, setParams])

  const visibleProjects = useMemo(() => projects.filter((project) => {
    const text = `${project.title} ${project.description} ${project.category} ${project.requiredSkills}`.toLowerCase()
    if (search && !text.includes(search.toLowerCase())) return false
    if (filters.category && !project.category?.toLowerCase().includes(filters.category.toLowerCase())) return false
    if (filters.skills && !project.requiredSkills?.toLowerCase().includes(filters.skills.toLowerCase())) return false
    if (filters.min && Number(project.budget) < Number(filters.min)) return false
    if (filters.max && Number(project.budget) > Number(filters.max)) return false
    if (filters.experience && project.experienceLevel !== filters.experience) return false
    if (filters.deadline && (!project.deadline || new Date(project.deadline) > new Date(filters.deadline))) return false
    return project.status === 'open'
  }), [projects, search, filters])

  const recommendations = useMemo(() => {
    const ownSkills = getSkills(freelancer?.skills).map((skill) => skill.toLowerCase())
    const source = aiFallback ? visibleProjects : matches
    return source.map((project) => {
      const matchedSkills = getSkills(project.requiredSkills).filter((skill) => ownSkills.includes(skill.toLowerCase()))
      return { project, matchedSkills, matchScore: project.matchScore }
    }).filter((item) => !aiFallback || item.matchedSkills.length > 0)
      .sort((a, b) => b.matchedSkills.length - a.matchedSkills.length)
  }, [aiFallback, freelancer?.skills, matches, visibleProjects])

  async function submitApplication(form) {
    setBusy(true); setError(''); setNotice('')
    try {
      const { data } = await freelancerProjectApi.post(`/${applying._id}/apply`, {
        proposalAmount: Number(form.proposalAmount),
        proposalTimeline: form.proposalTimeline,
        coverLetter: form.coverLetter,
      })
      if (!data?.success) throw new Error(data?.message || 'Your proposal could not be submitted.')
      setApplications((current) => [...current, {
        _id: data.conversationId, project: applying, status: 'pending', proposalAmount: Number(form.proposalAmount),
      }])
      setNotice('Your proposal was sent to the client.')
      setApplying(null)
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Your proposal could not be submitted.')
    } finally { setBusy(false) }
  }

  const applicationByProject = new Map(applications.map((application) => [
    String(application.project?._id || application.project), application,
  ]))
  const incomplete = !freelancer?.professionalTitle || !freelancer?.professionalSummary

  return <section className="fh-page fh-section fh-project-discovery">
    <p className="fh-muted">Discover current client opportunities that fit your work.</p>
    <div className="fh-toolbar">
      <label className="fh-search fh-project-search"><Search size={16} aria-hidden="true" /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search projects by title or skill..." aria-label="Search projects" /></label>
      <button type="button" className="fh-button fh-button--secondary" onClick={() => setFiltersOpen((value) => !value)}><Filter size={16} /> Filters</button>
    </div>
    {filtersOpen && <div className="fh-filter-panel fh-card fh-page">
      <label>Project category<input value={filters.category} onChange={(event) => setFilters({ ...filters, category: event.target.value })} /></label>
      <label>Required skills<input value={filters.skills} onChange={(event) => setFilters({ ...filters, skills: event.target.value })} /></label>
      <label>Minimum budget<input type="number" min="0" value={filters.min} onChange={(event) => setFilters({ ...filters, min: event.target.value })} /></label>
      <label>Maximum budget<input type="number" min="0" value={filters.max} onChange={(event) => setFilters({ ...filters, max: event.target.value })} /></label>
      <label>Experience level<select value={filters.experience} onChange={(event) => setFilters({ ...filters, experience: event.target.value })}><option value="">Any level</option><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="expert">Expert</option></select></label>
      <label>Deadline on or before<input type="date" value={filters.deadline} onChange={(event) => setFilters({ ...filters, deadline: event.target.value })} /></label>
      <label>Posted in last<select value={filters.posted} onChange={(event) => setFilters({ ...filters, posted: event.target.value })}><option value="">Any time</option><option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option></select></label>
      <button type="button" className="fh-button--link" onClick={() => setFilters({ category: '', skills: '', min: '', max: '', experience: '', deadline: '', posted: '' })}>Clear filters</button>
    </div>}
    {error && <p className="fh-error" role="alert">{error}</p>}{notice && <p className="fh-success" role="status">{notice}</p>}
    <TabNavigation
      ariaLabel="Project discovery"
      activeId={tab}
      onChange={setTab}
      items={[
        { id: 'all', label: 'All Projects' },
        { id: 'ai', label: 'AI Recommendations' },
      ]}
    />
    {tab === 'ai' && aiFallback && <p className="fh-fallback-note">AI recommendations are unavailable. Showing a skill-based alternative from current open projects.</p>}
    {tab === 'ai' && incomplete && <div className="fh-profile-reminder"><span>Complete your profile for more relevant recommendations.</span><Link className="fh-button fh-button--secondary" to="/freelancer/profile">Complete Profile</Link></div>}
    {loading ? <p role="status">Loading projects…</p> : tab === 'all' ? <div className="fh-project-grid">
      {visibleProjects.slice(0, 50).map((project) => <div key={project._id}>
        <ProjectCard project={project} onDetails={setSelected} />
        {applicationByProject.has(String(project._id)) && <span className="fh-applied-label">{applicationByProject.get(String(project._id)).initiatedBy === 'client' ? 'Invitation received' : 'Already applied'}</span>}
      </div>)}
      {!visibleProjects.length && <p className="fh-empty">No open projects match your search.</p>}
    </div> : <div className="fh-project-grid">
      {recommendations.slice(0, 30).map(({ project, matchedSkills, matchScore }) => <ProjectCard key={project._id} project={project} recommended onDetails={setSelected} matchedSkills={matchedSkills} matchScore={matchScore} />)}
      {!recommendations.length && <p className="fh-empty">No current project recommendations.</p>}
    </div>}
    {selected && <div className="fh-modal-backdrop" role="presentation"><section className="fh-modal fh-page" role="dialog" aria-modal="true" aria-labelledby="fh-project-details-title">
      <button type="button" className="fh-modal-close" onClick={() => setSelected(null)} aria-label="Close details">×</button>
      <h2 id="fh-project-details-title">{selected.title}</h2><p>{selected.client?.name || 'Verified client'} · {selected.category}</p><p>{selected.description}</p>
      <p><strong>Required skills:</strong> {selected.requiredSkills || 'Not specified'}</p><p><strong>Budget:</strong> ₹{Number(selected.budget || 0).toLocaleString('en-IN')}</p>
      <p><strong>Deadline:</strong> {selected.deadline ? new Date(selected.deadline).toLocaleDateString() : 'Not specified'} · <strong>Experience:</strong> {selected.experienceLevel || 'Not specified'}</p>
      <p><strong>Open positions:</strong> {selected.freelancerCount || 1}</p>
      {(selected.attachments || []).map((attachment) => <p key={attachment}><a href={attachment} target="_blank" rel="noreferrer">Project attachment</a></p>)}
      {applicationByProject.has(String(selected._id)) ? <p className="fh-success">{applicationByProject.get(String(selected._id)).initiatedBy === 'client' ? 'Invitation received. Respond from My Applications.' : 'Already Applied'}</p> : <button type="button" className="fh-button" onClick={() => { setApplying(selected); setSelected(null) }}>Apply Now</button>}
    </section></div>}
    {applying && <ApplicationModal project={applying} onClose={() => setApplying(null)} onSubmit={(form) => void submitApplication(form)} busy={busy} />}
  </section>
}
