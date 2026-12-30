import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import freelancerWorkspaceApi from '../../services/freelancerWorkspaceApi.js'
import { createContractApi } from '../../services/contractApi.js'
import TabNavigation from '../../components/freelancer/TabNavigation.jsx'
import './FreelancerPages.css'

const rupees = (paise) => `₹${(Number(paise || 0) / 100).toLocaleString('en-IN')}`

export default function MyProjects() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [projects, setProjects] = useState([])
  const [tasks, setTasks] = useState([])
  const [selected, setSelected] = useState(null)
  const tab = searchParams.get('tab') === 'completed' ? 'completed' : 'active'
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([
      freelancerWorkspaceApi.get('/contracts'),
      freelancerWorkspaceApi.get('/tasks'),
    ]).then(([contractResult, taskResult]) => {
      if (!active) return
      setProjects(contractResult.data.contracts || [])
      setTasks(taskResult.data.tasks || [])
    })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Projects could not be loaded.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])
  const completed = tab === 'completed'
  const records = projects.filter((item) => completed ? item.status === 'completed' : item.status !== 'completed' && item.status !== 'cancelled')
  function chooseTab(next) {
    setSearchParams({ tab: next }, { replace: true })
  }
  async function acceptPlan(contractId) {
    setBusyId(contractId)
    setError('')
    setNotice('')
    try {
      const { data } = await createContractApi('freelancer').post(`/${contractId}/accept`)
      if (!data?.success) throw new Error(data?.message || 'The milestone plan could not be accepted.')
      const { data: refreshed } = await freelancerWorkspaceApi.get('/contracts')
      setProjects(refreshed.contracts || [])
      setNotice('Milestone plan accepted. You can now begin work.')
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'The milestone plan could not be accepted.')
    } finally {
      setBusyId('')
    }
  }

  return <section className="fh-page fh-section">
    <TabNavigation
      ariaLabel="Project status"
      activeId={tab}
      onChange={chooseTab}
      items={[
        { id: 'active', label: 'Active Projects' },
        { id: 'completed', label: 'Completed Projects' },
      ]}
    />
    {error && <p className="fh-error" role="alert">{error}</p>}
    {notice && <p className="fh-success" role="status">{notice}</p>}
    {loading ? <p role="status">Loading your projects…</p> : <div className="fh-project-grid">
      {records.map((item) => <article className="fh-card fh-project-card" key={item._id}>
        <div className="fh-project-card__top"><h2>{item.project?.title || 'Project contract'}</h2><span className="fh-status">{String(item.status).replaceAll('_', ' ')}</span></div>
        <p>Client: {item.client?.name || 'Client'} · Agreed amount: {rupees(item.totalAmountPaise)}</p>
        <p>Deadline: {item.project?.deadline ? new Date(item.project.deadline).toLocaleDateString() : 'Not specified'}</p>
        <p>Start date: {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '—'}</p>
        <div className="fh-project-progress"><span>Progress</span><progress max="100" value={item.milestones?.length ? Math.round((item.milestones.filter((milestone) => milestone.status === 'approved' || milestone.status === 'paid').length / item.milestones.length) * 100) : 0} /></div>
        <p className="fh-muted">Tasks, milestone submissions and payment confirmations are managed under Earnings &amp; Payments.</p>
        <div className="fh-inline-actions">
          <Link className="fh-button fh-button--secondary" to={`/freelancer/messages?conversation=${item.conversation}`}>Message Client</Link>
          <button type="button" className="fh-button" onClick={() => setSelected(item)}>View Details</button>
          {item.status === 'awaiting_freelancer' && <button type="button" className="fh-button" disabled={busyId === item._id} onClick={() => void acceptPlan(item._id)}>{busyId === item._id ? 'Accepting…' : 'Accept Milestone Plan'}</button>}
        </div>
      </article>)}
      {!records.length && <p className="fh-empty">No {completed ? 'completed' : 'active'} projects yet.</p>}
    </div>}
    {selected && <div className="fh-modal-backdrop" role="presentation"><section className="fh-modal fh-page" role="dialog" aria-modal="true" aria-labelledby="fh-project-details-title">
      <button type="button" className="fh-modal-close" onClick={() => setSelected(null)} aria-label="Close project details">×</button>
      <h2 id="fh-project-details-title">{selected.project?.title || 'Project contract'}</h2>
      <p>{selected.project?.description || 'No project description is available.'}</p>
      <p>Client: {selected.client?.name || 'Client'} · Contract amount: {rupees(selected.totalAmountPaise)}</p>
      <p>Start date: {selected.createdAt ? new Date(selected.createdAt).toLocaleDateString() : '—'} · Deadline: {selected.project?.deadline ? new Date(selected.project.deadline).toLocaleDateString() : 'Not specified'}</p>
      <h3>Milestones</h3>
      {(selected.milestones || []).map((milestone, index) => <p key={milestone._id}>Milestone {index + 1}: {milestone.title} · {rupees(milestone.amountPaise)} · {milestone.status.replaceAll('_', ' ')}</p>)}
      <h3>Assigned tasks</h3>
      {tasks.filter((task) => String(task.contract?._id || task.contract) === String(selected._id)).map((task) => <p key={task._id}>{task.title} · {task.status.replaceAll('_', ' ')}</p>)}
      {!tasks.some((task) => String(task.contract?._id || task.contract) === String(selected._id)) && <p>No tasks assigned yet.</p>}
      <div className="fh-inline-actions"><Link className="fh-button fh-button--secondary" to={`/freelancer/messages?conversation=${selected.conversation}`}>Message Client</Link><Link className="fh-button" to="/freelancer/earnings?tab=milestones">View Earnings &amp; Payments</Link></div>
    </section></div>}
  </section>
}
