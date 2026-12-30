import { AlertCircle } from 'lucide-react'
import './AdminModulePage.css'

const moduleDetails = {
  blocked: {
    title: 'Blocked Accounts',
    detail: 'Client and freelancer schemas do not expose an administrator block state, and admin routes do not provide block or unblock actions.',
  },
  complaints: {
    title: 'Complaints & Reports',
    detail: 'Client and freelancer complaint endpoints are scoped to the signed-in user. No administrator endpoint lists, filters, or updates complaints.',
  },
  feedback: {
    title: 'Feedback',
    detail: 'Reviews are exposed only through a freelancer-scoped contracts endpoint. There is no administrator endpoint for listing all website feedback or reviews.',
  },
  notifications: {
    title: 'Notifications',
    detail: 'Notification APIs return private client or freelancer notifications. No administrator notification endpoint or unread-count API exists.',
  },
}

export default function AdminUnavailablePage({ module }) {
  const info = moduleDetails[module]
  return (
    <section className="admin-module">
      <header className="admin-module__heading"><div><p className="admin-module__eyebrow">ADMINISTRATION / {module.toUpperCase()}</p><h2>{info.title}</h2><p>This feature needs administrator-scoped backend support.</p></div></header>
      <article className="admin-module__panel admin-module__unavailable-panel">
        <AlertCircle size={26} />
        <h3>Unavailable with the existing APIs</h3>
        <p>{info.detail}</p>
        <p>No data or actions are simulated here.</p>
      </article>
    </section>
  )
}
