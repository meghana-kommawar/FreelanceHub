import { useEffect, useState } from 'react'
import { KeyRound, ShieldCheck } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import adminApi from '../../services/adminApi.js'
import useAdminAuth from '../../context/useAdminAuth.js'
import './AdminModulePage.css'

const preferenceOptions = [
  ['emailNotifications', 'Email notifications'],
  ['messages', 'New messages'],
  ['projectUpdates', 'Project and task updates'],
  ['paymentConfirmations', 'Payment confirmations'],
]

const defaultPreferences = {
  emailNotifications: true,
  messages: true,
  projectUpdates: true,
  paymentConfirmations: true,
}

export default function AdminSettingsPage() {
  const { admin, signOut, updateAdmin } = useAdminAuth()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('security')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [settings, setSettings] = useState(null)
  const [savedPreferences, setSavedPreferences] = useState(defaultPreferences)
  const [preferences, setPreferences] = useState(defaultPreferences)
  const [currentPassword, setCurrentPassword] = useState('')

  useEffect(() => {
    let active = true
    adminApi.get('/settings').then(({ data }) => {
      if (!active || data?.success !== true) return
      const nextPreferences = {
        ...defaultPreferences,
        ...Object.fromEntries(preferenceOptions
          .map(([key]) => [key, data.settings.notificationPreferences?.[key]])
          .filter(([, value]) => typeof value === 'boolean')),
      }
      setSettings(data.settings)
      setSavedPreferences(nextPreferences)
      setPreferences(nextPreferences)
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.message || 'Admin settings could not be loaded.')
    })
    return () => { active = false }
  }, [])

  async function saveProfile(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const { data } = await adminApi.patch('/settings', { name: settings.name })
      if (data?.success !== true) throw new Error(data?.message || 'Settings could not be saved.')
      setSettings(data.settings)
      updateAdmin(data.settings)
      setNotice('Administrator settings saved.')
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Settings could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  async function savePreferences(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const { data } = await adminApi.patch('/settings', { notificationPreferences: preferences })
      if (data?.success !== true) throw new Error(data?.message || 'Notification preferences could not be saved.')
      const nextPreferences = { ...defaultPreferences, ...data.settings.notificationPreferences }
      setSettings(data.settings)
      setSavedPreferences(nextPreferences)
      setPreferences(nextPreferences)
      setNotice('Notification preferences saved.')
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Notification preferences could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  function cancelPreferences() {
    setPreferences(savedPreferences)
    setError('')
    setNotice('')
  }

  async function changePassword(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const { data } = await adminApi.post('/change-password', { currentPassword, newPassword: password })
      if (data?.success !== true) throw new Error(data?.message || 'Password could not be changed.')
      signOut()
      navigate('/admin/login', { replace: true, state: { message: data.message } })
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Password could not be changed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="admin-settings-page">
      <header className="admin-settings-page__heading">
        <p>Account</p>
        <h2>Settings</h2>
      </header>
      {error && <div className="admin-module__alert" role="alert">{error}</div>}
      {notice && <div className="admin-module__success" role="status">{notice}</div>}
      <article className="admin-settings-card">
        <div className="admin-settings-tabs" role="tablist" aria-label="Settings sections">
          <button type="button" role="tab" aria-selected={activeTab === 'security'} className={activeTab === 'security' ? 'is-active' : ''} onClick={() => { setActiveTab('security'); setError(''); setNotice('') }}>
            Security
          </button>
          <button type="button" role="tab" aria-selected={activeTab === 'preferences'} className={activeTab === 'preferences' ? 'is-active' : ''} onClick={() => { setActiveTab('preferences'); setError(''); setNotice('') }}>
            Notification Preferences
          </button>
        </div>

        {activeTab === 'security' && (
          <div className="admin-settings-security">
            <form className="admin-settings-security-card" onSubmit={saveProfile}>
              <div className="admin-settings-row__copy">
                <ShieldCheck size={18} />
                <div><h3>Administrator profile</h3><p>Email: {settings?.email || admin?.email}</p></div>
              </div>
              {settings && (
                <label className="admin-settings-profile-name">
                  Name
                  <input value={settings.name || ''} maxLength={100} onChange={(event) => setSettings({ ...settings, name: event.target.value })} required />
                </label>
              )}
              <button type="submit" className="admin-settings-action" disabled={busy || !settings}>{busy ? 'Saving...' : 'Save profile'}</button>
            </form>
            <form className="admin-settings-security-card" onSubmit={changePassword}>
              <div className="admin-settings-row__copy">
                <KeyRound size={18} />
                <div><h3>Change password</h3><p>Update your account password.</p></div>
              </div>
              <label>Current password<input type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required /></label>
              <label>New password<input type="password" autoComplete="new-password" minLength={8} maxLength={72} value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
              <button type="submit" className="admin-settings-action" disabled={busy || !currentPassword || password.length < 8}>{busy ? 'Saving...' : 'Change password'}</button>
            </form>
          </div>
        )}

        {activeTab === 'preferences' && (
          <form className="admin-preferences" onSubmit={savePreferences}>
            {preferenceOptions.map(([key, label]) => (
              <label className="admin-preference-row" key={key}>
                <span>{label}</span>
                <input
                  className="admin-preference-switch"
                  type="checkbox"
                  role="switch"
                  checked={preferences[key] !== false}
                  onChange={(event) => setPreferences((current) => ({ ...current, [key]: event.target.checked }))}
                />
              </label>
            ))}
            <div className="admin-preferences-actions">
              <button type="button" className="admin-preferences-cancel" onClick={cancelPreferences} disabled={busy}>Cancel</button>
              <button type="submit" className="admin-module__button" disabled={busy}>{busy ? 'Saving...' : 'Save Changes'}</button>
            </div>
          </form>
        )}
      </article>
    </section>
  )
}
