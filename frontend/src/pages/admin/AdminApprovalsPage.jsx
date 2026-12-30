import { useEffect, useState } from 'react'
import { BadgeCheck, Check, ExternalLink, RefreshCw, X } from 'lucide-react'
import adminApi from '../../services/adminApi.js'
import './AdminModulePage.css'

function safeUrl(value) {
  if (!value) return ''
  try {
    const parsed = new URL(value)
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.href : ''
  } catch {
    return ''
  }
}

export default function AdminApprovalsPage({ pendingOnly = false, initialType = 'freelancers' }) {
  const [type, setType] = useState(initialType)
  const [accounts, setAccounts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [updating, setUpdating] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const status = pendingOnly ? 'pending' : 'all'
  const title = pendingOnly
    ? 'Pending Account Approvals'
    : type === 'clients'
      ? 'Client Verification'
      : 'Freelancer Verification'

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    async function load() {
      setLoading(true)
      setError('')
      try {
        const [queueResult, directoryResult] = await Promise.all([
          adminApi.get('/verification/accounts', {
            params: { type, status },
            signal: controller.signal,
          }),
          adminApi.get(`/accounts/${type}`, { signal: controller.signal }),
        ])
        if (queueResult.data?.success !== true || !Array.isArray(queueResult.data.accounts)) {
          throw new Error('The verification API returned an unexpected response.')
        }
        if (directoryResult.data?.success !== true || !Array.isArray(directoryResult.data.accounts)) {
          throw new Error('The account directory returned an unexpected response.')
        }
        const byId = new Map(directoryResult.data.accounts.map((account) => [String(account._id), account]))
        if (active) {
          setAccounts(queueResult.data.accounts.map((account) => ({
            ...byId.get(String(account._id)),
            ...account,
          })))
        }
      } catch (requestError) {
        if (requestError.code === 'ERR_CANCELED' || !active) return
        setError(requestError.response?.data?.message || requestError.message || 'Account verification data could not be loaded.')
        setAccounts([])
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => {
      active = false
      controller.abort()
    }
  }, [reloadKey, status, type])

  async function review(account, nextStatus) {
    setUpdating(String(account._id))
    setError('')
    setNotice('')
    try {
      const { data } = await adminApi.patch(
        `/verification/accounts/${type}/${account._id}`,
        { status: nextStatus },
      )
      if (data?.success !== true || data.account?.approvalStatus !== nextStatus) {
        throw new Error('The server did not confirm the requested approval change.')
      }
      setNotice(`${account.name || (type === 'clients' ? 'Client' : 'Freelancer')} was ${nextStatus}.`)
      setAccounts((current) => pendingOnly
        ? current.filter((entry) => entry._id !== account._id)
        : current.map((entry) => entry._id === account._id ? { ...entry, ...data.account } : entry))
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'The approval decision could not be saved.')
    } finally {
      setUpdating('')
    }
  }

  return (
    <section className="admin-module">
      <header className="admin-module__heading">
        <div>
          <p className="admin-module__eyebrow">ADMINISTRATION / TRUST & SAFETY</p>
          <h2>{title}</h2>
          <p>{pendingOnly
            ? 'Only email-verified applications awaiting a decision are shown.'
            : type === 'clients'
              ? 'Review verified client account details and approval decisions.'
              : 'Review verified freelancer application details and decisions.'}</p>
        </div>
        <button type="button" className="admin-module__button" onClick={() => setReloadKey((value) => value + 1)} disabled={loading}>
          <RefreshCw size={16} /> Refresh
        </button>
      </header>
      {pendingOnly && (
        <div className="admin-module__type-tabs" role="group" aria-label="Approval account type">
          <button type="button" className={type === 'freelancers' ? 'is-active' : ''} onClick={() => { setType('freelancers'); setAccounts([]); setNotice('') }}>Freelancers</button>
          <button type="button" className={type === 'clients' ? 'is-active' : ''} onClick={() => { setType('clients'); setAccounts([]); setNotice('') }}>Clients</button>
        </div>
      )}
      {error && <div className="admin-module__alert" role="alert">{error}<button type="button" onClick={() => setReloadKey((value) => value + 1)}>Retry</button></div>}
      {notice && <div className="admin-module__success" role="status">{notice}</div>}

      <div className="admin-module__table-scroll">
        <table className="admin-module__table">
          <thead><tr><th>Full Name / Email</th><th>Email Verification</th><th>Skills</th><th>LinkedIn</th><th>GitHub</th><th>Registered</th><th>Status</th><th>Decision</th></tr></thead>
          <tbody>
            {loading ? <tr><td colSpan="8" className="admin-module__empty">Loading applications...</td></tr>
              : accounts.length ? accounts.map((account) => {
                const linkedin = safeUrl(account.linkedinUrl)
                const github = safeUrl(account.githubUrl)
                const approvalStatus = account.approvalStatus || 'pending'
                return (
                  <tr key={account._id}>
                    <td><strong>{account.name || 'Unavailable'}</strong><br />{account.email ? <a href={`mailto:${account.email}`}>{account.email}</a> : 'Unavailable'}</td>
                    <td><span className={`admin-module__status ${account.emailVerified ? 'is-approved' : 'is-unverified'}`}>{account.emailVerified ? 'Verified' : 'Unverified'}</span></td>
                    <td>{Array.isArray(account.skills) ? account.skills.join(', ') : account.skills || 'Not provided'}</td>
                    <td>{linkedin ? <a href={linkedin} target="_blank" rel="noreferrer">Profile <ExternalLink size={12} /></a> : 'Not provided'}</td>
                    <td>{github ? <a href={github} target="_blank" rel="noreferrer">Profile <ExternalLink size={12} /></a> : 'Not provided'}</td>
                    <td>{account.createdAt ? new Date(account.createdAt).toLocaleDateString() : 'Unavailable'}</td>
                    <td><span className={`admin-module__status is-${approvalStatus}`}>{approvalStatus}</span></td>
                    <td>
                      {account.emailVerified && approvalStatus !== 'approved' ? (
                        <div className="admin-module__actions">
                          <button type="button" className="admin-module__decision is-approve" disabled={updating === String(account._id)} onClick={() => review(account, 'approved')}><Check size={14} />{updating === String(account._id) ? 'Saving' : 'Approve'}</button>
                          {approvalStatus !== 'rejected' && <button type="button" className="admin-module__decision is-reject" disabled={updating === String(account._id)} onClick={() => review(account, 'rejected')}><X size={14} />Reject</button>}
                        </div>
                      ) : approvalStatus === 'approved' ? 'No action' : 'Email verification required'}
                    </td>
                  </tr>
                )
              }) : <tr><td colSpan="8" className="admin-module__empty"><BadgeCheck size={28} /><p>{pendingOnly ? `No pending ${type} approvals.` : 'No verified freelancer records found.'}</p></td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  )
}
