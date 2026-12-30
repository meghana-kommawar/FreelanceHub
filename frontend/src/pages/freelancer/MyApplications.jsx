import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import TabNavigation from '../../components/freelancer/TabNavigation.jsx'
import freelancerWorkspaceApi from '../../services/freelancerWorkspaceApi.js'
import './FreelancerPages.css'

export default function MyApplications() {
  const [applications, setApplications] = useState([])
  const [filter, setFilter] = useState('all')
  const [tab, setTab] = useState('applications')
  const [selected, setSelected] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function load() {
    const { data } = await freelancerWorkspaceApi.get('/applications')
    setApplications(data.applications || [])
  }
  useEffect(() => {
    let active = true
    freelancerWorkspaceApi.get('/applications').then(({ data }) => { if (active) setApplications(data.applications || []) })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Applications could not be loaded.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const invitations = applications.filter((item) => item.initiatedBy === 'client')
  const ownApplications = applications.filter((item) => item.initiatedBy !== 'client')
  const visible = useMemo(() => (tab === 'invitations' ? invitations : ownApplications)
    .filter((item) => {
      const status = String(item.status).toLowerCase()
      if (filter === 'all') return true
      if (filter === 'accepted') return status === 'accepted' || status === 'hired' || status === 'contract sent' || status.includes('awaiting your acceptance')
      if (filter === 'pending') return status === 'pending' || status.includes('awaiting your acceptance') || status === 'interest sent'
      return status.includes(filter)
    }), [filter, invitations, ownApplications, tab])

  async function respond(item, status) {
    setBusy(true); setError(''); setNotice('')
    try {
      const { data } = await freelancerWorkspaceApi.post(`/invitations/${item.conversationId}/respond`, { status })
      if (!data?.success) throw new Error(data?.message || 'Invitation could not be updated.')
      await load()
      setNotice(status === 'accepted' ? 'Invitation accepted. The client can now prepare a contract.' : 'Invitation declined.')
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Invitation could not be updated.')
    } finally { setBusy(false) }
  }

  return <section className="fh-page fh-section">
    <TabNavigation
      ariaLabel="Applications and invitations"
      activeId={tab}
      onChange={(nextTab) => { setTab(nextTab); setFilter('all') }}
      items={[
        { id: 'applications', label: 'Applications', count: ownApplications.length },
        { id: 'invitations', label: 'Invitations', count: invitations.length },
      ]}
    />
    <div className="fh-toolbar fh-toolbar--compact"><label>Status<select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">All</option><option value="pending">Pending</option><option value="accepted">Accepted</option><option value="rejected">Rejected</option><option value="withdrawn">Withdrawn</option></select></label></div>
    {error && <p className="fh-error" role="alert">{error}</p>}{notice && <p className="fh-success" role="status">{notice}</p>}
    {loading ? <p role="status">Loading applications…</p> : visible.length ? <div className="fh-table-wrap"><table className="fh-table">
      <thead><tr><th>Project Title</th><th>Client</th><th>Proposed Amount</th><th>Applied Date</th><th>Status</th><th>Details</th></tr></thead>
      <tbody>{visible.map((item) => <tr key={item._id}>
        <td>{item.project?.title || 'Project'}</td><td>{item.client?.name || 'Client'}</td><td>{item.proposalAmount ? `₹${Number(item.proposalAmount).toLocaleString('en-IN')}` : '—'}</td>
        <td>{item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '—'}</td><td><span className={`fh-status fh-status--${String(item.status).toLowerCase().replaceAll(' ', '-')}`}>{item.status}</span></td>
        <td><button type="button" className="fh-button--link" onClick={() => setSelected(item)}>View Details</button></td>
      </tr>)}</tbody>
    </table></div> : <p className="fh-empty">{tab === 'invitations' ? 'No client invitations yet.' : 'No applications match this filter.'}</p>}
    {selected && <div className="fh-modal-backdrop" role="presentation"><section className="fh-modal fh-page" role="dialog" aria-modal="true" aria-labelledby="fh-application-title">
      <button type="button" className="fh-modal-close" onClick={() => setSelected(null)} aria-label="Close proposal">×</button>
      <h2 id="fh-application-title">{selected.project?.title || 'Project details'}</h2><p>Client: {selected.client?.name || 'Client'}</p><p>Budget: ₹{selected.project?.budget ?? '—'}</p>
      <p>{selected.project?.category || ''} · Deadline: {selected.project?.deadline ? new Date(selected.project.deadline).toLocaleDateString() : 'Not specified'} · Experience: {selected.project?.experienceLevel || 'Not specified'}</p>
      {selected.project?.description && <p>{selected.project.description}</p>}
      {selected.project?.requiredSkills && <p>Required skills: {selected.project.requiredSkills}</p>}
      {selected.project?.attachments?.map((attachment) => <a key={attachment} href={attachment} target="_blank" rel="noreferrer">Project attachment</a>)}
      {selected.proposalAmount && <p>Proposed amount: ₹{Number(selected.proposalAmount).toLocaleString('en-IN')} · {selected.proposalTimeline}</p>}
      {selected.coverLetter && <div className="fh-proposal-text"><h3>Your proposal</h3><p>{selected.coverLetter}</p></div>}
      {!selected.project?.description && <Link to="/freelancer/find-projects?tab=all" className="fh-button fh-button--secondary">Find Projects</Link>}
      {tab === 'invitations' && selected.status === 'pending' && <div className="fh-form-actions">
        <button type="button" className="fh-button fh-button--secondary" disabled={busy} onClick={() => void respond(selected, 'rejected')}>Decline Invitation</button>
        <button type="button" className="fh-button" disabled={busy} onClick={() => void respond(selected, 'accepted')}>Accept Invitation</button>
      </div>}
    </section></div>}
  </section>
}
