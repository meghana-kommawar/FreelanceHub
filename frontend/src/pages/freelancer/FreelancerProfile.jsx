import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PhoneInput from '../../components/forms/PhoneInput.jsx'
import freelancerAuthApi from '../../services/freelancerAuthApi.js'
import useFreelancerAuth from '../../context/useFreelancerAuth.js'
import TabNavigation from '../../components/freelancer/TabNavigation.jsx'
import './FreelancerPages.css'

const blankPreferences = {
  projectUpdates: true, messages: true, emailNotifications: true,
  projectRecommendations: true, applicationUpdates: true, taskUpdates: true, paymentNotifications: true,
}

function SkillPicker({ skills, onChange, disabled }) {
  const [query, setQuery] = useState('')
  const values = String(skills || '').split(',').map((skill) => skill.trim()).filter(Boolean)
  function addSkill(event) {
    if (event.key !== 'Enter' && event.key !== ',') return
    event.preventDefault()
    const next = query.trim().replace(/,$/, '')
    if (next && !values.some((skill) => skill.toLowerCase() === next.toLowerCase())) onChange([...values, next].join(', '))
    setQuery('')
  }
  return <div className="fh-skill-picker">
    <div className="fh-tag-list">{values.map((skill) => <span className="fh-tag" key={skill}>{skill}{!disabled && <button type="button" aria-label={`Remove ${skill}`} onClick={() => onChange(values.filter((item) => item !== skill).join(', '))}>×</button>}</span>)}</div>
    {!disabled && <input list="freelancer-skill-options" value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={addSkill} placeholder="Search or type a skill and press Enter" aria-label="Add a skill" />}
    {!disabled && <datalist id="freelancer-skill-options">{['JavaScript', 'TypeScript', 'React', 'Node.js', 'Express', 'MongoDB', 'Python', 'Java', 'C#', 'SQL', 'UI/UX Design', 'Figma', 'Graphic Design', 'Content Writing', 'Digital Marketing', 'SEO', 'Data Analysis', 'Machine Learning', 'AWS', 'Docker'].map((skill) => <option value={skill} key={skill} />)}</datalist>}
  </div>
}

export default function FreelancerProfile() {
  const { updateFreelancer } = useFreelancerAuth()
  const navigate = useNavigate()
  const [profile, setProfile] = useState(null)
  const [form, setForm] = useState(null)
  const [tab, setTab] = useState('personal')
  const [editing, setEditing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [avatarSrc, setAvatarSrc] = useState('')
  const [avatarFile, setAvatarFile] = useState(null)

  useEffect(() => {
    let active = true
    let imageUrl = ''
    freelancerAuthApi.get('/profile').then(({ data }) => {
      if (!active) return
      setProfile(data.profile)
      setForm({ ...data.profile, notificationPreferences: { ...blankPreferences, ...data.profile.notificationPreferences } })
    }).catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Profile could not be loaded.') })
      .finally(() => { if (active) setLoading(false) })
    freelancerAuthApi.get('/profile/avatar', { responseType: 'blob' }).then(({ data }) => {
      if (!active) return
      imageUrl = URL.createObjectURL(data)
      setAvatarSrc(imageUrl)
    }).catch(() => { if (active) setAvatarSrc('') })
    return () => { active = false; if (imageUrl) URL.revokeObjectURL(imageUrl) }
  }, [])

  function setField(key, value) { setForm((current) => ({ ...current, [key]: value })) }
  function cancelEdit() {
    setForm({ ...profile, notificationPreferences: { ...blankPreferences, ...profile.notificationPreferences } })
    setEditing(false)
    setError('')
  }

  async function save(event) {
    event.preventDefault()
    setBusy(true); setError(''); setNotice('')
    try {
      const { data } = await freelancerAuthApi.patch('/profile', {
        ...form,
        experienceYears: Number(form.experienceYears),
        hourlyRate: form.hourlyRate === '' ? null : Number(form.hourlyRate),
        skills: Array.isArray(form.skills) ? form.skills.join(', ') : form.skills,
        notificationPreferences: { ...blankPreferences, ...form.notificationPreferences },
      })
      if (!data?.success || !data.profile) throw new Error(data?.message || 'Profile could not be saved.')
      setProfile(data.profile)
      setForm({ ...data.profile, notificationPreferences: { ...blankPreferences, ...data.profile.notificationPreferences } })
      updateFreelancer(data.profile)
      setEditing(false); setNotice('Profile changes saved.')
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Profile could not be saved.')
    } finally { setBusy(false) }
  }

  async function saveAvatar() {
    if (!avatarFile || !['image/png', 'image/jpeg'].includes(avatarFile.type) || avatarFile.size > 5 * 1024 * 1024) {
      setError('Choose a PNG or JPEG image smaller than 5 MB.')
      return
    }
    setBusy(true); setError(''); setNotice('')
    try {
      const { data } = await freelancerAuthApi.put('/profile/avatar', avatarFile, { headers: { 'Content-Type': avatarFile.type } })
      if (!data?.success) throw new Error(data?.message || 'Profile picture could not be saved.')
      if (avatarSrc) URL.revokeObjectURL(avatarSrc)
      const next = URL.createObjectURL(avatarFile)
      setAvatarSrc(next); setAvatarFile(null)
      const updatedProfile = { ...profile, profileImageUpdatedAt: data.profileImageUpdatedAt }
      setProfile(updatedProfile)
      updateFreelancer(updatedProfile)
      setNotice('Profile picture updated.')
    } catch (requestError) { setError(requestError.response?.data?.message || requestError.message || 'Profile picture could not be saved.') }
    finally { setBusy(false) }
  }

  async function removeAvatar() {
    if (!window.confirm('Remove your profile picture?')) return
    setBusy(true); setError('')
    try {
      await freelancerAuthApi.delete('/profile/avatar')
      if (avatarSrc) URL.revokeObjectURL(avatarSrc)
      setAvatarSrc('')
      setProfile((current) => ({ ...current, profileImageUpdatedAt: null }))
      updateFreelancer({ profileImageUpdatedAt: null })
      setNotice('Profile picture removed.')
    } catch (requestError) { setError(requestError.response?.data?.message || 'Profile picture could not be removed.') }
    finally { setBusy(false) }
  }

  if (loading) return <p className="fh-page" role="status">Loading profile…</p>
  if (!form) return <section className="fh-page"><p className="fh-error">{error || 'Profile is unavailable.'}</p></section>

  return <section className="fh-page fh-section">
    <div className="fh-page-heading fh-page-heading--row">{!editing && <button type="button" className="fh-button" onClick={() => setEditing(true)}>Edit Profile</button>}</div>
    {error && <p className="fh-error" role="alert">{error}</p>}{notice && <p className="fh-success" role="status">{notice}</p>}
    <TabNavigation
      ariaLabel="Profile sections"
      activeId={tab}
      onChange={setTab}
      items={[
        { id: 'personal', label: 'Personal Information' },
        { id: 'professional', label: 'Professional Information' },
      ]}
    />
    <form className="fh-card fh-profile-form" onSubmit={(event) => void save(event)}>
      {tab === 'personal' ? <>
        <div className="fh-profile-person">{avatarSrc ? <img className="fh-large-avatar" src={avatarSrc} alt="Freelancer profile" /> : <span className="fh-large-avatar">{(form.name || 'F').split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span>}<div><h2>{form.name}</h2>{editing && <div className="fh-avatar-controls"><label>Profile picture (PNG or JPEG, max 5 MB)<input type="file" accept="image/png,image/jpeg" onChange={(event) => setAvatarFile(event.target.files?.[0] || null)} /></label><button type="button" className="fh-button fh-button--secondary" disabled={!avatarFile || busy} onClick={() => void saveAvatar()}>Upload Picture</button>{avatarSrc && <button type="button" className="fh-button--link fh-danger-link" disabled={busy} onClick={() => void removeAvatar()}>Remove Picture</button>}</div>}</div></div>
        <label>Full name<input value={form.name || ''} disabled={!editing} maxLength={100} onChange={(event) => setField('name', event.target.value)} required /></label>
        <label>Verified email address<input value={form.email || ''} disabled readOnly /><small className="fh-muted">Email changes require verification and are not enabled here.</small></label>
        <label>Phone number<PhoneInput value={form.phone || ''} onChange={(value) => setField('phone', value)} disabled={!editing} defaultCountry="IN" /></label>
        <label>Location<input value={form.location || ''} disabled={!editing} maxLength={120} onChange={(event) => setField('location', event.target.value)} placeholder="City, Country" /></label>
        <label>GitHub profile<input type="url" value={form.githubUrl || ''} disabled={!editing} onChange={(event) => setField('githubUrl', event.target.value)} /></label>
        <label>LinkedIn profile<input type="url" value={form.linkedinUrl || ''} disabled={!editing} onChange={(event) => setField('linkedinUrl', event.target.value)} /></label>
      </> : <>
        <label>Professional title<input value={form.professionalTitle || ''} disabled={!editing} maxLength={120} onChange={(event) => setField('professionalTitle', event.target.value)} /></label>
        <label>Professional summary<textarea value={form.professionalSummary || ''} disabled={!editing} maxLength={2500} onChange={(event) => setField('professionalSummary', event.target.value)} /></label>
        <label className="fh-form-wide">Skills<SkillPicker skills={form.skills || ''} disabled={!editing} onChange={(value) => setField('skills', value)} /></label>
        <label>Experience in years<input type="number" min="0" max="60" step="1" value={form.experienceYears ?? 0} disabled={!editing} onChange={(event) => setField('experienceYears', event.target.value)} /></label>
        <label>Hourly rate (INR)<input type="number" min="0" max="10000000" step="1" value={form.hourlyRate ?? ''} disabled={!editing} onChange={(event) => setField('hourlyRate', event.target.value)} /></label>
        <label>Availability<select value={form.availability || 'available'} disabled={!editing} onChange={(event) => setField('availability', event.target.value)}><option value="available">Available for Work</option><option value="limited">Limited Availability</option><option value="unavailable">Not Available</option></select></label>
        <label>Portfolio website<input type="url" value={form.portfolioUrl || ''} disabled={!editing} onChange={(event) => setField('portfolioUrl', event.target.value)} /></label>
      </>}
      {editing && <div className="fh-form-actions fh-form-wide"><button type="button" className="fh-button fh-button--secondary" onClick={cancelEdit} disabled={busy}>Cancel</button><button type="submit" className="fh-button" disabled={busy}>{busy ? 'Saving…' : 'Save Changes'}</button></div>}
      {!editing && <button type="button" className="fh-button--link fh-form-wide" onClick={() => navigate('/freelancer/portfolio')}>Manage portfolio and certifications</button>}
    </form>
  </section>
}
