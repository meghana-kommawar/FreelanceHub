import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import { Filter, Search, Star } from 'lucide-react'
import clientPortalApi from '../../services/clientPortalApi.js'
import FreelancerAvatar from '../../components/client/FreelancerAvatar.jsx'

function skillsOf(person) {
  return Array.isArray(person.skills) ? person.skills : String(person.skills || '').split(',').map((skill) => skill.trim()).filter(Boolean)
}

function skillOverlap(project, person) {
  const required = String(project?.requiredSkills || '').split(',').map((skill) => skill.trim().toLowerCase()).filter(Boolean)
  const skills = skillsOf(person).map((skill) => skill.toLowerCase())
  return required.filter((skill) => skills.some((candidate) => candidate.includes(skill) || skill.includes(candidate)))
}

function FreelancerCard({ item, onView, onInvite, ai = false }) {
  const skills = skillsOf(item)
  return (
    <article className="client-freelancer-card">
      <div className="client-freelancer-card__person">
        <FreelancerAvatar freelancer={item} />
        <div><h2>{item.name}</h2><p>{item.professionalTitle || 'Freelancer'}</p></div>
      </div>
      <p className="client-freelancer-card__rating"><Star size={16} fill="currentColor" /> {item.averageRating ? `${item.averageRating}/5 (${item.reviewCount} reviews)` : 'No reviews yet'}</p>
      <div className="client-skill-tags">{skills.slice(0, 4).map((skill) => <span key={skill}>{skill}</span>)}{skills.length > 4 && <span>+{skills.length - 4} more</span>}</div>
      <p>{item.experienceYears ?? 0} years experience · ₹{item.hourlyRate ?? 'Rate not listed'}/hour · {item.availability || 'Availability not listed'}</p>
      {item.location && <p>{item.location}</p>}
      {ai && (
        <div className="client-match-detail">
          {item.matchScore !== undefined && <strong>AI match: {Math.round(item.matchScore)}%</strong>}
          {item.matchingSkills?.length > 0 && <span>Matching skills: {item.matchingSkills.join(', ')}</span>}
          {item.matchExplanation && <span>{item.matchExplanation}</span>}
          {item.skillMatchFallback && <span className="client-match-fallback">Skill-based match (AI service unavailable)</span>}
        </div>
      )}
      <div className="portal-action-row">
        <button type="button" className="portal-action--secondary" onClick={() => onView(item)}>View Profile</button>
        <button type="button" className="portal-action" onClick={() => onInvite(item)}>Invite to Project</button>
      </div>
    </article>
  )
}

export default function ClientFindFreelancersPage() {
  const [params, setParams] = useSearchParams()
  const requestedProject = params.get('project')
  const requestedFreelancer = params.get('freelancer')
  const navigate = useNavigate()
  const tab = params.get('tab') === 'ai' ? 'ai' : 'all'
  const [people, setPeople] = useState([])
  const [projects, setProjects] = useState([])
  const [matches, setMatches] = useState([])
  const [selectedProject, setSelectedProject] = useState('')
  const [search, setSearch] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [filters, setFilters] = useState({ skill: '', experienceRange: '', availability: '', minRate: '', maxRate: '', minimumRating: '' })
  const [selectedPerson, setSelectedPerson] = useState(null)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      try {
        const [projectResponse, peopleResponse] = await Promise.all([
          clientPortalApi.get('/projects'),
          clientPortalApi.get('/freelancers'),
        ])
        if (!active) return
        setProjects(projectResponse.data.projects || [])
        setPeople(peopleResponse.data.freelancers || [])
        setSelectedProject(requestedProject || String(projectResponse.data.projects?.find((project) => project.status === 'open')?._id || ''))
        if (requestedFreelancer) {
          setSelectedPerson(peopleResponse.data.freelancers?.find((person) => String(person._id) === requestedFreelancer) || null)
        }
      } catch (requestError) {
        if (active) setError(requestError.response?.data?.message || 'Freelancers could not be loaded.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [requestedProject, requestedFreelancer])

  const visiblePeople = useMemo(() => people.filter((person) => {
    const text = `${person.name} ${person.professionalTitle} ${person.skills}`.toLowerCase()
    const matchesText = text.includes(search.toLowerCase())
    const matchesSkill = !filters.skill || skillsOf(person).some((skill) => skill.toLowerCase().includes(filters.skill.toLowerCase()))
    const rate = Number(person.hourlyRate || 0)
    const matchesRate = (!filters.minRate || rate >= Number(filters.minRate)) && (!filters.maxRate || rate <= Number(filters.maxRate))
    const matchesAvailability = !filters.availability || person.availability === filters.availability
    const matchesRating = !filters.minimumRating || Number(person.averageRating || 0) >= Number(filters.minimumRating)
    const years = Number(person.experienceYears || 0)
    const matchesExperience = !filters.experienceRange ||
      (filters.experienceRange === '0-1' && years <= 1) ||
      (filters.experienceRange === '2-5' && years >= 2 && years <= 5) ||
      (filters.experienceRange === '6-plus' && years >= 6)
    return matchesText && matchesSkill && matchesRate && matchesAvailability && matchesRating && matchesExperience
  }), [filters, people, search])

  const aiPeople = matches.length ? matches : []

  async function getRecommendations() {
    if (!selectedProject) {
      setError('Post a project to receive recommendations.')
      return
    }
    setError('')
    setNotice('')
    setBusy(true)
    try {
      const { data } = await clientPortalApi.get(`/matches/${selectedProject}`)
      if (data?.success !== true || !Array.isArray(data.matches)) throw new Error(data?.message || 'AI recommendations are unavailable.')
      setMatches(data.matches.map((person) => ({
        ...person,
        matchingSkills: skillOverlap(projects.find((project) => String(project._id) === selectedProject), person),
      })))
      setNotice('Recommendations are based on the configured AI matching service.')
    } catch {
      const project = projects.find((item) => String(item._id) === selectedProject)
      const fallback = people
        .map((person) => ({ ...person, matchingSkills: skillOverlap(project, person), skillMatchFallback: true }))
        .filter((person) => person.matchingSkills.length > 0)
        .sort((left, right) => right.matchingSkills.length - left.matchingSkills.length)
      setMatches(fallback)
      setNotice(fallback.length
        ? 'AI matching is unavailable. Showing an explicitly labelled skill-based alternative.'
        : 'AI matching is unavailable and no eligible profiles share listed project skills.')
      setError('')
    } finally {
      setBusy(false)
    }
  }

  async function invite(person) {
    if (!selectedProject) {
      setError('Select an open project before inviting a freelancer.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const { data } = await clientPortalApi.post('/conversations', { projectId: selectedProject, freelancerId: person._id })
      if (data?.success !== true) throw new Error(data?.message || 'Invitation could not be sent.')
      navigate(`/client/messages?conversation=${data.conversationId}`)
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Invitation could not be sent.')
    } finally {
      setBusy(false)
    }
  }

  const chosenProject = projects.find((project) => String(project._id) === selectedProject)
  const peopleToShow = tab === 'all' ? visiblePeople : aiPeople

  return (
    <section>
      <header className="portal-page-heading"><p className="portal-eyebrow">DISCOVER TALENT</p><h1>Find Freelancers</h1><p>Search approved, verified profiles or get project-specific recommendations.</p></header>
      <div className="client-tabs" role="tablist" aria-label="Freelancer discovery">
        <button type="button" role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'is-selected' : ''} onClick={() => { const next = new URLSearchParams(params); next.set('tab', 'all'); setParams(next) }}>All Freelancers</button>
        <button type="button" role="tab" aria-selected={tab === 'ai'} className={tab === 'ai' ? 'is-selected' : ''} onClick={() => { const next = new URLSearchParams(params); next.set('tab', 'ai'); setParams(next) }}>AI Recommendations</button>
      </div>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {notice && <p className="portal-notice" role="status">{notice}</p>}
      {loading ? <p className="portal-loading" role="status">Loading verified freelancer profiles...</p> : (
        <>
          {tab === 'all' ? (
            <div className="portal-module__toolbar">
              <label className="portal-search-box">
                <Search size={18} aria-hidden="true" />
                <input aria-label="Search freelancers" placeholder="Search by name, skill or profession..." value={search} onChange={(event) => setSearch(event.target.value)} />
              </label>
              <button type="button" className="portal-action--secondary" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((value) => !value)}><Filter size={16} aria-hidden="true" /> Filters</button>
            </div>
          ) : (
            <div className="client-ai-project-select">
              <label className="client-field">Choose a project
                <select value={selectedProject} onChange={(event) => setSelectedProject(event.target.value)}><option value="">Select an open project</option>{projects.filter((project) => project.status === 'open').map((project) => <option key={project._id} value={project._id}>{project.title}</option>)}</select>
              </label>
              {chosenProject && <div className="client-project-summary"><strong>{chosenProject.title}</strong><span>Skills: {chosenProject.requiredSkills}</span><span>Budget up to ₹{chosenProject.budget} · {chosenProject.experienceLevel} · Deadline {new Date(chosenProject.deadline).toLocaleDateString()}</span></div>}
              <button type="button" className="portal-action" onClick={() => void getRecommendations()} disabled={busy || !selectedProject}>{busy ? 'Matching...' : 'Get Recommendations'}</button>
            </div>
          )}
          {filtersOpen && tab === 'all' && <div className="client-filter-panel">
            <label>Skill<input value={filters.skill} onChange={(event) => setFilters({ ...filters, skill: event.target.value })} placeholder="Filter by skill" /></label>
            <label>Experience<select value={filters.experienceRange} onChange={(event) => setFilters({ ...filters, experienceRange: event.target.value })}><option value="">Any</option><option value="0-1">0–1 years</option><option value="2-5">2–5 years</option><option value="6-plus">6+ years</option></select></label>
            <label>Availability<select value={filters.availability} onChange={(event) => setFilters({ ...filters, availability: event.target.value })}><option value="">Any</option><option value="available">Available</option><option value="limited">Limited</option><option value="unavailable">Unavailable</option></select></label>
            <label>Min hourly rate<input type="number" min="0" value={filters.minRate} onChange={(event) => setFilters({ ...filters, minRate: event.target.value })} /></label>
            <label>Max hourly rate<input type="number" min="0" value={filters.maxRate} onChange={(event) => setFilters({ ...filters, maxRate: event.target.value })} /></label>
            <label>Minimum rating<select value={filters.minimumRating} onChange={(event) => setFilters({ ...filters, minimumRating: event.target.value })}><option value="">Any</option><option value="3">3+ stars</option><option value="4">4+ stars</option><option value="4.5">4.5+ stars</option></select></label>
          </div>}
          {tab === 'ai' && !projects.some((project) => project.status === 'open') && <div className="client-empty-state"><p>Post a project to receive recommendations.</p><Link className="portal-action" to="/client/post-project">Post a Project</Link></div>}
          {peopleToShow.length ? (
            <div className="client-freelancer-grid">{peopleToShow.map((person) => <FreelancerCard key={person._id} item={person} ai={tab === 'ai'} onView={setSelectedPerson} onInvite={setSelectedPerson} />)}</div>
          ) : (
            <p className="portal-empty">{tab === 'ai' ? 'No matching recommendations are available for this project.' : 'No approved, eligible freelancer profiles match these filters.'}</p>
          )}
        </>
      )}
      {selectedPerson && <div className="client-modal-backdrop" role="presentation"><section className="client-confirm-modal client-profile-modal" role="dialog" aria-modal="true" aria-labelledby="freelancer-profile-title">
        <button className="client-modal-close" type="button" aria-label="Close profile" onClick={() => setSelectedPerson(null)}>×</button>
        <div className="client-profile-modal__identity"><FreelancerAvatar freelancer={selectedPerson} large /><div><h2 id="freelancer-profile-title">{selectedPerson.name}</h2><p>{selectedPerson.professionalTitle || 'Freelancer'} · {selectedPerson.experienceYears ?? 0} years</p></div></div>
        <p>{selectedPerson.professionalSummary || 'No professional summary provided.'}</p><p><strong>Skills:</strong> {skillsOf(selectedPerson).join(', ') || 'Not listed'}</p>
        <p><strong>Availability:</strong> {selectedPerson.availability || 'Not listed'} · <strong>Rate:</strong> ₹{selectedPerson.hourlyRate ?? 'Not listed'}/hour</p>
        <p><strong>Rating:</strong> {selectedPerson.averageRating ? `${selectedPerson.averageRating}/5 from ${selectedPerson.reviewCount} reviews` : 'No reviews yet'}</p>
        {selectedPerson.portfolioUrl && <a href={selectedPerson.portfolioUrl} target="_blank" rel="noreferrer">Portfolio</a>}
        {selectedPerson.workSamples?.length > 0 && <div className="client-profile-portfolio"><h3>Projects &amp; Work Samples</h3>{selectedPerson.workSamples.map((sample) => <p key={`${sample.title}-${sample.url}`}><a href={sample.url} target="_blank" rel="noreferrer">{sample.title}</a>{sample.description ? ` — ${sample.description}` : ''}</p>)}</div>}
        {selectedPerson.certifications?.length > 0 && <div className="client-profile-portfolio"><h3>Certifications</h3>{selectedPerson.certifications.map((certification) => <p key={`${certification.name}-${certification.year}`}><span>{certification.name}{certification.issuer ? ` · ${certification.issuer}` : ''}{certification.year ? ` · ${certification.year}` : ''}</span>{certification.url && <> · <a href={certification.url} target="_blank" rel="noreferrer">View</a></>}</p>)}</div>}
        <label className="client-field">Invite to project<select value={selectedProject} onChange={(event) => setSelectedProject(event.target.value)}><option value="">Select an open project</option>{projects.filter((project) => project.status === 'open').map((project) => <option key={project._id} value={project._id}>{project.title}</option>)}</select></label>
        <div className="portal-action-row"><button type="button" className="portal-action" disabled={busy || !selectedProject} onClick={() => void invite(selectedPerson)}>Invite to Project</button></div>
      </section></div>}
    </section>
  )
}
