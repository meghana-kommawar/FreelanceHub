import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Search } from 'lucide-react'
import freelancerWorkspaceApi from '../../services/freelancerWorkspaceApi.js'
import { createContractApi } from '../../services/contractApi.js'
import TabNavigation from '../../components/freelancer/TabNavigation.jsx'
import './FreelancerPages.css'

const money = (paise) => `₹${(Number(paise || 0) / 100).toLocaleString('en-IN')}`

export default function EarningsPayments() {
  const [params, setParams] = useSearchParams()
  const [tab, setTab] = useState(['tasks', 'milestones', 'history'].includes(params.get('tab')) ? params.get('tab') : 'tasks')
  const [contracts, setContracts] = useState([])
  const [tasks, setTasks] = useState([])
  const [transactions, setTransactions] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [transactionSearch, setTransactionSearch] = useState('')
  const [transactionStatus, setTransactionStatus] = useState('')
  const [transactionProject, setTransactionProject] = useState('')
  const [selectedTransaction, setSelectedTransaction] = useState(null)
  const [milestoneSubmissionNotes, setMilestoneSubmissionNotes] = useState({})

  async function load() {
    const [contractResult, taskResult, transactionResult] = await Promise.all([
      freelancerWorkspaceApi.get('/contracts'),
      freelancerWorkspaceApi.get('/tasks'),
      createContractApi('freelancer').get('/payments/history'),
    ])
    setContracts(contractResult.data.contracts || [])
    setTasks(taskResult.data.tasks || [])
    setTransactions(transactionResult.data.transactions || [])
    if (!selectedId && contractResult.data.contracts?.length) setSelectedId(String(contractResult.data.contracts[0]._id))
  }
  useEffect(() => {
    let active = true
    Promise.all([
      freelancerWorkspaceApi.get('/contracts'),
      freelancerWorkspaceApi.get('/tasks'),
      createContractApi('freelancer').get('/payments/history'),
    ]).then(([contractResult, taskResult, transactionResult]) => {
      if (!active) return
      setContracts(contractResult.data.contracts || [])
      setTasks(taskResult.data.tasks || [])
      setTransactions(transactionResult.data.transactions || [])
      if (contractResult.data.contracts?.length) setSelectedId(String(contractResult.data.contracts[0]._id))
    }).catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Payment information could not be loaded.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])
  useEffect(() => { setParams({ tab }, { replace: true }) }, [tab, setParams])

  const contract = contracts.find((item) => String(item._id) === selectedId)
  const associatedTasks = tasks.filter((task) => String(task.contract?._id || task.contract) === selectedId || String(task.project?._id || task.project) === String(contract?.project?._id || contract?.project))
  const received = useMemo(() => (contract?.milestones || []).filter((item) => item.paymentStatus === 'paid').reduce((sum, item) => sum + Number(item.amountPaise || 0), 0), [contract])
  const total = Number(contract?.totalAmountPaise || 0)
  const selectedTransactions = transactions.filter((item) =>
    (!transactionProject || String(item.project?._id || item.project) === transactionProject) &&
    (!transactionStatus || item.status === transactionStatus) &&
    (!transactionSearch || `${item.reference} ${item.project?.title} ${item.client?.name} ${item.milestoneTitle}`.toLowerCase().includes(transactionSearch.toLowerCase())) &&
    (!selectedId || String(item.contract?._id || item.contract) === selectedId))

  async function updateTask(task, action) {
    setBusy(true); setError(''); setNotice('')
    try {
      const { data } = await freelancerWorkspaceApi.patch(`/tasks/${task._id}`, { action, submissionNote: task.submissionDraft || '' })
      if (!data?.success) throw new Error(data?.message || 'Task could not be updated.')
      await load()
      setNotice(action === 'start' ? 'Task started.' : 'Work submitted to the client.')
    } catch (requestError) { setError(requestError.response?.data?.message || requestError.message || 'Task could not be updated.') }
    finally { setBusy(false) }
  }

  async function paymentAction(contractItem, milestone, action) {
    if (action === 'confirm' && !window.confirm('Have you checked your bank account and received this payment?')) return
    let reason = ''
    if (action === 'dispute') {
      reason = window.prompt('Please explain why this payment was not received (at least 10 characters).') || ''
      if (reason.trim().length < 10) return
    }
    setBusy(true); setError(''); setNotice('')
    try {
      const url = action === 'confirm'
        ? `/${contractItem._id}/milestones/${milestone._id}/payment-confirmed`
        : `/${contractItem._id}/milestones/${milestone._id}/dispute`
      const { data } = await createContractApi('freelancer').post(url, action === 'dispute' ? { reason } : {})
      if (!data?.success) throw new Error(data?.message || 'Payment status could not be updated.')
      await load()
      setNotice(action === 'confirm' ? 'Payment receipt confirmed.' : 'Payment dispute submitted for review.')
    } catch (requestError) { setError(requestError.response?.data?.message || requestError.message || 'Payment status could not be updated.') }
    finally { setBusy(false) }
  }

  async function submitMilestone(contractItem, milestone, isFinalMilestone) {
    const note = milestoneSubmissionNotes[String(milestone._id)] || ''
    if (note.trim().length < 5) {
      setError('Enter at least 5 characters describing the completed work.')
      return
    }
    setBusy(true); setError(''); setNotice('')
    try {
      const { data } = await createContractApi('freelancer').post(
        `/${contractItem._id}/milestones/${milestone._id}/submit`,
        { note: note.trim() },
      )
      if (!data?.success) throw new Error(data?.message || 'Completed work could not be submitted.')
      setMilestoneSubmissionNotes((current) => ({ ...current, [String(milestone._id)]: '' }))
      await load()
      setNotice(isFinalMilestone
        ? 'Completed project submitted to the client for review.'
        : 'Milestone work submitted to the client for review.')
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Completed work could not be submitted.')
    } finally { setBusy(false) }
  }

  return <section className="fh-page fh-section">
    <div className="fh-project-select"><label><span>Select Project</span><select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}><option value="">All projects</option>{contracts.map((item) => <option key={item._id} value={item._id}>{item.project?.title || 'Project contract'}</option>)}</select></label><span>Client: {contract?.client?.name || 'Client'}</span></div>
    <div className="fh-earnings-summary">
      <article className="fh-card"><span>Total Contract Amount</span><strong>{contract ? money(total) : '—'}</strong></article>
      <article className="fh-card"><span>Earnings Received</span><strong>{contract ? money(received) : '—'}</strong></article>
      <article className="fh-card"><span>Remaining Amount</span><strong>{contract ? money(Math.max(total - received, 0)) : '—'}</strong></article>
    </div>
    <TabNavigation
      ariaLabel="Earnings sections"
      activeId={tab}
      onChange={setTab}
      items={[
        { id: 'tasks', label: 'Tasks & Progress' },
        { id: 'milestones', label: 'Milestone Payments' },
        { id: 'history', label: 'Transaction History' },
      ]}
    />
    {error && <p className="fh-error" role="alert">{error}</p>}{notice && <p className="fh-success" role="status">{notice}</p>}
    {loading ? <p role="status">Loading payments…</p> : tab === 'tasks' ? <div className="fh-project-grid">
      {associatedTasks.map((task) => {
        const milestone = contract?.milestones?.find((item) => String(item._id) === String(task.milestoneId))
        return <article className="fh-card fh-task-card" key={task._id}>
          <h2>{task.title}</h2><p>{task.project?.title} · {task.status?.replaceAll('_', ' ')}</p><p>{task.description}</p>
          <p>Due {task.deadline ? new Date(task.deadline).toLocaleDateString() : 'No deadline'} · {task.priority} priority{milestone ? ` · ${milestone.title}` : ''}</p>
          {task.reviewNote && <p><strong>Client feedback:</strong> {task.reviewNote}</p>}
          {task.submissionNote && <p><strong>Submitted work:</strong> {task.submissionNote}</p>}
          {['todo', 'changes_requested'].includes(task.status) && <button className="fh-button fh-button--secondary" type="button" disabled={busy} onClick={() => void updateTask(task, 'start')}>Start work</button>}
          {['in_progress', 'changes_requested'].includes(task.status) && <div className="fh-task-submit">
            <label>Work submission notes<textarea maxLength={2000} value={task.submissionDraft || ''} onChange={(event) => setTasks((current) => current.map((item) => item._id === task._id ? { ...item, submissionDraft: event.target.value } : item))} /></label>
            <button className="fh-button" type="button" disabled={busy || (task.submissionDraft || '').trim().length < 5} onClick={() => void updateTask(task, 'submit')}>Submit completed work</button>
          </div>}
        </article>
      })}
      {!associatedTasks.length && <p className="fh-empty">No tasks assigned to this project.</p>}
    </div> : tab === 'milestones' ? <div>
      {contract?.milestones?.length === 3 && contract.milestones.every((item) => item.paymentStatus === 'paid') && <p className="fh-success">All Payments Received Successfully.</p>}
      <div className="fh-milestone-grid">{(contract?.milestones || []).map((milestone, index) => {
        const status = milestone.paymentStatus || 'locked'
        const isFinalMilestone = index === (contract?.milestones?.length || 0) - 1
        return <article className="fh-card fh-milestone-card" key={milestone._id}>
          <h2>{milestone.title || `Milestone ${index + 1}`}</h2><p>Milestone {index + 1} · {[30, 40, 30][index] || 0}%</p><strong>{money(milestone.amountPaise)}</strong>
          <p>Work status: {String(milestone.status).replaceAll('_', ' ')}</p><span className={`fh-status fh-status--${status}`}>{String(status).replaceAll('_', ' ')}</span>
          {milestone.status === 'submitted' && milestone.submissionNote && <p><strong>Submitted work:</strong> {milestone.submissionNote}</p>}
          {milestone.status === 'in_progress' && <div className="fh-task-submit">
            <label>{isFinalMilestone ? 'Project completion summary' : 'Milestone completion summary'}<textarea maxLength={2000} value={milestoneSubmissionNotes[String(milestone._id)] || ''} onChange={(event) => setMilestoneSubmissionNotes((current) => ({ ...current, [String(milestone._id)]: event.target.value }))} placeholder={isFinalMilestone ? 'Summarize the completed project and include key deliverables...' : 'Summarize the completed milestone deliverables...'} /></label>
            <button className="fh-button" type="button" disabled={busy || (milestoneSubmissionNotes[String(milestone._id)] || '').trim().length < 5} onClick={() => void submitMilestone(contract, milestone, isFinalMilestone)}>{busy ? 'Submitting...' : isFinalMilestone ? 'Submit Completed Project' : 'Submit Milestone Work'}</button>
          </div>}
          {status === 'pending_confirmation' && <div className="fh-payment-confirmation"><h3>Payment Confirmation Required</h3><p>Client: {contract.client?.name || 'Client'} · Project: {contract.project?.title || 'Project'}</p><p>Milestone {index + 1} · Amount: {money(milestone.amountPaise)}</p><p>Reference: {milestone.paymentReference || 'Not provided'} · Submitted: {milestone.updatedAt ? new Date(milestone.updatedAt).toLocaleDateString() : '—'}</p>{milestone.paymentScreenshotUrl && <a href={milestone.paymentScreenshotUrl} target="_blank" rel="noreferrer">View payment screenshot</a>}<div className="fh-inline-actions"><button className="fh-button" type="button" disabled={busy} onClick={() => void paymentAction(contract, milestone, 'confirm')}>Confirm Payment Received</button><button className="fh-button fh-button--secondary" type="button" disabled={busy} onClick={() => void paymentAction(contract, milestone, 'dispute')}>Payment Not Received</button></div></div>}
          {status === 'disputed' && <Link to="/freelancer/reviews-complaints?tab=complaints">Raise a complaint about this payment</Link>}
        </article>
      })}</div>
      {!contract && <p className="fh-empty">Select a project with an active contract to view its milestones.</p>}
    </div> : <><div className="fh-transaction-filters">
      <label className="fh-transaction-search">
        <span className="fh-transaction-search__sr-only">Search transactions</span>
        <Search size={17} aria-hidden="true" />
        <input type="search" value={transactionSearch} onChange={(event) => setTransactionSearch(event.target.value)} placeholder="Search by reference, client or project..." aria-label="Search transactions" />
      </label>
      <label className="fh-transaction-select"><span>Project</span><select value={transactionProject} onChange={(event) => setTransactionProject(event.target.value)}><option value="">All projects</option>{contracts.map((item) => <option key={item._id} value={item.project?._id || item.project}>{item.project?.title || 'Project'}</option>)}</select></label>
      <label className="fh-transaction-select"><span>Payment status</span><select value={transactionStatus} onChange={(event) => setTransactionStatus(event.target.value)}><option value="">All statuses</option><option value="paid">Paid</option><option value="pending_confirmation">Pending confirmation</option><option value="disputed">Disputed</option></select></label>
    </div><div className="fh-table-wrap"><table className="fh-table">
      <thead><tr><th>Transaction Reference</th><th>Client Name</th><th>Project</th><th>Milestone</th><th>Amount</th><th>Date</th><th>Status</th><th>Details</th></tr></thead>
      <tbody>{selectedTransactions.map((item) => <tr key={item._id}><td>{item.reference}</td><td>{item.client?.name || 'Client'}</td><td>{item.project?.title || 'Project'}</td><td>{item.milestoneTitle || 'Milestone'}</td><td>{money(item.amountPaise)}</td><td>{new Date(item.createdAt).toLocaleDateString()}</td><td>{item.status}</td><td><button type="button" className="fh-button--link" onClick={() => setSelectedTransaction(item)}>View Details</button></td></tr>)}</tbody>
      {!selectedTransactions.length && <tbody><tr><td colSpan="6">No transactions found.</td></tr></tbody>}
    </table></div>{selectedTransaction && <div className="fh-modal-backdrop" role="presentation"><section className="fh-modal fh-page" role="dialog" aria-modal="true" aria-labelledby="fh-transaction-title"><button type="button" className="fh-modal-close" onClick={() => setSelectedTransaction(null)} aria-label="Close transaction">×</button><h2 id="fh-transaction-title">Transaction Details</h2><p>Reference: {selectedTransaction.reference}</p><p>Client: {selectedTransaction.client?.name || 'Client'} · Project: {selectedTransaction.project?.title || 'Project'}</p><p>{selectedTransaction.milestoneTitle} · {money(selectedTransaction.amountPaise)} · {selectedTransaction.status}</p><p>{new Date(selectedTransaction.createdAt).toLocaleString()}</p>{selectedTransaction.note && <p>{selectedTransaction.note}</p>}</section></div>}</>}
  </section>
}
