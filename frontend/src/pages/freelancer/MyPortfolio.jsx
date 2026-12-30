import { useEffect, useState } from 'react'
import freelancerAuthApi from '../../services/freelancerAuthApi.js'
import TabNavigation from '../../components/freelancer/TabNavigation.jsx'
import './FreelancerPages.css'

const initialProject = { title: '', description: '', url: '' }
const initialCertification = { name: '', issuer: '', year: '', url: '' }

export default function MyPortfolio() {
  const [profile, setProfile] = useState(null)
  const [tab, setTab] = useState('projects')
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(initialProject)
  const [formOpen, setFormOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    freelancerAuthApi.get('/profile').then(({ data }) => { if (active) setProfile(data.profile) })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Portfolio could not be loaded.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  function startAdd() {
    setEditing(null)
    setForm(tab === 'projects' ? initialProject : initialCertification)
    setFormOpen(true)
    setError('')
  }

  function startEdit(item, index) {
    setEditing(index)
    setForm(tab === 'projects' ? { ...item } : { ...item, year: item.year || '' })
    setFormOpen(true)
  }

  async function save(event) {
    event.preventDefault()
    setBusy(true); setError(''); setNotice('')
    try {
      const listKey = tab === 'projects' ? 'workSamples' : 'certifications'
      const existing = [...(profile[listKey] || [])]
      const value = tab === 'projects'
        ? { title: form.title.trim(), description: form.description.trim(), url: form.url.trim() }
        : { name: form.name.trim(), issuer: form.issuer.trim(), year: form.year ? Number(form.year) : null, url: form.url.trim() }
      if (editing === null) existing.push(value)
      else existing[editing] = value
      const { data } = await freelancerAuthApi.patch('/profile', {
        ...profile, workSamples: listKey === 'workSamples' ? existing : profile.workSamples,
        certifications: listKey === 'certifications' ? existing : profile.certifications,
        experienceYears: Number(profile.experienceYears || 0),
        notificationPreferences: { projectUpdates: true, messages: true, ...(profile.notificationPreferences || {}) },
      })
      if (!data?.success) throw new Error(data?.message || 'Portfolio item could not be saved.')
      setProfile(data.profile); setEditing(null); setFormOpen(false); setNotice('Portfolio details saved.')
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Portfolio details could not be saved.')
    } finally { setBusy(false) }
  }

  async function remove(index) {
    if (!window.confirm('Remove this item from your portfolio?')) return
    setBusy(true); setError('')
    try {
      const listKey = tab === 'projects' ? 'workSamples' : 'certifications'
      const next = profile[listKey].filter((_item, itemIndex) => itemIndex !== index)
      const { data } = await freelancerAuthApi.patch('/profile', {
        ...profile, workSamples: listKey === 'workSamples' ? next : profile.workSamples,
        certifications: listKey === 'certifications' ? next : profile.certifications,
        experienceYears: Number(profile.experienceYears || 0),
        notificationPreferences: { projectUpdates: true, messages: true, ...(profile.notificationPreferences || {}) },
      })
      if (!data?.success) throw new Error(data?.message || 'This portfolio item could not be removed.')
      setProfile(data.profile); setNotice('Portfolio item removed.')
    } catch (requestError) { setError(requestError.response?.data?.message || requestError.message || 'This item could not be removed.') }
    finally { setBusy(false) }
  }

  if (loading) return <p className="fh-page" role="status">Loading portfolio…</p>
  return <section className="fh-page fh-section">
    <div className="fh-page-heading fh-page-heading--row"><button type="button" className="fh-button" onClick={startAdd}>{tab === 'projects' ? 'Add Project' : 'Add Certification'}</button></div>
    <TabNavigation
      ariaLabel="Portfolio sections"
      activeId={tab}
      onChange={(nextTab) => { setTab(nextTab); setEditing(null); setFormOpen(false) }}
      items={[
        { id: 'projects', label: 'Projects & Work Samples' },
        { id: 'certifications', label: 'Certifications' },
      ]}
    />
    {error && <p className="fh-error" role="alert">{error}</p>}{notice && <p className="fh-success" role="status">{notice}</p>}
    {formOpen && <div className="fh-modal-backdrop" role="presentation"><form className="fh-modal fh-page fh-portfolio-form" role="dialog" aria-modal="true" aria-labelledby="fh-portfolio-form-title" onSubmit={(event) => void save(event)}>
      <button type="button" className="fh-modal-close" onClick={() => { setFormOpen(false); setEditing(null) }} aria-label="Close portfolio form">×</button>
      <h2 id="fh-portfolio-form-title">{editing === null ? (tab === 'projects' ? 'Add Project' : 'Add Certification') : (tab === 'projects' ? 'Edit Project' : 'Edit Certification')}</h2>
      {tab === 'projects' ? <>
        <label>Project title<input required maxLength={120} value={form.title || ''} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
        <label>Project URL<input required type="url" maxLength={2048} value={form.url || ''} onChange={(event) => setForm({ ...form, url: event.target.value })} /></label>
        <label className="fh-form-wide">Project description<textarea maxLength={500} value={form.description || ''} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
      </> : <>
        <label>Certification name<input required maxLength={120} value={form.name || ''} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
        <label>Issuing organisation<input maxLength={120} value={form.issuer || ''} onChange={(event) => setForm({ ...form, issuer: event.target.value })} /></label>
        <label>Completion year<input type="number" min="1950" max="2100" value={form.year || ''} onChange={(event) => setForm({ ...form, year: event.target.value })} /></label>
        <label>Certificate URL<input type="url" maxLength={2048} value={form.url || ''} onChange={(event) => setForm({ ...form, url: event.target.value })} /></label>
      </>}
      <div className="fh-form-actions fh-form-wide"><button type="button" className="fh-button fh-button--secondary" onClick={() => { setFormOpen(false); setEditing(null); setForm(initialProject) }} disabled={busy}>Cancel</button><button type="submit" className="fh-button" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></div>
    </form></div>}
    {tab === 'projects' ? <div className="fh-project-grid">{(profile?.workSamples || []).map((item, index) => <article className="fh-card" key={`${item.title}-${index}`}>
      <h2>{item.title}</h2><p>{item.description}</p><div className="fh-inline-actions"><a className="fh-button--link" href={item.url} target="_blank" rel="noreferrer">View Project</a><button type="button" className="fh-button--link" onClick={() => startEdit(item, index)}>Edit</button><button type="button" className="fh-button--link fh-danger-link" disabled={busy} onClick={() => void remove(index)}>Remove</button></div>
    </article>)}{!profile?.workSamples?.length && <p className="fh-empty">No work samples added yet.</p>}</div> : <div className="fh-project-grid">{(profile?.certifications || []).map((item, index) => <article className="fh-card" key={`${item.name}-${index}`}>
      <h2>{item.name}</h2><p>{item.issuer} {item.year ? `· ${item.year}` : ''}</p><div className="fh-inline-actions">{item.url && <a className="fh-button--link" href={item.url} target="_blank" rel="noreferrer">View Certificate</a>}<button type="button" className="fh-button--link" onClick={() => startEdit(item, index)}>Edit</button><button type="button" className="fh-button--link fh-danger-link" disabled={busy} onClick={() => void remove(index)}>Remove</button></div>
    </article>)}{!profile?.certifications?.length && <p className="fh-empty">No certifications added yet.</p>}</div>}
  </section>
}
