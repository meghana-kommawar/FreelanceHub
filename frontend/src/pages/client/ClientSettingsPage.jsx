import { useState } from 'react'
import useClientAuth from '../../context/useClientAuth.js'
import clientAuthApi from '../../services/clientAuthApi.js'

const settingTabs = [
  ['security', 'Security'],
  ['notifications', 'Notification Preferences'],
]

export default function ClientSettingsPage() {
  const [tab, setTab] = useState('security')
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const { client, updateClient } = useClientAuth()
  const [preferences, setPreferences] = useState({
    email: client?.notificationPreferences?.email !== false,
    messages: client?.notificationPreferences?.messages !== false,
    projects: client?.notificationPreferences?.projects !== false,
    payments: client?.notificationPreferences?.payments !== false,
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function changePassword(event) {
    event.preventDefault()
    if (passwords.newPassword !== passwords.confirmPassword) {
      setError('New password and confirmation must match.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const { currentPassword, newPassword } = passwords
      const { data } = await clientAuthApi.patch('/settings/password', { currentPassword, newPassword })
      if (data?.success !== true) throw new Error(data?.message || 'Password could not be changed.')
      if (data.client) updateClient(data.client)
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' })
      setNotice(data.message || 'Password updated.')
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Password could not be changed.')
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
      const { data } = await clientAuthApi.patch('/settings/notifications', { notificationPreferences: preferences })
      if (data?.success !== true) throw new Error(data?.message || 'Preferences could not be saved.')
      if (data.client) updateClient(data.client)
      setNotice(data.message || 'Notification preferences saved.')
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Preferences could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {notice && <p className="portal-success" role="status">{notice}</p>}
      <div className="client-tabs" role="tablist" aria-label="Client settings">
        {settingTabs.map(([key, title]) => <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? 'is-selected' : ''} onClick={() => setTab(key)}>{title}</button>)}
      </div>
      {tab === 'security' && <form className="portal-panel portal-form client-settings-form" onSubmit={changePassword}>
        <label>Current password<input type="password" autoComplete="current-password" value={passwords.currentPassword} onChange={(event) => setPasswords({ ...passwords, currentPassword: event.target.value })} required /></label>
        <label>New password<input type="password" autoComplete="new-password" minLength={8} maxLength={72} value={passwords.newPassword} onChange={(event) => setPasswords({ ...passwords, newPassword: event.target.value })} required /></label>
        <label>Confirm new password<input type="password" autoComplete="new-password" minLength={8} maxLength={72} value={passwords.confirmPassword} onChange={(event) => setPasswords({ ...passwords, confirmPassword: event.target.value })} required /></label>
        <div className="portal-form__wide"><button className="portal-action" type="submit" disabled={busy}>{busy ? 'Updating...' : 'Update Password'}</button><button type="button" className="portal-action--secondary" onClick={() => setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' })}>Cancel</button></div>
      </form>}
      {tab === 'notifications' && <form className="portal-panel client-preferences-form" onSubmit={savePreferences}>
        {[
          ['email', 'Email notifications'],
          ['messages', 'New messages'],
          ['projects', 'Project and task updates'],
          ['payments', 'Payment confirmations'],
        ].map(([key, label]) => <label className="client-preference-row" key={key}><span>{label}</span><input type="checkbox" checked={preferences[key]} onChange={(event) => setPreferences({ ...preferences, [key]: event.target.checked })} /></label>)}
        <div className="portal-action-row"><button type="button" className="portal-action--secondary" onClick={() => setPreferences({
          email: client?.notificationPreferences?.email !== false,
          messages: client?.notificationPreferences?.messages !== false,
          projects: client?.notificationPreferences?.projects !== false,
          payments: client?.notificationPreferences?.payments !== false,
        })}>Cancel</button><button className="portal-action" type="submit" disabled={busy}>{busy ? 'Saving...' : 'Save Changes'}</button></div>
      </form>}
    </section>
  )
}
