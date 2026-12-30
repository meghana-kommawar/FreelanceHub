import { useEffect, useState } from 'react'
import { BadgeCheck, Camera, Pencil, UserRound } from 'lucide-react'
import PhoneInput from '../../components/forms/PhoneInput.jsx'
import useClientAuth from '../../context/useClientAuth.js'
import clientPortalApi from '../../services/clientPortalApi.js'

function profileFromClient(client) {
  return {
    name: client?.name || '',
    phone: client?.phone || '',
    location: client?.location || '',
    companyName: client?.companyName || '',
    companyDescription: client?.companyDescription || '',
    websiteUrl: client?.websiteUrl || '',
    linkedinUrl: client?.linkedinUrl || '',
    githubUrl: client?.githubUrl || '',
  }
}

export default function ClientProfilePage() {
  const { client, updateClient } = useClientAuth()
  const [form, setForm] = useState(() => profileFromClient(client))
  const [editing, setEditing] = useState(false)
  const [imageUrl, setImageUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    let objectUrl = ''
    clientPortalApi.get('/profile/avatar', { responseType: 'blob' }).then(({ data }) => {
      if (!active) return
      objectUrl = URL.createObjectURL(data)
      setImageUrl(objectUrl)
    }).catch((requestError) => {
      if (requestError.response?.status !== 404 && active) {
        setError(requestError.response?.data?.message || 'Profile picture could not be loaded.')
      }
    })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [client?.avatarUpdatedAt])

  function cancelEdit() {
    setForm(profileFromClient(client))
    setEditing(false)
  }

  async function saveProfile(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const { data } = await clientPortalApi.patch('/profile', form)
      if (data?.success !== true || !data.client) throw new Error(data?.message || 'Profile could not be updated.')
      updateClient(data.client)
      setForm(profileFromClient(data.client))
      setEditing(false)
      setNotice('Profile changes saved.')
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Profile could not be updated.')
    } finally {
      setBusy(false)
    }
  }

  async function uploadPicture(event) {
    const file = event.target.files?.[0]
    if (!file) return
    if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError('Choose a PNG or JPEG image no larger than 5 MB.')
      event.target.value = ''
      return
    }
    setBusy(true)
    setError('')
    try {
      const { data } = await clientPortalApi.put('/profile/avatar', file, { headers: { 'Content-Type': file.type } })
      if (data?.success !== true) throw new Error(data?.message || 'Profile picture could not be uploaded.')
      updateClient({ ...client, avatarUpdatedAt: data.avatarUpdatedAt })
      const { data: image } = await clientPortalApi.get('/profile/avatar', { responseType: 'blob' })
      if (imageUrl) URL.revokeObjectURL(imageUrl)
      setImageUrl(URL.createObjectURL(image))
      setNotice('Profile picture uploaded.')
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Profile picture could not be uploaded.')
    } finally {
      setBusy(false)
      event.target.value = ''
    }
  }

  async function removePicture() {
    setBusy(true)
    setError('')
    try {
      const { data } = await clientPortalApi.delete('/profile/avatar')
      if (data?.success !== true) throw new Error(data?.message || 'Profile picture could not be removed.')
      if (imageUrl) URL.revokeObjectURL(imageUrl)
      setImageUrl('')
      updateClient({ ...client, avatarUpdatedAt: null })
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Profile picture could not be removed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {notice && <p className="portal-success" role="status">{notice}</p>}
      <article className="portal-panel client-profile-panel">
        <div className="client-profile-heading">
          <div className="client-profile-identity">
            {imageUrl ? <img src={imageUrl} alt={`${client?.name || 'Client'} profile`} /> : <span className="client-profile-avatar"><UserRound size={32} /></span>}
            <div><h2>{client?.name}</h2><p>{client?.email} {client?.emailVerified && <span className="client-verified"><BadgeCheck size={16} /> Email verified</span>}</p></div>
          </div>
          <div className="portal-action-row">
            <label className="portal-action--secondary client-upload-control"><Camera size={16} />{imageUrl ? 'Replace Picture' : 'Upload Picture'}<input type="file" accept="image/png,image/jpeg" onChange={uploadPicture} disabled={busy} /></label>
            {imageUrl && <button type="button" className="portal-action--secondary" onClick={() => void removePicture()} disabled={busy}>Remove Picture</button>}
            {!editing && <button type="button" className="portal-action" onClick={() => setEditing(true)}><Pencil size={16} /> Edit Profile</button>}
          </div>
        </div>
        {editing ? (
          <form className="client-profile-form" onSubmit={saveProfile}>
            <div className="client-form-grid">
              <label className="client-field">Full Name<input required minLength={2} maxLength={100} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
              <label className="client-field">Email Address<input type="email" value={client?.email || ''} readOnly /></label>
              <div className="client-field"><label htmlFor="client-profile-phone">Phone Number</label><PhoneInput id="client-profile-phone" value={form.phone} onChange={(phone) => setForm({ ...form, phone })} required defaultCountry="IN" /></div>
              <label className="client-field">Location<input maxLength={120} value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} /></label>
              <label className="client-field">Company Name<input maxLength={120} value={form.companyName} onChange={(event) => setForm({ ...form, companyName: event.target.value })} /></label>
              <label className="client-field">Website<input type="url" value={form.websiteUrl} onChange={(event) => setForm({ ...form, websiteUrl: event.target.value })} placeholder="https://example.com" /></label>
              <label className="client-field">LinkedIn Profile<input type="url" value={form.linkedinUrl} onChange={(event) => setForm({ ...form, linkedinUrl: event.target.value })} placeholder="https://linkedin.com/in/..." /></label>
              <label className="client-field">GitHub Profile<input type="url" value={form.githubUrl} onChange={(event) => setForm({ ...form, githubUrl: event.target.value })} placeholder="https://github.com/..." /></label>
              <label className="client-field client-form-grid__wide">Company Description<textarea maxLength={2000} value={form.companyDescription} onChange={(event) => setForm({ ...form, companyDescription: event.target.value })} rows={4} /></label>
            </div>
            <div className="portal-action-row"><button type="button" className="portal-action--secondary" onClick={cancelEdit} disabled={busy}>Cancel</button><button type="submit" className="portal-action" disabled={busy}>{busy ? 'Saving...' : 'Save Changes'}</button></div>
          </form>
        ) : (
          <dl className="client-profile-details">
            <div><dt>Full name</dt><dd>{client?.name || '—'}</dd></div>
            <div><dt>Email address</dt><dd>{client?.email || '—'} {client?.emailVerified && <span className="client-verified"><BadgeCheck size={16} /> Verified</span>}</dd></div>
            <div><dt>Phone number</dt><dd>{client?.phone || '—'}</dd></div>
            <div><dt>Company</dt><dd>{client?.companyName || '—'}</dd></div>
            <div><dt>Location</dt><dd>{client?.location || '—'}</dd></div>
            <div><dt>Website</dt><dd>{client?.websiteUrl ? <a href={client.websiteUrl} target="_blank" rel="noreferrer">{client.websiteUrl}</a> : '—'}</dd></div>
            <div><dt>LinkedIn</dt><dd>{client?.linkedinUrl ? <a href={client.linkedinUrl} target="_blank" rel="noreferrer">{client.linkedinUrl}</a> : '—'}</dd></div>
            <div><dt>GitHub</dt><dd>{client?.githubUrl ? <a href={client.githubUrl} target="_blank" rel="noreferrer">{client.githubUrl}</a> : '—'}</dd></div>
            <div><dt>Company description</dt><dd>{client?.companyDescription || '—'}</dd></div>
          </dl>
        )}
      </article>
    </section>
  )
}
