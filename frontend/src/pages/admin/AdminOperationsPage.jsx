import { useCallback, useEffect, useState } from 'react'
import { Bell, CheckCheck, RefreshCw } from 'lucide-react'
import { io } from 'socket.io-client'
import adminApi from '../../services/adminApi.js'
import { chatSocketUrl } from '../../services/chatApi.js'
import './AdminModulePage.css'

const pageDetails = {
  complaints: { title: 'Complaints & Reports', endpoint: '/complaints' },
  feedback: { title: 'Website Feedback', endpoint: '/feedback' },
  notifications: { title: 'Admin Notifications', endpoint: '/notifications' },
  blocked: { title: 'Blocked Accounts' },
}

function getError(error, fallback) {
  return error.response?.data?.message || error.message || fallback
}

export default function AdminOperationsPage({ module }) {
  const details = pageDetails[module]
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reload, setReload] = useState(0)
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ total: 0, totalPages: 0 })
  const [notificationFilter, setNotificationFilter] = useState('all')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      if (module === 'blocked') {
        const { data } = await adminApi.get('/blocked-accounts', { params: { page, limit: 50 } })
        if (data?.success !== true || !Array.isArray(data.accounts)) throw new Error('Blocked accounts could not be loaded.')
        setItems(data.accounts)
        setPagination(data.pagination || { total: data.accounts.length, totalPages: 1 })
      } else {
        const { data } = await adminApi.get(details.endpoint)
        const key = module === 'feedback' ? 'feedback' : module === 'notifications' ? 'notifications' : 'complaints'
        if (data?.success !== true || !Array.isArray(data[key])) throw new Error(`${details.title} could not be loaded.`)
        setItems(data[key])
      }
    } catch (requestError) {
      setItems([])
      setError(getError(requestError, `${details.title} could not be loaded.`))
    } finally {
      setLoading(false)
    }
  }, [details, module, page])

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => { void load() })
    return () => window.cancelAnimationFrame(frame)
  }, [load, reload])

  useEffect(() => {
    if (module !== 'notifications') return undefined
    const adminToken = sessionStorage.getItem('freelancehub_admin_token')
    if (!adminToken) return undefined
    const socket = io(chatSocketUrl, { auth: { adminToken } })
    socket.on('admin:notification', (notification) => {
      setItems((current) => [notification, ...current.filter((item) => item._id !== notification._id)].slice(0, 100))
    })
    socket.on('connect_error', (socketError) => setError(socketError.message || 'Live notifications are unavailable.'))
    return () => socket.disconnect()
  }, [module])

  async function updateComplaint(item, form) {
    const formData = new FormData(form)
    setBusyId(item._id)
    setError('')
    setNotice('')
    try {
      const { data } = await adminApi.patch(`/complaints/${item.accountType}/${item._id}`, {
        status: formData.get('status'),
        adminResponse: formData.get('adminResponse'),
      })
      if (data?.success !== true) throw new Error(data?.message || 'Complaint could not be updated.')
      setNotice('Complaint update saved and sent to the account owner.')
      setReload((value) => value + 1)
    } catch (requestError) {
      setError(getError(requestError, 'Complaint could not be updated.'))
    } finally {
      setBusyId('')
    }
  }

  async function markFeedback(item) {
    setBusyId(item._id)
    setError('')
    setNotice('')
    try {
      const { data } = await adminApi.patch(`/feedback/${item._id}/review`)
      if (data?.success !== true) throw new Error(data?.message || 'Feedback status could not be saved.')
      setNotice('Feedback marked as reviewed.')
      setReload((value) => value + 1)
    } catch (requestError) {
      setError(getError(requestError, 'Feedback status could not be saved.'))
    } finally {
      setBusyId('')
    }
  }

  async function markNotificationRead(id) {
    setBusyId(id)
    setError('')
    try {
      const { data } = await adminApi.patch(`/notifications/${id}/read`)
      if (data?.success !== true) throw new Error(data?.message || 'Notification could not be updated.')
      setItems((current) => current.map((item) => item._id === id ? { ...item, readAt: data.notification?.readAt || new Date().toISOString() } : item))
      window.dispatchEvent(new CustomEvent('admin-notification-read'))
      setReload((value) => value + 1)
    } catch (requestError) {
      setError(getError(requestError, 'Notification could not be updated.'))
    } finally {
      setBusyId('')
    }
  }

  async function markAllNotificationsRead() {
    setBusyId('all')
    setError('')
    try {
      const { data } = await adminApi.patch('/notifications/all/read')
      if (data?.success !== true) throw new Error(data?.message || 'Notifications could not be updated.')
      const readAt = new Date().toISOString()
      setItems((current) => current.map((item) => ({ ...item, readAt: item.readAt || readAt })))
      window.dispatchEvent(new CustomEvent('admin-notifications-read-all'))
    } catch (requestError) {
      setError(getError(requestError, 'Notifications could not be updated.'))
    } finally {
      setBusyId('')
    }
  }

  async function unblock(item) {
    setBusyId(item._id)
    setError('')
    setNotice('')
    try {
      const { data } = await adminApi.patch(`/accounts/${item.accountType}/${item._id}/block`, { isBlocked: false })
      if (data?.success !== true) throw new Error(data?.message || 'Account access could not be restored.')
      setNotice(`${item.name || 'Account'} is unblocked.`)
      setReload((value) => value + 1)
    } catch (requestError) {
      setError(getError(requestError, 'Account access could not be restored.'))
    } finally {
      setBusyId('')
    }
  }

  return (
    <section className="admin-module">
      <header className="admin-module__heading">
        {module === 'notifications' ? (
          <div className="admin-module__toolbar">
            <div className="admin-notifications-filter">
              <label htmlFor="admin-notification-type">Notification type</label>
              <select id="admin-notification-type" value={notificationFilter} onChange={(event) => setNotificationFilter(event.target.value)}>
                <option value="all">All notifications</option>
                {[...new Set(items.map((item) => item.type).filter(Boolean))].sort().map((type) => (
                  <option key={type} value={type}>{type.replaceAll('_', ' ')}</option>
                ))}
              </select>
            </div>
            <button type="button" className="admin-notification-mark-all" onClick={() => void markAllNotificationsRead()} disabled={busyId === 'all' || !items.some((item) => !item.readAt)}>
              <CheckCheck size={16} /> {busyId === 'all' ? 'Saving...' : 'Mark all read'}
            </button>
          </div>
        ) : (
          <button type="button" className="admin-module__button" onClick={() => setReload((value) => value + 1)} disabled={loading}>
            <RefreshCw size={16} /> Refresh
          </button>
        )}
      </header>
      {error && <div className="admin-module__alert" role="alert">{error}</div>}
      {notice && <div className="admin-module__success" role="status">{notice}</div>}
      {loading ? <div className="admin-module__empty">Loading records...</div> : !items.length ? (
        <div className="admin-module__empty">No records found.</div>
      ) : (
        <div className="admin-module__table-scroll">
          {module === 'complaints' && (
            <table className="admin-module__table">
              <thead><tr><th>Account</th><th>Complaint</th><th>Submitted</th><th>Status & response</th></tr></thead>
              <tbody>{items.map((item) => (
                <tr key={`${item.accountType}-${item._id}`}>
                  <td>{item.account?.name || 'Account unavailable'}<br />{item.account?.email || ''}<br /><small>{item.accountType}</small></td>
                  <td><strong>{item.subject}</strong><br />{item.description}<br /><small>{item.category}</small>{item.attachments?.length > 0 && <div>{item.attachments.map((url) => <p key={url}><a href={url} target="_blank" rel="noreferrer">Supporting document</a></p>)}</div>}</td>
                  <td>{item.createdAt ? new Date(item.createdAt).toLocaleString() : 'Unavailable'}</td>
                  <td>
                    <form className="admin-operation-form" onSubmit={(event) => { event.preventDefault(); void updateComplaint(item, event.currentTarget) }}>
                      <select name="status" defaultValue={item.status} aria-label={`Status for ${item.subject}`}>
                        <option value="submitted">Submitted</option><option value="reviewing">Reviewing</option><option value="resolved">Resolved</option>
                      </select>
                      <textarea name="adminResponse" defaultValue={item.adminResponse || ''} maxLength={2000} placeholder="Response to account owner" />
                      <button type="submit" className="admin-module__button" disabled={busyId === item._id}>{busyId === item._id ? 'Saving...' : 'Save update'}</button>
                    </form>
                  </td>
                </tr>
              ))}</tbody>
            </table>
          )}
          {module === 'blocked' && !loading && pagination.totalPages > 1 && (
            <div className="admin-module__pagination">
              <button type="button" className="admin-module__button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button>
              <span>Page {page} of {pagination.totalPages} · {pagination.total} blocked accounts</span>
              <button type="button" className="admin-module__button" disabled={page >= pagination.totalPages} onClick={() => setPage((value) => value + 1)}>Next</button>
            </div>
          )}
          {module === 'feedback' && (
            <table className="admin-module__table">
              <thead><tr><th>From</th><th>Feedback</th><th>Rating</th><th>Submitted</th><th>Review state</th></tr></thead>
              <tbody>{items.map((item) => (
                <tr key={item._id}>
                  <td>{item.fullName}<br />{item.email}<br /><small>{item.userType}</small></td>
                  <td><strong>{item.category}</strong><br />{item.message}</td>
                  <td>{item.rating}/5</td>
                  <td>{item.createdAt ? new Date(item.createdAt).toLocaleString() : 'Unavailable'}</td>
                  <td>{item.reviewedAt ? 'Reviewed' : <button type="button" className="admin-module__button" disabled={busyId === item._id} onClick={() => void markFeedback(item)}>{busyId === item._id ? 'Saving...' : 'Mark reviewed'}</button>}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
          {module === 'notifications' && (
            <table className="admin-module__table">
              <thead><tr><th>Notification</th><th>Type</th><th>Received</th><th>State</th></tr></thead>
              <tbody>{items.filter((item) => notificationFilter === 'all' || item.type === notificationFilter).map((item) => (
                <tr key={item._id}>
                  <td><strong><Bell size={14} /> {item.title}</strong><br />{item.detail}</td><td>{item.type ? item.type.replaceAll('_', ' ') : 'other'}</td>
                  <td>{item.createdAt ? new Date(item.createdAt).toLocaleString() : 'Unavailable'}</td>
                  <td>{item.readAt ? 'Read' : <button type="button" className="admin-notification-mark-read" disabled={busyId === item._id} onClick={() => void markNotificationRead(item._id)}>{busyId === item._id ? 'Saving...' : 'Mark read'}</button>}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
          {module === 'blocked' && (
            <table className="admin-module__table">
              <thead><tr><th>Account</th><th>Type</th><th>Reason</th><th>Blocked</th><th>Action</th></tr></thead>
              <tbody>{items.map((item) => (
                <tr key={`${item.accountType}-${item._id}`}>
                  <td>{item.name || 'Name unavailable'}<br />{item.email || 'Email unavailable'}</td>
                  <td>{item.accountType}</td><td>{item.blockReason || 'No reason provided'}</td>
                  <td>{item.blockedAt ? new Date(item.blockedAt).toLocaleString() : 'Unavailable'}</td>
                  <td><button type="button" className="admin-module__button" disabled={busyId === item._id} onClick={() => void unblock(item)}>{busyId === item._id ? 'Saving...' : 'Unblock'}</button></td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </div>
      )}
    </section>
  )
}
