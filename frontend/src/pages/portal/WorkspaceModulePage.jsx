import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ChatWorkspace from '../../components/portal/ChatWorkspace.jsx'
import clientPortalApi from '../../services/clientPortalApi.js'
import freelancerWorkspaceApi from '../../services/freelancerWorkspaceApi.js'
import freelancerProjectApi from '../../services/freelancerProjectApi.js'
import freelancerAuthApi from '../../services/freelancerAuthApi.js'
import { createContractApi } from '../../services/contractApi.js'
import useClientAuth from '../../context/useClientAuth.js'
import useFreelancerAuth from '../../context/useFreelancerAuth.js'
import './PortalDashboard.css'
import './PortalModulePage.css'

const clientTitles = {
  projects: 'My Projects',
  freelancers: 'Find Freelancers',
  applications: 'Freelancer Applications',
  tasks: 'Contracts & Tasks',
  messages: 'Messages',
  notifications: 'Notifications',
  profile: 'My Profile',
  complaints: 'Complaints & Reports',
}
const freelancerTitles = {
  projects: 'Browse Projects',
  applications: 'My Applications',
  tasks: 'Contracts & Tasks',
  messages: 'Messages',
  notifications: 'Notifications',
  profile: 'Professional Profile',
  complaints: 'Complaints & Reports',
}

function errorText(error, fallback) {
  return error.response?.data?.message || error.message || fallback
}

function initialProject() {
  return {
    title: '', category: '', description: '', budget: '', timeline: '',
    requiredSkills: '', deadline: '', experienceLevel: 'beginner', freelancerCount: 1,
  }
}

function formatCertifications(items = []) {
  return items.map((item) => [item.name, item.issuer || '', item.year || '', item.url || ''].join(' | ')).join('\n')
}

function formatWorkSamples(items = []) {
  return items.map((item) => [item.title, item.url, item.description || ''].join(' | ')).join('\n')
}

function parseProfileList(value, kind) {
  const lines = String(value || '').split('\n').map((line) => line.trim()).filter(Boolean)
  return lines.map((line) => {
    const [first = '', second = '', third = '', fourth = ''] = line.split('|').map((part) => part.trim())
    if (kind === 'certifications') {
      return { name: first, issuer: second, year: third || null, url: fourth }
    }
    return { title: first, url: second, description: third }
  })
}

export default function WorkspaceModulePage({ role, section }) {
  const isClient = role === 'client'
  const title = (isClient ? clientTitles : freelancerTitles)[section] || 'Workspace'
  const { client, updateClient } = useClientAuth()
  const { freelancer, updateFreelancer } = useFreelancerAuth()
  const account = isClient ? client : freelancer
  const navigate = useNavigate()
  const [records, setRecords] = useState([])
  const [taskRecords, setTaskRecords] = useState([])
  const [projects, setProjects] = useState([])
  const [profile, setProfile] = useState(null)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reloadId, setReloadId] = useState(0)
  const [projectForm, setProjectForm] = useState(initialProject)
  const [complaintForm, setComplaintForm] = useState({ subject: '', category: 'other', description: '' })
  const [applicationForm, setApplicationForm] = useState({ proposalAmount: '', proposalTimeline: '', coverLetter: '' })
  const [profileForm, setProfileForm] = useState(null)
  const [selectedProject, setSelectedProject] = useState('')
  const [matchResults, setMatchResults] = useState([])
  const [ratingForm, setRatingForm] = useState({ rating: 5, comment: '' })
  const [qrFile, setQrFile] = useState(null)
  const [paymentQrs, setPaymentQrs] = useState({})

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      if (section === 'projects') {
        if (isClient) {
          const result = await clientPortalApi.get('/projects')
          setRecords(result.data.projects || [])
          setProjects(result.data.projects || [])
        } else {
          const { data } = await freelancerProjectApi.get('/', { params: search ? { q: search } : {} })
          setRecords(data.projects || [])
        }
      } else if (section === 'freelancers' && isClient) {
        const [result, projectsResult] = await Promise.all([
          clientPortalApi.get('/freelancers', { params: search ? { q: search } : {} }),
          clientPortalApi.get('/projects'),
        ])
        setRecords(result.data.freelancers || [])
        setProjects(projectsResult.data.projects || [])
        if (!selectedProject && projectsResult.data.projects?.length) {
          setSelectedProject(String(projectsResult.data.projects[0]._id))
        }
      } else if (section === 'applications') {
        const { data } = isClient
          ? await clientPortalApi.get('/workspace/applications')
          : await freelancerWorkspaceApi.get('/applications')
        setRecords(data.applications || [])
      } else if (section === 'tasks') {
        if (isClient) {
          const [contractResult, taskResult] = await Promise.all([
            clientPortalApi.get('/workspace/contracts'),
            clientPortalApi.get('/workspace/tasks'),
          ])
          setRecords(contractResult.data.contracts || [])
          setTaskRecords(taskResult.data.tasks || [])
        } else {
          const [contractResult, taskResult] = await Promise.all([
            freelancerWorkspaceApi.get('/contracts'),
            freelancerWorkspaceApi.get('/tasks'),
          ])
          setRecords(contractResult.data.contracts || [])
          setTaskRecords(taskResult.data.tasks || [])
        }
      } else if (section === 'notifications') {
        const api = isClient ? clientPortalApi : freelancerWorkspaceApi
        const prefix = isClient ? '/workspace' : ''
        const [stored, activity] = await Promise.all([
          api.get(`${prefix}/alerts`),
          api.get(`${prefix}/notifications`),
        ])
        const persistent = (stored.data.notifications || []).map((item) => ({ ...item, persistent: true }))
        const persistedKeys = new Set(persistent.map((item) => `${item.title}|${item.detail}`))
        const derived = (activity.data.notifications || [])
          .filter((item) => !persistedKeys.has(`${item.title}|${item.detail}`))
          .map((item) => ({ ...item, persistent: false }))
        setRecords([...persistent, ...derived].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)))
      } else if (section === 'complaints') {
        const { data } = isClient
          ? await clientPortalApi.get('/workspace/complaints')
          : await freelancerWorkspaceApi.get('/complaints')
        setRecords(data.complaints || [])
      } else if (section === 'profile' && !isClient) {
        const { data } = await freelancerAuthApi.get('/profile')
        if (data?.success !== true || !data.profile) throw new Error('Professional profile could not be loaded.')
        setProfile(data.profile)
        setProfileForm({
          ...data.profile,
          certificationsText: formatCertifications(data.profile.certifications),
          workSamplesText: formatWorkSamples(data.profile.workSamples),
        })
      } else if (section === 'profile' && isClient) {
        setProfileForm({
          name: client?.name || '',
          phone: client?.phone || '',
          githubUrl: client?.githubUrl || '',
          linkedinUrl: client?.linkedinUrl || '',
        })
      }
    } catch (requestError) {
      setError(errorText(requestError, `${title} could not be loaded.`))
      setRecords([])
    } finally {
      setLoading(false)
    }
  }, [client, isClient, search, section, selectedProject, title])

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => { void load() })
    return () => window.cancelAnimationFrame(frame)
  }, [load, reloadId])

  const runAction = useCallback(async (action, successMessage) => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await action()
      setNotice(successMessage)
      setReloadId((value) => value + 1)
    } catch (requestError) {
      setError(errorText(requestError, 'The requested change could not be saved.'))
    } finally {
      setBusy(false)
    }
  }, [])

  async function createProject(event) {
    event.preventDefault()
    await runAction(async () => {
      const { data } = await clientPortalApi.post('/projects', {
        ...projectForm,
        budget: Number(projectForm.budget),
        freelancerCount: Number(projectForm.freelancerCount),
        attachments: [],
      })
      if (data?.success !== true) throw new Error(data?.message || 'Project could not be posted.')
      setProjectForm(initialProject())
    }, 'Project posted successfully.')
  }

  async function updateProjectStatus(projectId, status) {
    await runAction(async () => {
      const { data } = await clientPortalApi.patch(`/projects/${projectId}/status`, { status })
      if (data?.success !== true) throw new Error(data?.message || 'Project status could not be updated.')
    }, `Project ${status}.`)
  }

  async function startConversation(freelancerId) {
    await runAction(async () => {
      const { data } = await clientPortalApi.post('/conversations', {
        projectId: selectedProject,
        freelancerId,
      })
      if (data?.success !== true) throw new Error(data?.message || 'Conversation could not be started.')
      navigate(`/client/messages?conversation=${data.conversationId}`)
    }, 'Conversation started.')
  }

  async function applyToProject(event, project) {
    event.preventDefault()
    await runAction(async () => {
      const { data } = await freelancerProjectApi.post(`/${project._id}/apply`, {
        proposalAmount: Number(applicationForm.proposalAmount),
        proposalTimeline: applicationForm.proposalTimeline,
        coverLetter: applicationForm.coverLetter,
      })
      if (data?.success !== true) throw new Error(data?.message || 'Application could not be submitted.')
      setApplicationForm({ proposalAmount: '', proposalTimeline: '', coverLetter: '' })
    }, 'Your proposal was sent to the client.')
  }

  async function createContract(event, application) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const amount = Number(formData.get('contractAmount'))
    await runAction(async () => {
      const { data } = await createContractApi('client').post(
        `/conversations/${application.conversationId}`,
        { contractAmount: amount },
      )
      if (data?.success !== true) throw new Error(data?.message || 'Milestone plan could not be sent.')
    }, 'Three-milestone plan sent to the freelancer for approval.')
  }

  async function rejectApplication(application) {
    await runAction(async () => {
      const { data } = await clientPortalApi.patch(`/workspace/applications/${application.conversationId}`, { status: 'rejected' })
      if (data?.success !== true) throw new Error(data?.message || 'Application could not be updated.')
    }, 'Application declined.')
  }

  async function markNotificationRead(notificationId) {
    await runAction(async () => {
      const api = isClient ? clientPortalApi : freelancerWorkspaceApi
      const prefix = isClient ? '/workspace/alerts' : '/alerts'
      const { data } = await api.patch(`${prefix}/${notificationId}/read`)
      if (data?.success !== true) throw new Error(data?.message || 'Notification could not be updated.')
    }, 'Notification marked as read.')
  }

  async function submitComplaint(event) {
    event.preventDefault()
    await runAction(async () => {
      const api = isClient ? clientPortalApi : freelancerWorkspaceApi
      const path = isClient ? '/workspace/complaints' : '/complaints'
      const { data } = await api.post(path, complaintForm)
      if (data?.success !== true) throw new Error(data?.message || 'Report could not be submitted.')
      setComplaintForm({ subject: '', category: 'other', description: '' })
    }, 'Your report was submitted to the administration team.')
  }

  async function saveProfile(event) {
    event.preventDefault()
    await runAction(async () => {
      if (isClient) {
        const { data } = await clientPortalApi.patch('/profile', profileForm)
        if (data?.success !== true || !data.client) throw new Error(data?.message || 'Profile could not be updated.')
        updateClient(data.client)
      } else {
        const certifications = parseProfileList(profileForm.certificationsText, 'certifications')
        const workSamples = parseProfileList(profileForm.workSamplesText, 'workSamples')
        if (certifications.some((item) => !item.name) || workSamples.some((item) => !item.title || !item.url)) {
          throw new Error('Use “Name | Issuer | Year | URL” for certifications and “Title | URL | Description” for work samples.')
        }
        const payload = {
          ...profileForm,
          experienceYears: Number(profileForm.experienceYears),
          hourlyRate: profileForm.hourlyRate === '' ? null : Number(profileForm.hourlyRate),
          certifications,
          workSamples,
        }
        const { data } = await freelancerAuthApi.patch('/profile', payload)
        if (data?.success !== true || !data.profile) throw new Error(data?.message || 'Profile could not be updated.')
        updateFreelancer(data.profile)
        setProfileForm({
          ...data.profile,
          certificationsText: formatCertifications(data.profile.certifications),
          workSamplesText: formatWorkSamples(data.profile.workSamples),
        })
      }
    }, 'Profile updated successfully.')
  }

  async function loadMatches() {
    if (!selectedProject) {
      setError('Choose an open project to calculate real freelancer matches.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const { data } = await clientPortalApi.get(`/matches/${selectedProject}`)
      if (data?.success !== true || !Array.isArray(data.matches)) throw new Error(data?.message || 'Matches could not be calculated.')
      setMatchResults(data.matches)
      setNotice('Real profile matching results loaded.')
    } catch (requestError) {
      setError(errorText(requestError, 'Matching service is unavailable.'))
    } finally {
      setBusy(false)
    }
  }

  async function contractAction(path, message) {
    await runAction(async () => {
      const api = createContractApi(role)
      const { data } = await api.post(path)
      if (data?.success !== true) throw new Error(data?.message || 'Contract action failed.')
    }, message)
  }

  async function loadClientPaymentQr(contractId) {
    setBusy(true)
    setError('')
    try {
      const { data } = await createContractApi('client').get(`/${contractId}/payment-qr`, {
        responseType: 'blob',
      })
      setPaymentQrs((current) => ({
        ...current,
        [contractId]: URL.createObjectURL(data),
      }))
    } catch (requestError) {
      setError(errorText(requestError, 'Payment QR could not be loaded.'))
    } finally {
      setBusy(false)
    }
  }

  async function savePaymentQr() {
      if (!qrFile) {
        setError('Choose a PNG or JPEG payment QR image first.')
        return
      }
      if (!['image/png', 'image/jpeg'].includes(qrFile.type) || qrFile.size > 5 * 1024 * 1024) {
        setError('Payment QR must be a PNG/JPEG image no larger than 5 MB.')
        return
      }
      await runAction(async () => {
        const { data } = await freelancerAuthApi.put('/profile/payment-qr', qrFile, {
          headers: { 'Content-Type': qrFile.type },
        })
        if (data?.success !== true) throw new Error(data?.message || 'Payment QR could not be uploaded.')
        setProfile((current) => ({ ...current, hasPaymentQr: true }))
        setQrFile(null)
      }, 'Payment QR uploaded successfully.')
  }

  async function removePaymentQr() {
      await runAction(async () => {
        const { data } = await freelancerAuthApi.delete('/profile/payment-qr')
        if (data?.success !== true) throw new Error(data?.message || 'Payment QR could not be removed.')
        setProfile((current) => ({ ...current, hasPaymentQr: false }))
      }, 'Payment QR removed.')
  }

  async function submitMilestone(event, contract, milestone) {
    event.preventDefault()
    const note = new FormData(event.currentTarget).get('note')
    await runAction(async () => {
      const { data } = await createContractApi('freelancer').post(
        `/${contract._id}/milestones/${milestone._id}/submit`,
        { note: typeof note === 'string' ? note : '' },
      )
      if (data?.success !== true) throw new Error(data?.message || 'Milestone could not be submitted.')
    }, 'Milestone submitted for client review.')
  }

  async function updateAssignedTask(task, action, submissionNote = '') {
    await runAction(async () => {
      const { data } = await freelancerWorkspaceApi.patch(`/tasks/${task._id}`, {
        action,
        submissionNote,
      })
      if (data?.success !== true) throw new Error(data?.message || 'Task could not be updated.')
    }, action === 'start' ? 'Task started.' : 'Task submitted for client review.')
  }

  async function confirmMilestonePayment(contract, milestone) {
    await runAction(async () => {
      const { data } = await createContractApi('freelancer').post(
        `/${contract._id}/milestones/${milestone._id}/payment-confirmed`,
      )
      if (data?.success !== true) throw new Error(data?.message || 'Payment receipt could not be confirmed.')
    }, 'Milestone payment receipt confirmed.')
  }

  async function disputeMilestonePayment(contract, milestone) {
    const reason = window.prompt('Briefly explain the payment dispute (at least 10 characters).')
    if (!reason) return
    await runAction(async () => {
      const { data } = await createContractApi('freelancer').post(
        `/${contract._id}/milestones/${milestone._id}/dispute`,
        { reason },
      )
      if (data?.success !== true) throw new Error(data?.message || 'Payment dispute could not be submitted.')
    }, 'Payment dispute submitted.')
  }

  const formFields = useMemo(() => profileForm || {}, [profileForm])

  return (
    <section>
      <header className="portal-page-heading">
        <p className="portal-eyebrow">{role.toUpperCase()} WORKSPACE</p>
        <h1>{title}</h1>
      </header>
      <div className="portal-module__toolbar">
        {(section === 'freelancers' || (!isClient && section === 'projects')) && (
          <>
            <input aria-label="Search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name, skill, or project" />
            <button type="button" className="portal-action" onClick={() => setReloadId((value) => value + 1)}>Search</button>
          </>
        )}
        {section === 'freelancers' && isClient && (
          <>
            <select aria-label="Choose a project" value={selectedProject} onChange={(event) => setSelectedProject(event.target.value)}>
              <option value="">Choose an open project</option>
              {projects.filter((project) => project.status === 'open').map((project) => <option key={project._id} value={project._id}>{project.title}</option>)}
            </select>
            <button type="button" className="portal-action portal-action--secondary" onClick={() => void loadMatches()} disabled={busy}>Find real matches</button>
          </>
        )}
      </div>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {notice && <p className="portal-success" role="status">{notice}</p>}
      {loading ? <p className="portal-loading" role="status">Loading {title.toLowerCase()}...</p> : (
        <>
          {section === 'projects' && isClient && (
            <>
              <article className="portal-panel">
                <h2>Post a project</h2>
                <form className="portal-form" onSubmit={createProject}>
                  <label>Project title<input required minLength={5} maxLength={120} value={projectForm.title} onChange={(event) => setProjectForm({ ...projectForm, title: event.target.value })} /></label>
                  <label>Category<input required maxLength={60} value={projectForm.category} onChange={(event) => setProjectForm({ ...projectForm, category: event.target.value })} /></label>
                  <label>Budget (₹)<input type="number" min="1" max="10000000" required value={projectForm.budget} onChange={(event) => setProjectForm({ ...projectForm, budget: event.target.value })} /></label>
                  <label>Timeline<input required maxLength={100} value={projectForm.timeline} onChange={(event) => setProjectForm({ ...projectForm, timeline: event.target.value })} placeholder="e.g. 3 weeks" /></label>
                  <label>Required skills<input required maxLength={500} value={projectForm.requiredSkills} onChange={(event) => setProjectForm({ ...projectForm, requiredSkills: event.target.value })} /></label>
                  <label>Deadline<input type="date" required min={new Date().toISOString().slice(0, 10)} value={projectForm.deadline} onChange={(event) => setProjectForm({ ...projectForm, deadline: event.target.value })} /></label>
                  <label>Experience level<select value={projectForm.experienceLevel} onChange={(event) => setProjectForm({ ...projectForm, experienceLevel: event.target.value })}><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="expert">Expert</option></select></label>
                  <label>Number of freelancers<input type="number" min="1" max="20" value={projectForm.freelancerCount} onChange={(event) => setProjectForm({ ...projectForm, freelancerCount: event.target.value })} /></label>
                  <label className="portal-form__wide">Project description<textarea required minLength={30} maxLength={5000} value={projectForm.description} onChange={(event) => setProjectForm({ ...projectForm, description: event.target.value })} /></label>
                  <button type="submit" className="portal-action" disabled={busy}>{busy ? 'Posting...' : 'Post project'}</button>
                </form>
              </article>
              <h2>Your posted projects</h2>
              <div className="portal-card-grid">{records.map((project) => (
                <article className="portal-record-card" key={project._id}>
                  <h3>{project.title}</h3><span className="portal-status">{project.status}</span>
                  <p>{project.category} · ₹{project.budget} · {project.timeline}</p><p>{project.description}</p>
                  <div className="portal-inline-actions">
                    {project.status !== 'closed' && <button className="portal-action portal-action--secondary" type="button" onClick={() => void updateProjectStatus(project._id, project.status === 'open' ? 'paused' : 'open')} disabled={busy}>{project.status === 'open' ? 'Pause' : 'Reopen'}</button>}
                    {project.status !== 'closed' && <button className="portal-danger" type="button" onClick={() => void updateProjectStatus(project._id, 'closed')} disabled={busy}>Close project</button>}
                  </div>
                </article>
              ))}</div>
              {!records.length && <p className="portal-empty">You have not posted a project yet.</p>}
            </>
          )}

          {section === 'freelancers' && isClient && (
            <div className="portal-card-grid">
              {(matchResults.length ? matchResults : records).map((freelancerItem) => (
                <article className="portal-record-card" key={freelancerItem._id || freelancerItem.freelancer?._id}>
                  <h3>{freelancerItem.name || freelancerItem.freelancer?.name}</h3>
                  <p>{freelancerItem.professionalTitle || 'Freelancer'} · {freelancerItem.experienceYears ?? '—'} years</p>
                  <p>{Array.isArray(freelancerItem.skills) ? freelancerItem.skills.join(', ') : freelancerItem.skills || 'Skills not listed'}</p>
                  <p>{freelancerItem.professionalSummary || ''}</p>
                  <p>{freelancerItem.averageRating ? `${freelancerItem.averageRating}/5 from ${freelancerItem.reviewCount} reviews` : 'No reviews yet'} · Rate ₹{freelancerItem.hourlyRate ?? 'not listed'}/hour</p>
                  <p>{freelancerItem.linkedinUrl && <a href={freelancerItem.linkedinUrl} target="_blank" rel="noreferrer">LinkedIn</a>} {freelancerItem.githubUrl && <a href={freelancerItem.githubUrl} target="_blank" rel="noreferrer">GitHub</a>}</p>
                  <button type="button" className="portal-action" disabled={busy || !selectedProject} onClick={() => void startConversation(freelancerItem._id || freelancerItem.freelancer?._id)}>Start conversation</button>
                </article>
              ))}
              {!records.length && !matchResults.length && <p className="portal-empty">No approved freelancer profiles match this search.</p>}
            </div>
          )}

          {section === 'projects' && !isClient && (
            <div className="portal-card-grid">
              {records.map((project) => (
                <article className="portal-record-card" key={project._id}>
                  <h3>{project.title}</h3><span className="portal-status">{project.experienceLevel}</span>
                  <p>{project.category} · ₹{project.budget} · {project.timeline}</p>
                  <p>{project.description}</p><p>Skills: {project.requiredSkills}</p>
                  <form className="portal-form" onSubmit={(event) => void applyToProject(event, project)}>
                    <label>Proposal amount (₹)<input type="number" min="100" max="10000000" required value={applicationForm.proposalAmount} onChange={(event) => setApplicationForm({ ...applicationForm, proposalAmount: event.target.value })} /></label>
                    <label>Delivery timeline<input required maxLength={120} value={applicationForm.proposalTimeline} onChange={(event) => setApplicationForm({ ...applicationForm, proposalTimeline: event.target.value })} /></label>
                    <label className="portal-form__wide">Proposal<textarea required minLength={10} maxLength={2000} value={applicationForm.coverLetter} onChange={(event) => setApplicationForm({ ...applicationForm, coverLetter: event.target.value })} /></label>
                    <button className="portal-action" type="submit" disabled={busy}>{busy ? 'Sending...' : 'Submit proposal'}</button>
                  </form>
                </article>
              ))}
              {!records.length && <p className="portal-empty">No open projects found.</p>}
            </div>
          )}

          {section === 'applications' && (
            <div className="portal-card-grid">
              {records.map((application) => (
                <article className="portal-record-card" key={application._id}>
                  <h3>{application.project?.title || 'Project'}</h3>
                  <p>{isClient ? application.freelancer?.name : 'Client'} · <span className="portal-status">{application.status}</span></p>
                  {application.proposalAmount && <p>Proposal: ₹{application.proposalAmount} · {application.proposalTimeline}</p>}
                  {application.coverLetter && <p>{application.coverLetter}</p>}
                  {isClient && application.status !== 'rejected' && application.status !== 'contract sent' && (
                    <>
                      <form className="portal-form" onSubmit={(event) => void createContract(event, application)}>
                        <label>Total agreed contract (₹)<input name="contractAmount" type="number" min="334" max="10000000" step="1" required defaultValue={application.proposalAmount || ''} /></label>
                        <button className="portal-action" type="submit" disabled={busy}>Send three-milestone plan</button>
                      </form>
                      <button className="portal-danger" type="button" disabled={busy} onClick={() => void rejectApplication(application)}>Decline application</button>
                    </>
                  )}
                  {!isClient && <p>{application.project?.category || ''} · Budget ₹{application.project?.budget || '—'}</p>}
                </article>
              ))}
              {!records.length && <p className="portal-empty">No applications found.</p>}
            </div>
          )}

          {section === 'tasks' && (
            <div className="portal-card-grid">
              {!isClient && taskRecords.map((task) => (
                <article className="portal-record-card" key={task._id}>
                  <h3>{task.title}</h3>
                  <p>{task.project?.title || 'Project'} · {task.client?.name || 'Client'} · <span className="portal-status">{task.status.replaceAll('_', ' ')}</span></p>
                  <p>{task.description}</p>
                  <p>{task.priority} priority · Due {new Date(task.deadline).toLocaleDateString()}</p>
                  {task.reviewNote && <p>Client feedback: {task.reviewNote}</p>}
                  {task.submissionNote && <p>Submitted work: {task.submissionNote}</p>}
                  {['todo', 'changes_requested'].includes(task.status) && <button className="portal-action portal-action--secondary" type="button" disabled={busy} onClick={() => void updateAssignedTask(task, 'start')}>Start Task</button>}
                  {['in_progress', 'changes_requested'].includes(task.status) && (
                    <form className="portal-form" onSubmit={(event) => {
                      event.preventDefault()
                      const note = new FormData(event.currentTarget).get('submissionNote')
                      void updateAssignedTask(task, 'submit', typeof note === 'string' ? note : '')
                    }}>
                      <label className="portal-form__wide">Work summary<textarea name="submissionNote" minLength={5} maxLength={2000} required placeholder="Summarize what you completed" /></label>
                      <button className="portal-action" type="submit" disabled={busy}>Submit Task</button>
                    </form>
                  )}
                </article>
              ))}
              {records.map((contract) => (
                <article className="portal-record-card" key={contract._id}>
                  <h3>{contract.project?.title || 'Project contract'}</h3>
                  <p>{isClient ? contract.freelancer?.name : ''} <span className="portal-status">{contract.status}</span></p>
                  {contract.milestones?.map((milestone) => (
                    <div className="portal-panel" key={milestone._id}>
                      <strong>{milestone.title}</strong><p>₹{(milestone.amountPaise / 100).toLocaleString()} · {milestone.status}</p>
                      {milestone.submissionNote && <p>{milestone.submissionNote}</p>}
                      {!isClient && milestone.paymentStatus === 'pending_confirmation' && (
                        <div className="portal-action-row">
                          <button type="button" className="portal-action" disabled={busy} onClick={() => void confirmMilestonePayment(contract, milestone)}>Confirm Payment Received</button>
                          <button type="button" className="portal-danger" disabled={busy} onClick={() => void disputeMilestonePayment(contract, milestone)}>Dispute Payment</button>
                        </div>
                      )}
                      {!isClient && contract.status === 'awaiting_freelancer' && <button type="button" className="portal-action" disabled={busy} onClick={() => void contractAction(`/${contract._id}/accept`, 'Milestone plan accepted.')}>Accept plan</button>}
                      {!isClient && contract.status === 'active' && milestone.status === 'in_progress' && (
                        <form className="portal-form" onSubmit={(event) => void submitMilestone(event, contract, milestone)}>
                          <label className="portal-form__wide">Work update<textarea name="note" maxLength={2000} placeholder="Describe the submitted work" /></label>
                          <button type="submit" className="portal-action" disabled={busy}>Submit milestone</button>
                        </form>
                      )}
                      {isClient && contract.status === 'active' && milestone.status === 'submitted' && contract.milestones.indexOf(milestone) < contract.milestones.length - 1 && <button type="button" className="portal-action" disabled={busy} onClick={() => void contractAction(`/${contract._id}/milestones/${milestone._id}/approve`, 'Milestone approved.')}>Approve milestone</button>}
                    </div>
                  ))}
                  {isClient && contract.status === 'active' && contract.milestones?.[contract.milestones.length - 1]?.status === 'submitted' && <button className="portal-action" type="button" disabled={busy} onClick={() => void contractAction(`/${contract._id}/payment-sent`, 'Payment was marked as sent. The freelancer must confirm receipt.')}>Mark payment sent</button>}
                  {isClient && contract.status === 'active' && contract.milestones?.[contract.milestones.length - 1]?.status === 'submitted' && (
                    <>
                      <button type="button" className="portal-action portal-action--secondary" disabled={busy} onClick={() => void loadClientPaymentQr(contract._id)}>View freelancer payment QR</button>
                      {paymentQrs[contract._id] && <div><img src={paymentQrs[contract._id]} alt="Freelancer payment QR code" style={{ maxWidth: '220px', height: 'auto' }} /><p className="portal-notice">Payment is made outside FreelanceHub. Only mark it sent after completing the transfer; the freelancer must confirm receipt.</p></div>}
                    </>
                  )}
                  {!isClient && contract.status === 'payment_sent' && <button className="portal-action" type="button" disabled={busy} onClick={() => void contractAction(`/${contract._id}/payment-received`, 'Payment receipt confirmed.')}>Confirm payment received</button>}
                  {isClient && contract.status === 'completed' && (
                    <form className="portal-form" onSubmit={async (event) => {
                      event.preventDefault()
                      const payload = new FormData(event.currentTarget)
                      await runAction(async () => {
                        const { data } = await createContractApi('client').post(`/${contract._id}/reviews`, {
                          rating: Number(payload.get('rating')),
                          comment: payload.get('comment'),
                        })
                        if (data?.success !== true) throw new Error(data?.message || 'Review could not be saved.')
                      }, 'Review submitted.')
                    }}>
                      <label>Rating<select name="rating" value={ratingForm.rating} onChange={(event) => setRatingForm({ ...ratingForm, rating: Number(event.target.value) })}><option value="5">5 stars</option><option value="4">4 stars</option><option value="3">3 stars</option><option value="2">2 stars</option><option value="1">1 star</option></select></label>
                      <label>Review<input name="comment" minLength={5} maxLength={2000} required value={ratingForm.comment} onChange={(event) => setRatingForm({ ...ratingForm, comment: event.target.value })} /></label>
                      <button className="portal-action" type="submit" disabled={busy}>Submit review</button>
                    </form>
                  )}
                </article>
              ))}
              {!records.length && !taskRecords.length && <p className="portal-empty">No contracts or tasks found.</p>}
            </div>
          )}

          {section === 'messages' && <ChatWorkspace role={role} />}

          {section === 'notifications' && (
            <article className="portal-panel">
              {records.map((item) => (
                <div className={`portal-alert-item${item.readAt || !item.persistent ? '' : ' is-unread'}`} key={item._id || item.id}>
                  <h3>{item.title}</h3><p>{item.detail}</p><small>{new Date(item.createdAt).toLocaleString()}</small>
                  {item.persistent && !item.readAt && <button type="button" className="portal-action portal-action--secondary" disabled={busy} onClick={() => void markNotificationRead(item._id)}>Mark as read</button>}
                </div>
              ))}
              {!records.length && <p className="portal-empty">No notifications yet.</p>}
            </article>
          )}

          {section === 'complaints' && (
            <>
              <article className="portal-panel">
                <h2>Submit a complaint or report</h2>
                <form className="portal-form" onSubmit={submitComplaint}>
                  <label>Subject<input required minLength={3} maxLength={120} value={complaintForm.subject} onChange={(event) => setComplaintForm({ ...complaintForm, subject: event.target.value })} /></label>
                  <label>Category<select value={complaintForm.category} onChange={(event) => setComplaintForm({ ...complaintForm, category: event.target.value })}><option value="account">Account</option><option value="project">Project</option><option value="payment">Payment</option><option value="conduct">Conduct</option><option value="other">Other</option></select></label>
                  <label className="portal-form__wide">Details<textarea required minLength={10} maxLength={2000} value={complaintForm.description} onChange={(event) => setComplaintForm({ ...complaintForm, description: event.target.value })} /></label>
                  <button className="portal-action" type="submit" disabled={busy}>Submit report</button>
                </form>
              </article>
              <h2>Submitted reports</h2>
              <div className="portal-card-grid">{records.map((item) => (
                <article className="portal-record-card" key={item._id}>
                  <h3>{item.subject}</h3><span className="portal-status">{item.status}</span>
                  <p>{item.description}</p>{item.adminResponse && <p><strong>Admin response:</strong> {item.adminResponse}</p>}
                </article>
              ))}</div>
            </>
          )}

          {section === 'profile' && profileForm && (
            <article className="portal-panel">
              <h2>{isClient ? 'Client profile' : 'Professional profile'}</h2>
              <p>{account?.email || profile?.email} {isClient ? '· account email' : '· verified account email'}</p>
              <form className="portal-form" onSubmit={saveProfile}>
                <label>Full name<input required minLength={2} maxLength={100} value={formFields.name || ''} onChange={(event) => setProfileForm({ ...profileForm, name: event.target.value })} /></label>
                {isClient ? (
                  <>
                    <label>Phone<input required value={formFields.phone || ''} onChange={(event) => setProfileForm({ ...profileForm, phone: event.target.value })} /></label>
                    <label>GitHub profile<input value={formFields.githubUrl || ''} onChange={(event) => setProfileForm({ ...profileForm, githubUrl: event.target.value })} /></label>
                    <label>LinkedIn profile<input value={formFields.linkedinUrl || ''} onChange={(event) => setProfileForm({ ...profileForm, linkedinUrl: event.target.value })} /></label>
                  </>
                ) : (
                  <>
                    <label>Phone<input value={formFields.phone || ''} onChange={(event) => setProfileForm({ ...profileForm, phone: event.target.value })} /></label>
                    <label>Professional title<input maxLength={120} value={formFields.professionalTitle || ''} onChange={(event) => setProfileForm({ ...profileForm, professionalTitle: event.target.value })} /></label>
                    <label>Skills (comma separated)<input required minLength={2} maxLength={500} value={formFields.skills || ''} onChange={(event) => setProfileForm({ ...profileForm, skills: event.target.value })} /></label>
                    <label>Years of experience<input type="number" min="0" max="60" required value={formFields.experienceYears ?? 0} onChange={(event) => setProfileForm({ ...profileForm, experienceYears: event.target.value })} /></label>
                    <label>Hourly rate (₹)<input type="number" min="0" value={formFields.hourlyRate ?? ''} onChange={(event) => setProfileForm({ ...profileForm, hourlyRate: event.target.value })} /></label>
                    <label>Availability<select value={formFields.availability || 'available'} onChange={(event) => setProfileForm({ ...profileForm, availability: event.target.value })}><option value="available">Available</option><option value="limited">Limited</option><option value="unavailable">Unavailable</option></select></label>
                    <label>Portfolio URL<input value={formFields.portfolioUrl || ''} onChange={(event) => setProfileForm({ ...profileForm, portfolioUrl: event.target.value })} /></label>
                    <label>GitHub URL<input value={formFields.githubUrl || ''} onChange={(event) => setProfileForm({ ...profileForm, githubUrl: event.target.value })} /></label>
                    <label>LinkedIn URL<input value={formFields.linkedinUrl || ''} onChange={(event) => setProfileForm({ ...profileForm, linkedinUrl: event.target.value })} /></label>
                    <label className="portal-form__wide">Professional summary<textarea maxLength={2500} value={formFields.professionalSummary || ''} onChange={(event) => setProfileForm({ ...profileForm, professionalSummary: event.target.value })} /></label>
                    <label>Certifications (Name | Issuer | Year | URL)<textarea value={formFields.certificationsText || ''} onChange={(event) => setProfileForm({ ...profileForm, certificationsText: event.target.value })} placeholder="Certification name | Issuer | 2024 | https://example.com" /></label>
                    <label>Work samples (Title | URL | Description)<textarea value={formFields.workSamplesText || ''} onChange={(event) => setProfileForm({ ...profileForm, workSamplesText: event.target.value })} placeholder="Portfolio sample | https://example.com | Short description" /></label>
                    <label>Project notifications<select value={String(formFields.notificationPreferences?.projectUpdates !== false)} onChange={(event) => setProfileForm({ ...profileForm, notificationPreferences: { ...formFields.notificationPreferences, projectUpdates: event.target.value === 'true' } })}><option value="true">On</option><option value="false">Off</option></select></label>
                    <label>Message notifications<select value={String(formFields.notificationPreferences?.messages !== false)} onChange={(event) => setProfileForm({ ...profileForm, notificationPreferences: { ...formFields.notificationPreferences, messages: event.target.value === 'true' } })}><option value="true">On</option><option value="false">Off</option></select></label>
                    <label className="portal-form__wide">Payment QR code<input type="file" accept="image/png,image/jpeg" onChange={(event) => setQrFile(event.target.files?.[0] || null)} />{profile?.hasPaymentQr ? 'A QR code is saved for client payment.' : 'Upload a PNG/JPEG QR code up to 5 MB.'}</label>
                    <div className="portal-form__wide portal-inline-actions">
                      <button type="button" className="portal-action portal-action--secondary" onClick={() => void savePaymentQr()} disabled={busy || !qrFile}>Upload QR</button>
                      {profile?.hasPaymentQr && <button type="button" className="portal-danger" onClick={() => void removePaymentQr()} disabled={busy}>Remove saved QR</button>}
                    </div>
                  </>
                )}
                <button type="submit" className="portal-action" disabled={busy}>{busy ? 'Saving...' : 'Save profile'}</button>
              </form>
            </article>
          )}
        </>
      )}
    </section>
  )
}
