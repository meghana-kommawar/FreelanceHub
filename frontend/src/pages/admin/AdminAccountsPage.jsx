import { useEffect, useMemo, useState } from 'react'
import { BriefcaseBusiness, Eye, RefreshCw, Search, Users, X } from 'lucide-react'
import adminApi from '../../services/adminApi.js'
import './AdminModulePage.css'

function statusFor(account) {
  if (account.isBlocked) return 'blocked'
  if (!account.emailVerified) return 'unverified'
  return account.approvalStatus || 'pending'
}

function displayDate(value) {
  if (!value) return 'Unavailable'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Unavailable' : date.toLocaleDateString()
}

export default function AdminAccountsPage({ type }) {
  const isClient = type === 'clients'
  const title = isClient ? 'Manage Clients' : 'Manage Freelancers'
  const [accounts, setAccounts] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [selected, setSelected] = useState(null)
  const [reloadId, setReloadId] = useState(0)
  const [busyId, setBusyId] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ total: 0, totalPages: 0 })

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    async function load() {
      setLoading(true)
      setError('')
      try {
        const { data } = await adminApi.get(`/accounts/${type}`, {
          params: { page, limit: 50, status: statusFilter, q: search.trim() },
          signal: controller.signal,
        })
        if (data?.success !== true || !Array.isArray(data.accounts)) {
          throw new Error('The account API returned an unexpected response.')
        }
        if (active) {
          setAccounts(data.accounts)
          setPagination(data.pagination || { total: data.accounts.length, totalPages: 1 })
        }
      } catch (requestError) {
        if (!active || requestError.code === 'ERR_CANCELED') return
        setError(requestError.response?.data?.message || requestError.message || `${title} could not be loaded.`)
        setAccounts([])
      } finally {
        if (active) {
          setLoading(false)
          setRefreshing(false)
        }
      }
    }
    void load()
    return () => {
      active = false
      controller.abort()
    }
  }, [type, reloadId, title, page, statusFilter, search])

  const filtered = useMemo(() => accounts.filter((account) => {
    const normalized = search.trim().toLowerCase()
    const skills = Array.isArray(account.skills) ? account.skills.join(' ') : account.skills || ''
    const matchesText = !normalized || [account.name, account.email, account.phone, skills]
      .some((value) => String(value || '').toLowerCase().includes(normalized))
    const matchesStatus = statusFilter === 'all' || statusFor(account) === statusFilter
    return matchesText && matchesStatus
  }), [accounts, search, statusFilter])

  function refresh() {
    setRefreshing(true)
    setReloadId((value) => value + 1)
  }

  async function toggleBlock(account) {
    const nextBlocked = !account.isBlocked
    const reason = nextBlocked ? window.prompt(`Why are you blocking ${account.name || 'this account'}?`, '') : ''
    if (nextBlocked && reason === null) return
    setBusyId(account._id)
    setError('')
    try {
      const { data } = await adminApi.patch(`/accounts/${type}/${account._id}/block`, {
        isBlocked: nextBlocked,
        reason: reason || '',
      })
      if (data?.success !== true) throw new Error(data?.message || 'Account access could not be updated.')
      refresh()
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Account access could not be updated.')
    } finally {
      setBusyId('')
    }
  }

  const Icon = isClient ? Users : BriefcaseBusiness

  return (
    <section className="admin-module">
      <header className="admin-module__heading">
        <div>
          <p className="admin-module__eyebrow">ADMINISTRATION / USER MANAGEMENT</p>
          <h2>{title}</h2>
        </div>
        <button type="button" className="admin-module__button" onClick={refresh} disabled={loading}>
          <RefreshCw size={16} className={refreshing ? 'is-spinning' : ''} /> Refresh
        </button>
      </header>

      {error && <div className="admin-module__alert" role="alert">{error}<button type="button" onClick={refresh}>Retry</button></div>}

      <div className="admin-module__toolbar">
        <label className="admin-module__search">
          <Search size={17} />
          <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} placeholder="Search name, email or skills" />
        </label>
        <select aria-label="Filter by account status" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1) }}>
          <option value="all">All statuses</option>
          <option value="approved">Approved</option>
          <option value="pending">Pending</option>
          <option value="rejected">Rejected</option>
          <option value="unverified">Unverified</option>
          <option value="blocked">Blocked</option>
        </select>
      </div>

      <div className="admin-module__table-scroll">
        <table className="admin-module__table">
          <thead>
            <tr>
              <th>Name</th><th>Email</th><th>{isClient ? 'Phone' : 'Skills'}</th><th>Email verification</th><th>Registered</th><th>Approval</th><th>Access</th><th>Details</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="8" className="admin-module__empty">Loading account records...</td></tr>
            ) : error ? (
              <tr><td colSpan="8" className="admin-module__empty">Account records are unavailable.</td></tr>
            ) : filtered.length ? filtered.map((account) => (
              <tr key={account._id}>
                <td>{account.name || 'Name unavailable'}</td>
                <td>{account.email || 'Email unavailable'}</td>
                <td>{isClient ? account.phone || 'Not provided' : Array.isArray(account.skills) ? account.skills.join(', ') : account.skills || 'Not provided'}</td>
                <td><span className={`admin-module__status ${account.emailVerified ? 'is-approved' : 'is-unverified'}`}>{account.emailVerified ? 'Verified' : 'Unverified'}</span></td>
                <td>{displayDate(account.createdAt)}</td>
                <td><span className={`admin-module__status is-${statusFor(account)}`}>{statusFor(account)}</span></td>
                <td><button type="button" className="admin-module__text-button" disabled={busyId === account._id} onClick={() => void toggleBlock(account)}>{busyId === account._id ? 'Saving...' : account.isBlocked ? 'Unblock' : 'Block'}</button></td>
                <td><button className="admin-module__icon-button" type="button" aria-label={`View ${account.name || 'account'} details`} onClick={() => setSelected(account)}><Eye size={17} /></button></td>
              </tr>
            )) : (
              <tr><td colSpan="8" className="admin-module__empty"><Icon size={28} /><p>No matching accounts found.</p></td></tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="admin-module__footnote">
        Showing {(page - 1) * 50 + (filtered.length ? 1 : 0)}-{(page - 1) * 50 + filtered.length} of {pagination.total} matching accounts.
      </p>
      <div className="admin-module__pagination">
        <button type="button" className="admin-module__button" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>Previous</button>
        <span>Page {page} of {Math.max(1, pagination.totalPages)}</span>
        <button type="button" className="admin-module__button" disabled={page >= pagination.totalPages || loading} onClick={() => setPage((value) => value + 1)}>Next</button>
      </div>

      {selected && (
        <div className="admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null) }}>
          <section className="admin-modal admin-module__details" role="dialog" aria-modal="true" aria-labelledby="account-details-title">
            <button type="button" className="admin-module__modal-close" aria-label="Close details" onClick={() => setSelected(null)}><X size={20} /></button>
            <span className="admin-module__details-icon"><Icon size={22} /></span>
            <h2 id="account-details-title">{selected.name || 'Account details'}</h2>
            <dl>
              <dt>Email address</dt><dd>{selected.email || 'Unavailable'}</dd>
              <dt>Email verification</dt><dd>{selected.emailVerified ? 'Verified' : 'Unverified'}</dd>
              <dt>Approval status</dt><dd>{statusFor(selected)}</dd>
              <dt>Account access</dt><dd>{selected.isBlocked ? `Blocked${selected.blockReason ? `: ${selected.blockReason}` : ''}` : 'Active'}</dd>
              <dt>Registered</dt><dd>{selected.createdAt ? new Date(selected.createdAt).toLocaleString() : 'Unavailable'}</dd>
              {isClient && <><dt>Phone</dt><dd>{selected.phone || 'Not provided'}</dd><dt>Projects</dt><dd>{selected.projectCount ?? 'Unavailable'}</dd></>}
              {!isClient && <>
                <dt>Skills</dt><dd>{Array.isArray(selected.skills) ? selected.skills.join(', ') : selected.skills || 'Not provided'}</dd>
                <dt>Professional title</dt><dd>{selected.professionalTitle || 'Not provided'}</dd>
                <dt>Professional summary</dt><dd>{selected.professionalSummary || 'Not provided'}</dd>
                <dt>Experience</dt><dd>{Number(selected.experienceYears || 0)} years</dd>
                <dt>Location</dt><dd>{selected.location || 'Not provided'}</dd>
                <dt>Hourly rate</dt><dd>{selected.hourlyRate == null ? 'Not provided' : `₹${Number(selected.hourlyRate).toLocaleString('en-IN')}/hour`}</dd>
                <dt>Availability</dt><dd>{selected.availability || 'Not provided'}</dd>
                <dt>LinkedIn</dt><dd>{selected.linkedinUrl ? <a href={selected.linkedinUrl} target="_blank" rel="noreferrer">Open LinkedIn profile</a> : 'Not provided'}</dd>
                <dt>GitHub</dt><dd>{selected.githubUrl ? <a href={selected.githubUrl} target="_blank" rel="noreferrer">Open GitHub profile</a> : 'Not provided'}</dd>
                <dt>Portfolio</dt><dd>{selected.portfolioUrl ? <a href={selected.portfolioUrl} target="_blank" rel="noreferrer">Open portfolio</a> : 'Not provided'}</dd>
                <dt>Work samples</dt><dd>{selected.workSamples?.length ? selected.workSamples.map((sample) => sample.title).join(', ') : 'None added'}</dd>
                <dt>Certifications</dt><dd>{selected.certifications?.length ? selected.certifications.map((certification) => certification.name).join(', ') : 'None added'}</dd>
              </>}
            </dl>
          </section>
        </div>
      )}
    </section>
  )
}
