import { useEffect, useState } from 'react'
import freelancerAuthApi from '../../services/freelancerAuthApi.js'
import useFreelancerAuth from '../../context/useFreelancerAuth.js'
import { useNavigate } from 'react-router-dom'
import TabNavigation from '../../components/freelancer/TabNavigation.jsx'
import './FreelancerPages.css'

const preferences = [
  ['emailNotifications', 'Email notifications'],
  ['projectRecommendations', 'Project recommendations'],
  ['applicationUpdates', 'Application updates'],
  ['messages', 'Message notifications'],
  ['taskUpdates', 'Task updates'],
  ['paymentNotifications', 'Payment notifications'],
]

export default function Settings() {
  const { clearSession } = useFreelancerAuth()
  const navigate = useNavigate()
  const [tab, setTab] = useState('security')
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [prefs, setPrefs] = useState({})
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    freelancerAuthApi.get('/profile').then(({ data }) => {
      if (active) setPrefs(data.profile?.notificationPreferences || {})
    }).catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Settings could not be loaded.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  async function updatePassword(event) {
    event.preventDefault()
    if (form.newPassword !== form.confirmPassword) { setError('New password and confirmation do not match.'); return }
    setBusy(true); setError(''); setNotice('')
    try {
      const { data } = await freelancerAuthApi.patch('/settings/password', {
        currentPassword: form.currentPassword, newPassword: form.newPassword,
      })
      if (!data?.success) throw new Error(data?.message || 'Password could not be updated.')
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
      clearSession()
      navigate('/freelancer/login', { replace: true })
    } catch (requestError) { setError(requestError.response?.data?.message || requestError.message || 'Password could not be updated.') }
    finally { setBusy(false) }
  }

  async function updatePreference(key, value) {
    const next = { ...prefs, [key]: value }
    setPrefs(next); setBusy(true); setError(''); setNotice('')
    try {
      const { data } = await freelancerAuthApi.patch('/settings/notifications', { notificationPreferences: next })
      if (!data?.success) throw new Error(data?.message || 'Notification settings could not be saved.')
      setNotice('Notification preferences saved.')
    } catch (requestError) {
      setPrefs(prefs)
      setError(requestError.response?.data?.message || requestError.message || 'Notification preferences could not be saved.')
    } finally { setBusy(false) }
  }

  return <section className="fh-page fh-section">
    <TabNavigation
      ariaLabel="Settings"
      activeId={tab}
      onChange={setTab}
      items={[
        { id: 'security', label: 'Security' },
        { id: 'notifications', label: 'Notification Preferences' },
      ]}
    />
    {error && <p className="fh-error" role="alert">{error}</p>}{notice && <p className="fh-success" role="status">{notice}</p>}
    {loading ? <p role="status">Loading settings…</p> : tab === 'security' ? <form className="fh-card fh-settings-form" onSubmit={(event) => void updatePassword(event)}>
      <label>Current Password<input type="password" autoComplete="current-password" required value={form.currentPassword} onChange={(event) => setForm({ ...form, currentPassword: event.target.value })} /></label>
      <label>New Password<input type="password" autoComplete="new-password" minLength={10} required value={form.newPassword} onChange={(event) => setForm({ ...form, newPassword: event.target.value })} /></label>
      <label>Confirm Password<input type="password" autoComplete="new-password" minLength={10} required value={form.confirmPassword} onChange={(event) => setForm({ ...form, confirmPassword: event.target.value })} /></label>
      <button type="submit" className="fh-button" disabled={busy}>{busy ? 'Updating…' : 'Update Password'}</button>
    </form> : <div className="fh-card fh-preferences">{preferences.map(([key, label]) => <label className="fh-toggle-row" key={key}><span>{label}</span><input type="checkbox" checked={prefs[key] !== false} disabled={busy} onChange={(event) => void updatePreference(key, event.target.checked)} /></label>)}</div>}
  </section>
}
