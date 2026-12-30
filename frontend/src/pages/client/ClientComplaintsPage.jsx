import { useEffect, useMemo, useState } from 'react'
import clientPortalApi from '../../services/clientPortalApi.js'

const categories = [
  ['payment_issue', 'Payment Issue'],
  ['project_delay', 'Project Delay'],
  ['freelancer_behaviour', 'Freelancer Behaviour'],
  ['work_quality', 'Work Quality'],
  ['technical_problem', 'Technical Problem'],
  ['other', 'Other'],
]

export default function ClientComplaintsPage() {
  const [complaints, setComplaints] = useState([])
  const [projects, setProjects] = useState([])
  const [contracts, setContracts] = useState([])
  const [formOpen, setFormOpen] = useState(false)
  const [selected, setSelected] = useState(null)
  const [form, setForm] = useState({ category: 'other', projectId: '', freelancerId: '', subject: '', description: '', attachmentsText: '' })
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function load() {
    setLoading(true)
    try {
      const [complaintResult, projectResult, contractResult] = await Promise.all([
        clientPortalApi.get('/workspace/complaints'),
        clientPortalApi.get('/projects'),
        clientPortalApi.get('/workspace/contracts'),
      ])
      setComplaints(complaintResult.data.complaints || [])
      setProjects(projectResult.data.projects || [])
      setContracts(contractResult.data.contracts || [])
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Complaint information could not be loaded.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => { void load() })
    return () => window.cancelAnimationFrame(frame)
  }, [])

  const availableFreelancers = useMemo(() => {
    const matches = contracts.filter((item) => !form.projectId || String(item.project?._id) === form.projectId)
    return [...new Map(matches.filter((item) => item.freelancer?._id).map((item) => [item.freelancer._id, item.freelancer])).values()]
  }, [contracts, form.projectId])

  async function submit(event) {
    event.preventDefault()
    const attachments = form.attachmentsText.split(/\r?\n/).map((value) => value.trim()).filter(Boolean)
    if (attachments.length > 5 || attachments.some((value) => {
      try { return new URL(value).protocol !== 'https:' } catch { return true }
    })) {
      setError('Use up to five valid HTTPS links for supporting documents.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const details = Object.fromEntries(
        Object.entries(form).filter(([key]) => key !== 'attachmentsText'),
      )
      const { data } = await clientPortalApi.post('/workspace/complaints', { ...details, attachments })
      if (data?.success !== true) throw new Error(data?.message || 'Complaint could not be submitted.')
      setForm({ category: 'other', projectId: '', freelancerId: '', subject: '', description: '', attachmentsText: '' })
      setFormOpen(false)
      setNotice('Your complaint was submitted to the administration team.')
      await load()
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Complaint could not be submitted.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {notice && <p className="portal-success" role="status">{notice}</p>}
      <div className="portal-action-row"><button type="button" className="portal-action" onClick={() => setFormOpen(true)}>＋ Raise Complaint</button></div>
      {formOpen && <div className="client-modal-backdrop" role="presentation"><form className="portal-panel client-complaint-form client-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="client-complaint-heading" onSubmit={submit}>
        <button type="button" className="client-modal-close" aria-label="Close complaint form" onClick={() => setFormOpen(false)}>×</button>
        <h2 id="client-complaint-heading">Raise a Complaint</h2>
        <div className="client-form-grid">
          <label className="client-field">Category<select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>{categories.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
          <label className="client-field">Related project<select value={form.projectId} onChange={(event) => setForm({ ...form, projectId: event.target.value, freelancerId: '' })}><option value="">Not project-specific</option>{projects.map((project) => <option key={project._id} value={project._id}>{project.title}</option>)}</select></label>
          <label className="client-field">Related freelancer<select value={form.freelancerId} onChange={(event) => setForm({ ...form, freelancerId: event.target.value })}><option value="">Not freelancer-specific</option>{availableFreelancers.map((freelancer) => <option key={freelancer._id} value={freelancer._id}>{freelancer.name}</option>)}</select></label>
          <label className="client-field">Subject<input value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} minLength={3} maxLength={120} required /></label>
          <label className="client-field client-form-grid__wide">Description<textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} minLength={10} maxLength={2000} rows={5} required /></label>
          <label className="client-field client-form-grid__wide">Supporting documents<textarea value={form.attachmentsText} onChange={(event) => setForm({ ...form, attachmentsText: event.target.value })} rows={2} placeholder="Up to five HTTPS links, one per line" /></label>
        </div>
        <div className="portal-action-row"><button type="button" className="portal-action--secondary" onClick={() => setFormOpen(false)}>Cancel</button><button type="submit" className="portal-action" disabled={busy}>{busy ? 'Submitting...' : 'Submit Complaint'}</button></div>
      </form></div>}
      {loading ? <p className="portal-loading" role="status">Loading complaints...</p> : (
        <div className="portal-table-scroll">
          <table className="portal-table client-history-table"><thead><tr><th>Complaint ID</th><th>Subject</th><th>Submitted</th><th>Status</th><th /></tr></thead><tbody>
            {complaints.map((item) => <tr key={item._id}><td>{String(item._id).slice(-8).toUpperCase()}</td><td>{item.subject}</td><td>{new Date(item.createdAt).toLocaleDateString()}</td><td><span className="portal-status">{item.status}</span></td><td><button className="portal-action--secondary" type="button" onClick={() => setSelected(item)}>View Details</button></td></tr>)}
          </tbody></table>
          {!complaints.length && <p className="portal-empty">No complaints have been submitted.</p>}
        </div>
      )}
      {selected && <div className="client-modal-backdrop" role="presentation"><section className="client-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="complaint-detail-heading">
        <button type="button" className="client-modal-close" aria-label="Close complaint" onClick={() => setSelected(null)}>×</button>
        <h2 id="complaint-detail-heading">{selected.subject}</h2><p><strong>Category:</strong> {selected.category} · <strong>Status:</strong> {selected.status}</p>
        {selected.project?.title && <p><strong>Project:</strong> {selected.project.title}</p>}
        {selected.freelancer?.name && <p><strong>Freelancer:</strong> {selected.freelancer.name}</p>}
        <p>{selected.description}</p>
        {selected.attachments?.length > 0 && <div><h3>Supporting documents</h3>{selected.attachments.map((url) => <p key={url}><a href={url} target="_blank" rel="noreferrer">{url}</a></p>)}</div>}
        <p><strong>Administrator response:</strong> {selected.adminResponse || 'No response has been added yet.'}</p>
      </section></div>}
    </section>
  )
}
