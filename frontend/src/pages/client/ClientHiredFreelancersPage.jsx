import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import clientPortalApi from '../../services/clientPortalApi.js'
import FreelancerAvatar from '../../components/client/FreelancerAvatar.jsx'

function money(paise) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format((paise || 0) / 100)
}

export default function ClientHiredFreelancersPage() {
  const [params] = useSearchParams()
  const projectFilter = params.get('project') || ''
  const [contracts, setContracts] = useState([])
  const [tasks, setTasks] = useState([])
  const [selectedContract, setSelectedContract] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([
      clientPortalApi.get('/workspace/contracts'),
      clientPortalApi.get('/workspace/tasks'),
    ]).then(([contractResult, taskResult]) => {
      if (active) {
        setContracts(contractResult.data.contracts || [])
        setTasks(taskResult.data.tasks || [])
      }
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.message || 'Hired freelancer agreements could not be loaded.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])
  const visibleContracts = contracts.filter((contract) =>
    !projectFilter || String(contract.project?._id) === projectFilter
  )

  return (
    <section>
      <header className="portal-page-heading"><p className="portal-eyebrow">YOUR COLLABORATIONS</p><h1>Hired Freelancers</h1><p>View your active agreements, progress and payment status.</p></header>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {loading ? <p className="portal-loading" role="status">Loading hired freelancers...</p> : (
        <div className="client-hired-list">
          {visibleContracts.map((contract) => {
            const totalPaise = contract.totalAmountPaise || contract.milestones?.reduce((sum, item) => sum + item.amountPaise, 0) || 0
            const paidPaise = contract.milestones?.filter((item) => item.paymentStatus === 'paid' || item.status === 'paid').reduce((sum, item) => sum + item.amountPaise, 0) || 0
            const done = contract.milestones?.filter((item) => item.status === 'approved' || item.status === 'paid').length || 0
            const percent = contract.milestones?.length ? Math.round(done / contract.milestones.length * 100) : 0
            return (
              <article className="client-hired-card" key={contract._id}>
                <div className="client-hired-card__main">
                  <FreelancerAvatar freelancer={contract.freelancer} />
                  <div><h2>{contract.freelancer?.name || 'Freelancer'}</h2><p>{contract.project?.title || 'Project'} · {contract.status}</p></div>
                </div>
                <div className="client-hired-card__stats">
                  <span><small>Contract amount</small><strong>{money(totalPaise)}</strong></span>
                  <span><small>Paid</small><strong>{money(paidPaise)}</strong></span>
                  <span><small>Started</small><strong>{new Date(contract.createdAt).toLocaleDateString()}</strong></span>
                  <span><small>Progress</small><strong>{percent}%</strong></span>
                </div>
                <div className="client-progress-track" aria-label={`${percent}% progress`}><span style={{ width: `${percent}%` }} /></div>
                <div className="portal-action-row">
                  <Link className="portal-action" to={`/client/messages?conversation=${contract.conversation}`}>Message</Link>
                  <button type="button" className="portal-action--secondary" onClick={() => setSelectedContract(contract)}>View Details</button>
                </div>
              </article>
            )
          })}
          {!visibleContracts.length && <p className="portal-empty">{projectFilter ? 'No hired freelancers are associated with this project.' : <>No freelancer contracts yet. Review proposals in <Link to="/client/projects?tab=applications">Received Applications</Link>.</>}</p>}
        </div>
      )}
      {selectedContract && (
        <div className="client-modal-backdrop" role="presentation">
          <section className="client-confirm-modal client-hired-details-modal" role="dialog" aria-modal="true" aria-labelledby="hired-details-title">
            <button type="button" className="client-modal-close" aria-label="Close hired freelancer details" onClick={() => setSelectedContract(null)}>×</button>
            <h2 id="hired-details-title">{selectedContract.freelancer?.name || 'Freelancer'}</h2>
            <p>{selectedContract.project?.title || 'Project'} · {selectedContract.status}</p>
            <dl className="client-project-details">
              <div><dt>Contract amount</dt><dd>{money(selectedContract.totalAmountPaise)}</dd></div>
              <div><dt>Project deadline</dt><dd>{selectedContract.project?.deadline ? new Date(selectedContract.project.deadline).toLocaleDateString() : '—'}</dd></div>
              <div><dt>Paid</dt><dd>{money(selectedContract.milestones?.filter((item) => item.paymentStatus === 'paid' || item.status === 'paid').reduce((sum, item) => sum + item.amountPaise, 0) || 0)}</dd></div>
            </dl>
            <h3>Assigned Tasks</h3>
            {tasks.filter((task) => String(task.contract) === String(selectedContract._id)).map((task) => <p key={task._id}>{task.title} · {task.status.replaceAll('_', ' ')} · Due {new Date(task.deadline).toLocaleDateString()}</p>)}
            {!tasks.some((task) => String(task.contract) === String(selectedContract._id)) && <p>No tasks assigned yet.</p>}
            <h3>Milestone Progress</h3>
            <div className="client-milestone-grid">
              {selectedContract.milestones?.map((milestone, index) => (
                <div className="client-milestone-mini" key={milestone._id}>
                  <span>Milestone {index + 1}: {milestone.title}</span>
                  <span>{money(milestone.amountPaise)} · Work: {milestone.status} · Payment: {milestone.paymentStatus || 'Not tracked'}</span>
                  {milestone.submissionNote && <p>{milestone.submissionNote}</p>}
                </div>
              ))}
            </div>
            <Link className="portal-action--secondary" to={`/client/payments?contract=${selectedContract._id}&tab=milestones`}>View Payments</Link>
          </section>
        </div>
      )}
    </section>
  )
}
