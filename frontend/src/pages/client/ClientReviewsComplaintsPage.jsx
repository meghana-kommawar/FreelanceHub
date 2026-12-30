import { useSearchParams } from 'react-router-dom'
import ClientComplaintsPage from './ClientComplaintsPage.jsx'
import ClientReviewsPage from './ClientReviewsPage.jsx'

const tabs = [
  ['reviews', 'Ratings & Reviews'],
  ['complaints', 'Complaints & Reports'],
]

export default function ClientReviewsComplaintsPage() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'complaints' ? 'complaints' : 'reviews'

  function chooseTab(nextTab) {
    const updated = new URLSearchParams(params)
    updated.set('tab', nextTab)
    setParams(updated)
  }

  return (
    <section>
      <div className="client-tabs" role="tablist" aria-label="Reviews and complaints">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            className={tab === key ? 'is-selected' : ''}
            onClick={() => chooseTab(key)}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'reviews' ? <ClientReviewsPage /> : <ClientComplaintsPage />}
    </section>
  )
}
