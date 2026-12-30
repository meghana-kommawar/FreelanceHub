import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { createContractApi } from '../../services/contractApi.js'
import freelancerWorkspaceApi from '../../services/freelancerWorkspaceApi.js'
import { useMemo } from 'react'
import TabNavigation from '../../components/freelancer/TabNavigation.jsx'
import './FreelancerPages.css'

const categories = [
  ['payment', 'Payment Not Received'], ['payment', 'Payment Dispute'], ['project', 'Project Issue'],
  ['conduct', 'Client Behaviour'], ['technical', 'Technical Issue'], ['other', 'Other'],
]

export default function ReviewsComplaints() {
  const [params, setParams] = useSearchParams()
  const [tab, setTab] = useState(params.get('tab') === 'complaints' ? 'complaints' : 'reviews')
  const [reviews, setReviews] = useState([])
  const [complaints, setComplaints] = useState([])
  const [contracts, setContracts] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ category: 'payment', subject: '', description: '', projectId: '', attachmentUrl: '' })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function load() {
    const [reviewResult, complaintResult, contractResult] = await Promise.all([
      createContractApi('freelancer').get('/reviews'),
      freelancerWorkspaceApi.get('/complaints'),
      freelancerWorkspaceApi.get('/contracts'),
    ])
    setReviews(reviewResult.data.reviews || [])
    setComplaints(complaintResult.data.complaints || [])
    setContracts(contractResult.data.contracts || [])
  }
  useEffect(() => {
    let active = true
    Promise.all([createContractApi('freelancer').get('/reviews'), freelancerWorkspaceApi.get('/complaints'), freelancerWorkspaceApi.get('/contracts')])
      .then(([reviewResult, complaintResult, contractResult]) => {
        if (!active) return
        setReviews(reviewResult.data.reviews || []); setComplaints(complaintResult.data.complaints || [])
        setContracts(contractResult.data.contracts || [])
      }).catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Reviews and reports could not be loaded.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const average = useMemo(() => reviews.length ? (reviews.reduce((sum, item) => sum + Number(item.rating || 0), 0) / reviews.length).toFixed(1) : '—', [reviews])
  useEffect(() => { setParams({ tab }, { replace: true }) }, [setParams, tab])
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      const { data } = await freelancerWorkspaceApi.post('/complaints', form)
      if (!data?.success) throw new Error(data?.message || 'Complaint could not be submitted.')
      await load(); setForm({ category: 'payment', subject: '', description: '', projectId: '', attachmentUrl: '' }); setShowForm(false); setNotice('Your complaint was submitted to the admin team.')
    } catch (requestError) { setError(requestError.response?.data?.message || requestError.message || 'Complaint could not be submitted.') }
    finally { setBusy(false) }
  }

  return <section className="fh-page fh-section">
    {tab === 'complaints' && <div className="fh-page-heading fh-page-heading--row"><button type="button" className="fh-button" onClick={() => setShowForm(true)}>Raise Complaint</button></div>}
    <TabNavigation
      ariaLabel="Reviews and reports"
      activeId={tab}
      onChange={setTab}
      items={[
        { id: 'reviews', label: 'Ratings & Reviews' },
        { id: 'complaints', label: 'Complaints & Reports' },
      ]}
    />
    {error && <p className="fh-error" role="alert">{error}</p>}{notice && <p className="fh-success" role="status">{notice}</p>}
    {loading ? <p role="status">Loading…</p> : tab === 'reviews' ? <>
      <div className="fh-review-summary"><strong>{average}</strong><span>★</span><small>{reviews.length} {reviews.length === 1 ? 'review' : 'reviews'}</small></div>
      <div className="fh-project-grid">{reviews.map((item) =>       <article className="fh-card" key={`${item.createdAt}-${item.projectTitle}`}>
        <div className="fh-review-rating" aria-label={`${item.rating} out of 5 stars`}>{'★'.repeat(Number(item.rating || 0))}{'☆'.repeat(5 - Number(item.rating || 0))}</div>
        <h2>{item.projectTitle || 'Completed project'}</h2><p>{item.comment || item.message || ''}</p>
        <p className="fh-muted">{item.clientName || 'Client'} · {new Date(item.createdAt).toLocaleDateString()}</p>
      </article>)}{!reviews.length && <p className="fh-empty">No reviews have been received yet.</p>}</div>
    </> : <div className="fh-project-grid">{complaints.map((item) => <article className="fh-card" key={item._id}>
      <div className="fh-project-card__top"><h2>{item.subject}</h2><span className="fh-status">{item.status}</span></div>
      <p>{item.description}</p><p className="fh-muted">Complaint ID: {item._id} · {new Date(item.createdAt).toLocaleDateString()}</p>
      {item.adminResponse && <div className="fh-admin-response"><h3>Admin response</h3><p>{item.adminResponse}</p></div>}
    </article>)}{!complaints.length && <p className="fh-empty">No complaints or reports have been submitted.</p>}</div>}
    {showForm && <div className="fh-modal-backdrop" role="presentation"><form className="fh-modal fh-page" role="dialog" aria-modal="true" aria-labelledby="fh-complaint-title" onSubmit={(event) => void submit(event)}>
      <button type="button" className="fh-modal-close" onClick={() => setShowForm(false)} aria-label="Close complaint">×</button>
      <h2 id="fh-complaint-title">Raise Complaint</h2>
      <label>Complaint category<select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>{categories.map(([value, label]) => <option value={value} key={label}>{label}</option>)}</select></label>
      <label>Related project and client<select value={form.projectId} onChange={(event) => setForm({ ...form, projectId: event.target.value })}><option value="">Not project-related</option>{contracts.map((item) => <option value={item.project?._id || item.project} key={item._id}>{item.project?.title || 'Project'} · {item.client?.name || 'Client'}</option>)}</select></label>
      <label>Subject<input required minLength={3} maxLength={120} value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} /></label>
      <label>Description<textarea required minLength={10} maxLength={2000} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
      <label>Supporting attachment link (optional)<input type="url" value={form.attachmentUrl} onChange={(event) => setForm({ ...form, attachmentUrl: event.target.value })} placeholder="https://" /></label>
      <div className="fh-form-actions"><button type="button" className="fh-button fh-button--secondary" onClick={() => setShowForm(false)} disabled={busy}>Cancel</button><button type="submit" className="fh-button" disabled={busy}>{busy ? 'Submitting…' : 'Submit Complaint'}</button></div>
    </form></div>}
  </section>
}
