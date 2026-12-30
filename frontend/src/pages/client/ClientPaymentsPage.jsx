import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import clientPortalApi from '../../services/clientPortalApi.js'
import { createContractApi } from '../../services/contractApi.js'

const tabs = [
  ['tasks', 'Tasks & Progress'],
  ['milestones', 'Milestone Payments'],
  ['history', 'Transaction History'],
]

function money(paise) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format((paise || 0) / 100)
}

function paymentLabel(status) {
  return ({
    locked: 'Locked',
    ready_to_pay: 'Ready to Pay',
    pending_confirmation: 'Pending Confirmation',
    paid: 'Paid',
    disputed: 'Disputed',
  })[status] || status || 'Not tracked'
}

export default function ClientPaymentsPage() {
  const [params, setParams] = useSearchParams()
  const tab = tabs.some(([key]) => key === params.get('tab')) ? params.get('tab') : 'tasks'
  const [contracts, setContracts] = useState([])
  const [tasks, setTasks] = useState([])
  const [transactions, setTransactions] = useState([])
  const [selectedContract, setSelectedContract] = useState('')
  const [contractFilter, setContractFilter] = useState(params.get('contract') || '')
  const [selectedProject, setSelectedProject] = useState(params.get('project') || '')
  const [selectedFreelancer, setSelectedFreelancer] = useState('')
  const [paymentTarget, setPaymentTarget] = useState(null)
  const [qrUrl, setQrUrl] = useState('')
  const [paymentForm, setPaymentForm] = useState({ reference: '', screenshotUrl: '', note: '' })
  const [taskForm, setTaskForm] = useState({ title: '', description: '', priority: 'medium', deadline: '', milestoneId: '' })
  const [taskModal, setTaskModal] = useState(false)
  const [reviewTarget, setReviewTarget] = useState(null)
  const [selectedTransaction, setSelectedTransaction] = useState(null)
  const [reviewNote, setReviewNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  function openTaskModal() {
    const activeContracts = contracts.filter((item) => item.status === 'active')
    const contract = activeContracts.find((item) => {
      const projectMatches = !projectFilterValue || String(item.project?._id) === projectFilterValue
      const contractMatches = !contractFilter || String(item._id) === contractFilter
      return projectMatches && contractMatches
    }) || activeContracts[0]
    if (!contract) return
    const milestone = contract.milestones?.find((item) => item.status === 'in_progress')
    setSelectedContract(String(contract._id))
    setTaskForm((current) => ({
      ...current,
      milestoneId: milestone ? String(milestone._id) : '',
    }))
    setTaskModal(true)
  }

  async function load() {
    setLoading(true)
    setError('')
    try {
      const [contractsResult, tasksResult, historyResult] = await Promise.all([
        clientPortalApi.get('/workspace/contracts'),
        clientPortalApi.get('/workspace/tasks'),
        createContractApi('client').get('/payments/history'),
      ])
      setContracts(contractsResult.data.contracts || [])
      setTasks(tasksResult.data.tasks || [])
      setTransactions(historyResult.data.transactions || [])
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Payment and task data could not be loaded.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => { void load() })
    return () => window.cancelAnimationFrame(frame)
  }, [])
  useEffect(() => () => { if (qrUrl) URL.revokeObjectURL(qrUrl) }, [qrUrl])

  const filteredContracts = useMemo(() => contracts.filter((contract) =>
    (!selectedProject || String(contract.project?._id) === selectedProject) &&
    (!contractFilter || String(contract._id) === contractFilter) &&
    (!selectedFreelancer || String(contract.freelancer?._id) === selectedFreelancer)
  ), [contracts, selectedProject, contractFilter, selectedFreelancer])
  const filteredContractIds = useMemo(
    () => new Set(filteredContracts.map((contract) => String(contract._id))),
    [filteredContracts],
  )
  const projectFilterValue = selectedProject || String(
    contracts.find((contract) => String(contract._id) === contractFilter)?.project?._id || '',
  )

  const totalContractPaise = filteredContracts.reduce((sum, contract) =>
    sum + (contract.totalAmountPaise || contract.milestones?.reduce((value, item) => value + item.amountPaise, 0) || 0), 0)
  const paidPaise = filteredContracts.reduce((sum, contract) =>
    sum + (contract.milestones?.filter((item) => item.paymentStatus === 'paid' || item.status === 'paid').reduce((value, item) => value + item.amountPaise, 0) || 0), 0)

  function chooseTab(next) {
    const updated = new URLSearchParams(params)
    updated.set('tab', next)
    setParams(updated)
  }

  async function openPayment(contract, milestone) {
    setError('')
    setNotice('')
    setBusy(true)
    try {
      const { data } = await createContractApi('client').get(
        `/${contract._id}/milestones/${milestone._id}/payment-qr`,
        { responseType: 'blob' },
      )
      if (qrUrl) URL.revokeObjectURL(qrUrl)
      setQrUrl(URL.createObjectURL(data))
      setPaymentTarget({ contract, milestone })
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'The freelancer payment QR could not be retrieved.')
    } finally {
      setBusy(false)
    }
  }

  async function submitPayment(event) {
    event.preventDefault()
    if (!paymentTarget) return
    setBusy(true)
    setError('')
    try {
      const { data } = await createContractApi('client').post(
        `/${paymentTarget.contract._id}/milestones/${paymentTarget.milestone._id}/payments`,
        paymentForm,
      )
      if (data?.success !== true) throw new Error(data?.message || 'Payment details could not be submitted.')
      setNotice(data.message || 'Payment details submitted for confirmation.')
      setPaymentForm({ reference: '', screenshotUrl: '', note: '' })
      setPaymentTarget(null)
      await load()
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Payment details could not be submitted.')
    } finally {
      setBusy(false)
    }
  }

  async function disputePayment(contract, milestone) {
    const reason = window.prompt('Briefly explain the payment dispute (at least 10 characters).')
    if (!reason) return
    setBusy(true)
    setError('')
    try {
      const { data } = await createContractApi('client').post(
        `/${contract._id}/milestones/${milestone._id}/dispute`,
        { reason },
      )
      if (data?.success !== true) throw new Error(data?.message || 'Dispute could not be submitted.')
      setNotice(data.message || 'Payment dispute submitted.')
      await load()
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Dispute could not be submitted.')
    } finally {
      setBusy(false)
    }
  }

  async function createTask(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const { data } = await clientPortalApi.post('/workspace/tasks', {
        ...taskForm,
        contractId: selectedContract,
      })
      if (data?.success !== true) throw new Error(data?.message || 'Task could not be assigned.')
      setNotice('Task assigned to the freelancer.')
      setTaskForm({ title: '', description: '', priority: 'medium', deadline: '', milestoneId: '' })
      setTaskModal(false)
      await load()
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Task could not be assigned.')
    } finally {
      setBusy(false)
    }
  }

  async function reviewTask(task, action) {
    const note = action === 'request_changes' ? reviewNote : ''
    setBusy(true)
    setError('')
    try {
      const { data } = await clientPortalApi.patch(`/workspace/tasks/${task._id}/review`, { action, reviewNote: note })
      if (data?.success !== true) throw new Error(data?.message || 'Task review could not be saved.')
      setReviewTarget(null)
      setReviewNote('')
      setNotice(action === 'approve' ? 'Task approved.' : 'Changes requested.')
      await load()
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Task review could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      <header className="portal-page-heading"><p className="portal-eyebrow">CONTRACTS & FINANCES</p><h1>Payments</h1><p>Track task delivery, milestone payments and submitted transaction records.</p></header>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {notice && <p className="portal-success" role="status">{notice}</p>}
      <div className="client-payment-filters">
        <label>Project<select value={projectFilterValue} onChange={(event) => {
          setSelectedProject(event.target.value)
          setContractFilter('')
          const updated = new URLSearchParams(params)
          if (event.target.value) updated.set('project', event.target.value)
          else updated.delete('project')
          updated.delete('contract')
          setParams(updated)
        }}><option value="">All projects</option>{[...new Map(contracts.map((item) => [item.project?._id, item.project])).values()].filter(Boolean).map((project) => <option key={project._id} value={project._id}>{project.title}</option>)}</select></label>
        <label>Hired Freelancer<select value={selectedFreelancer} onChange={(event) => setSelectedFreelancer(event.target.value)}><option value="">All freelancers</option>{[...new Map(contracts.map((item) => [item.freelancer?._id, item.freelancer])).values()].filter(Boolean).map((freelancer) => <option key={freelancer._id} value={freelancer._id}>{freelancer.name}</option>)}</select></label>
      </div>
      <div className="client-payment-summary">
        <article><span>Total Contract Amount</span><strong>{money(totalContractPaise)}</strong></article>
        <article><span>Total Paid</span><strong>{money(paidPaise)}</strong></article>
        <article><span>Remaining Amount</span><strong>{money(Math.max(0, totalContractPaise - paidPaise))}</strong></article>
      </div>
      <div className="client-tabs" role="tablist" aria-label="Payments and work">
        {tabs.map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? 'is-selected' : ''} onClick={() => chooseTab(key)}>{label}</button>)}
      </div>
      {loading ? <p className="portal-loading" role="status">Loading payments and tasks...</p> : (
        <>
          {tab === 'tasks' && (
            <>
              <div className="portal-action-row"><button type="button" className="portal-action" onClick={openTaskModal} disabled={!filteredContracts.some((item) => item.status === 'active')}>＋ Add Task</button></div>
              <div className="client-task-list">
                {tasks.filter((task) => filteredContractIds.has(String(task.contract))).map((task) => (
                  <article className="client-task-row" key={task._id}>
                    <div><h2>{task.title}</h2><p>{task.project?.title || 'Project'} · {task.freelancer?.name || 'Freelancer'}</p><small>{task.description}</small></div>
                    <div className="client-task-row__meta"><span className="portal-status">{task.status.replaceAll('_', ' ')}</span><span>{task.priority} priority</span><time>{new Date(task.deadline).toLocaleDateString()}</time></div>
                    {task.submissionNote && <p className="client-task-submission"><strong>Submitted work:</strong> {task.submissionNote}</p>}
                    {task.reviewNote && <p className="client-task-submission"><strong>Review note:</strong> {task.reviewNote}</p>}
                    {task.status === 'submitted' && <div className="portal-action-row"><button type="button" className="portal-action" disabled={busy} onClick={() => void reviewTask(task, 'approve')}>Approve Work</button><button type="button" className="portal-action--secondary" disabled={busy} onClick={() => { setReviewTarget(task); setReviewNote('') }}>Request Changes</button></div>}
                  </article>
                ))}
                {!tasks.length && <p className="portal-empty">No tasks assigned yet. Add a task to an active contract milestone.</p>}
              </div>
            </>
          )}

          {tab === 'milestones' && (
            <div className="client-contract-list">
              {filteredContracts.map((contract) => <article className="client-contract-panel" key={contract._id}>
                <header><div><h2>{contract.project?.title || 'Project'}</h2><p>{contract.freelancer?.name || 'Freelancer'} · Contract {contract.status}</p></div><strong>{money(contract.totalAmountPaise || contract.milestones?.reduce((sum, item) => sum + item.amountPaise, 0))}</strong></header>
                <div className="client-milestone-grid">
                  {contract.milestones?.map((milestone, index) => (
                    <article className={`client-milestone-card${milestone.paymentStatus === 'locked' ? ' is-locked' : ''}`} key={milestone._id}>
                      <span className="client-milestone-card__number">Milestone {index + 1} · {['30%', '40%', '30%'][index]}</span>
                      <h3>{milestone.title}</h3>
                      <strong>{money(milestone.amountPaise)}</strong>
                      <span>Work: {milestone.status.replaceAll('_', ' ')}</span>
                      <span>Payment: {paymentLabel(milestone.paymentStatus)}</span>
                      <div className="client-progress-track"><span style={{ width: milestone.status === 'approved' || milestone.paymentStatus === 'paid' ? '100%' : milestone.status === 'submitted' ? '70%' : milestone.status === 'in_progress' ? '35%' : '0%' }} /></div>
                      {milestone.submissionNote && <p>{milestone.submissionNote}</p>}
                      {milestone.status === 'submitted' && <button type="button" className="portal-action--secondary" disabled={busy} onClick={async () => {
                        setBusy(true)
                        try {
                          const { data } = await createContractApi('client').post(`/${contract._id}/milestones/${milestone._id}/approve`)
                          if (data?.success !== true) throw new Error(data?.message || 'Work approval failed.')
                          setNotice(data.message || 'Milestone work approved.')
                          await load()
                        } catch (requestError) {
                          setError(requestError.response?.data?.message || requestError.message || 'Work approval failed.')
                        } finally { setBusy(false) }
                      }}>Approve Work</button>}
                      {index === contract.milestones.length - 1 && ['submitted', 'approved', 'payment_sent', 'paid'].includes(milestone.status) && (
                        <Link className="portal-action" to="/client/reviews-complaints?tab=reviews">Rate Freelancer</Link>
                      )}
                      {milestone.paymentStatus === 'ready_to_pay' && (
                        contract.freelancer?.paymentQrUploadedAt
                          ? <button type="button" className="portal-action" disabled={busy} onClick={() => void openPayment(contract, milestone)}>Pay Now</button>
                          : <p className="client-payment-missing">The freelancer has not added payment details yet. <a href={`/client/messages?conversation=${contract.conversation}`}>Message Freelancer</a>.</p>
                      )}
                      {milestone.paymentStatus === 'pending_confirmation' && <button type="button" className="portal-danger" disabled={busy} onClick={() => void disputePayment(contract, milestone)}>Dispute Payment</button>}
                      {milestone.paymentStatus === 'disputed' && <p className="client-payment-missing">Payment is disputed. No further payment is available until resolved.</p>}
                    </article>
                  ))}
                </div>
                {contract.status === 'completed' && <p className="portal-success">All Payments Completed Successfully.</p>}
              </article>)}
              {!filteredContracts.length && <p className="portal-empty">No contracts match the selected filters.</p>}
            </div>
          )}

          {tab === 'history' && (
            <div className="portal-table-scroll"><table className="portal-table client-history-table"><thead><tr><th>Transaction reference</th><th>Project</th><th>Freelancer</th><th>Milestone</th><th>Amount</th><th>Date</th><th>Status</th><th /></tr></thead><tbody>
              {transactions.filter((transaction) => filteredContractIds.has(String(transaction.contract))).map((transaction) => {
                const contract = contracts.find((item) => String(item._id) === String(transaction.contract))
                const milestone = contract?.milestones?.find((item) => String(item._id) === String(transaction.milestoneId))
                return <tr key={transaction._id}><td>{transaction.reference}</td><td>{transaction.project?.title || 'Project'}</td><td>{transaction.freelancer?.name || 'Freelancer'}</td><td>{milestone?.title || 'Milestone'}</td><td>{money(transaction.amountPaise)}</td><td>{new Date(transaction.createdAt).toLocaleDateString()}</td><td><span className="portal-status">{paymentLabel(transaction.status)}</span></td><td><button type="button" className="portal-action--secondary" onClick={() => setSelectedTransaction(transaction)}>View Details</button></td></tr>
              })}
            </tbody></table>
              {!transactions.length && <p className="portal-empty">No payment transactions have been submitted.</p>}
            </div>
          )}
        </>
      )}

      {taskModal && <div className="client-modal-backdrop" role="presentation"><form className="client-confirm-modal client-task-modal" onSubmit={createTask}>
        <button type="button" className="client-modal-close" onClick={() => setTaskModal(false)} aria-label="Close task form">×</button>
        <h2>Assign a Task</h2>
        <label className="client-field">Contract<select value={selectedContract} onChange={(event) => { setSelectedContract(event.target.value); setTaskForm((current) => ({ ...current, milestoneId: '' })) }} required><option value="">Select an active contract</option>{contracts.filter((item) => item.status === 'active').map((item) => <option key={item._id} value={item._id}>{item.project?.title} · {item.freelancer?.name}</option>)}</select></label>
        <label className="client-field">Payment         Milestone<select value={taskForm.milestoneId} onChange={(event) => setTaskForm({ ...taskForm, milestoneId: event.target.value })} required><option value="">Select a milestone in progress</option>{contracts.find((item) => String(item._id) === selectedContract)?.milestones?.filter((item) => item.status === 'in_progress').map((item, index) => <option key={item._id} value={item._id}>Milestone {index + 1}: {item.title}</option>)}</select></label>
        <label className="client-field">Task title<input value={taskForm.title} onChange={(event) => setTaskForm({ ...taskForm, title: event.target.value })} minLength={3} maxLength={120} required /></label>
        <label className="client-field">Description<textarea value={taskForm.description} onChange={(event) => setTaskForm({ ...taskForm, description: event.target.value })} maxLength={2000} /></label>
        <div className="client-form-grid"><label className="client-field">Priority<select value={taskForm.priority} onChange={(event) => setTaskForm({ ...taskForm, priority: event.target.value })}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>        <label className="client-field">Deadline<input type="date" min={new Date(Date.now() + 86400000).toISOString().slice(0, 10)} value={taskForm.deadline} onChange={(event) => setTaskForm({ ...taskForm, deadline: event.target.value })} required /></label></div>
        <div className="portal-action-row"><button type="button" className="portal-action--secondary" onClick={() => setTaskModal(false)}>Cancel</button><button type="submit" className="portal-action" disabled={busy}>{busy ? 'Assigning...' : 'Assign Task'}</button></div>
      </form></div>}

      {reviewTarget && <div className="client-modal-backdrop" role="presentation"><section className="client-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="review-task-title"><button type="button" className="client-modal-close" aria-label="Close review" onClick={() => setReviewTarget(null)}>×</button><h2 id="review-task-title">Request changes</h2><p>{reviewTarget.title}</p><label className="client-field">What needs to change?<textarea minLength={5} maxLength={1000} value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} required /></label><div className="portal-action-row"><button className="portal-action--secondary" type="button" onClick={() => setReviewTarget(null)}>Cancel</button><button className="portal-action" type="button" disabled={busy || reviewNote.trim().length < 5} onClick={() => void reviewTask(reviewTarget, 'request_changes')}>Send Changes Request</button></div></section></div>}

      {paymentTarget && <div className="client-modal-backdrop" role="presentation"><section className="client-confirm-modal client-payment-modal" role="dialog" aria-modal="true" aria-labelledby="payment-title">
        <button type="button" className="client-modal-close" aria-label="Close payment" onClick={() => { setPaymentTarget(null); if (qrUrl) URL.revokeObjectURL(qrUrl); setQrUrl('') }}>×</button>
        <h2 id="payment-title">Pay Milestone</h2>
        <p>{paymentTarget.contract.freelancer?.name} · {paymentTarget.contract.project?.title}</p>
        <h3>{paymentTarget.milestone.title} · {money(paymentTarget.milestone.amountPaise)}</h3>
        {qrUrl && <img className="client-payment-qr" src={qrUrl} alt="Freelancer UPI payment QR code" />}
        <p className="client-payment-instruction">Scan using Google Pay, PhonePe, Paytm or another UPI app. Enter the exact amount and verify the payee before paying.</p>
        <form className="client-payment-form" onSubmit={submitPayment}>
          <label className="client-field">Transaction Reference / UTR<input value={paymentForm.reference} onChange={(event) => setPaymentForm({ ...paymentForm, reference: event.target.value })} minLength={6} maxLength={80} pattern="[A-Za-z0-9-]{6,80}" required /></label>
          <label className="client-field">Optional screenshot HTTPS link<input type="url" value={paymentForm.screenshotUrl} onChange={(event) => setPaymentForm({ ...paymentForm, screenshotUrl: event.target.value })} placeholder="https://..." /></label>
          <label className="client-field">Optional note<textarea maxLength={500} value={paymentForm.note} onChange={(event) => setPaymentForm({ ...paymentForm, note: event.target.value })} /></label>
          <p className="client-payment-disclaimer">FreelanceHub does not process or verify this external UPI payment. The freelancer must check their bank account and confirm receipt.</p>
          <div className="portal-action-row"><button type="button" className="portal-action--secondary" onClick={() => { setPaymentTarget(null); if (qrUrl) URL.revokeObjectURL(qrUrl); setQrUrl('') }}>Cancel</button><button type="submit" className="portal-action" disabled={busy}>{busy ? 'Submitting...' : 'I Have Paid'}</button></div>
        </form>
      </section></div>}
      {selectedTransaction && <div className="client-modal-backdrop" role="presentation"><section className="client-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="transaction-detail-title">
        <button type="button" className="client-modal-close" aria-label="Close transaction details" onClick={() => setSelectedTransaction(null)}>×</button>
        <h2 id="transaction-detail-title">Transaction Details</h2>
        <dl className="client-project-details">
          <div><dt>Reference</dt><dd>{selectedTransaction.reference}</dd></div>
          <div><dt>Status</dt><dd>{paymentLabel(selectedTransaction.status)}</dd></div>
          <div><dt>Amount</dt><dd>{money(selectedTransaction.amountPaise)}</dd></div>
          <div><dt>Submitted</dt><dd>{new Date(selectedTransaction.createdAt).toLocaleString()}</dd></div>
          <div><dt>Note</dt><dd>{selectedTransaction.note || '—'}</dd></div>
          {selectedTransaction.screenshotUrl && <div><dt>Payment screenshot</dt><dd><a href={selectedTransaction.screenshotUrl} target="_blank" rel="noreferrer">View attachment</a></dd></div>}
        </dl>
      </section></div>}
    </section>
  )
}
