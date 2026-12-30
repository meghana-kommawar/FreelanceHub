import { useEffect, useState } from 'react'
import { createContractApi } from '../../services/contractApi.js'
import clientPortalApi from '../../services/clientPortalApi.js'

export default function ClientReviewsPage() {
  const [contracts, setContracts] = useState([])
  const [reviews, setReviews] = useState([])
  const [target, setTarget] = useState(null)
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function load() {
    setLoading(true)
    try {
      const [contractsResponse, reviewsResponse] = await Promise.all([
        clientPortalApi.get('/workspace/contracts'),
        clientPortalApi.get('/workspace/reviews'),
      ])
      setContracts(contractsResponse.data.contracts || [])
      setReviews(reviewsResponse.data.reviews || [])
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Reviews could not be loaded.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => { void load() })
    return () => window.cancelAnimationFrame(frame)
  }, [])

  async function submitReview(event) {
    event.preventDefault()
    if (!target) return
    setBusy(true)
    setError('')
    try {
      const { data } = await createContractApi('client').post(`/${target._id}/reviews`, { rating, comment })
      if (data?.success !== true) throw new Error(data?.message || 'Review could not be submitted.')
      setTarget(null)
      setComment('')
      setRating(5)
      setNotice('Your review was saved and the freelancer rating updated.')
      await load()
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Review could not be submitted.')
    } finally {
      setBusy(false)
    }
  }

  const reviewedContracts = new Set(reviews.map((review) => String(review.contractId || review.contract?._id || review.contract)))
  const eligible = contracts.filter((contract) => {
    if (reviewedContracts.has(String(contract._id))) return false
    const finalMilestone = contract.milestones?.[contract.milestones.length - 1]
    const submittedForReview = ['submitted', 'approved', 'payment_sent', 'paid'].includes(finalMilestone?.status)
    return contract.status === 'completed' || submittedForReview
  })

  return (
    <section>
      <header className="portal-page-heading"><p className="portal-eyebrow">CLIENT FEEDBACK</p><h1>Ratings & Reviews</h1><p>Share feedback on completed work and revisit reviews you have submitted.</p></header>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {notice && <p className="portal-success" role="status">{notice}</p>}
      {loading ? <p className="portal-loading" role="status">Loading reviews...</p> : (
        <>
          <article className="portal-panel">
            <h2>Completed projects awaiting a review</h2>
            {eligible.map((contract) => <div className="client-review-row" key={contract._id}>
              <span><strong>{contract.project?.title || 'Project'}</strong><small>{contract.freelancer?.name || 'Freelancer'}</small></span>
              <button type="button" className="portal-action" onClick={() => setTarget(contract)}>Rate Freelancer</button>
            </div>)}
            {!eligible.length && <p className="portal-empty">No completed projects are waiting for a review.</p>}
          </article>
          <article className="portal-panel client-reviews-list">
            <h2>Previously submitted reviews</h2>
            {reviews.map((review) => <div className="client-review-row" key={review._id}>
              <span><strong>{review.projectTitle}</strong><small>{review.freelancerName} · {new Date(review.createdAt).toLocaleDateString()}</small><p>{review.comment}</p></span>
              <strong className="client-review-stars" aria-label={`${review.rating} out of 5 stars`}>{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</strong>
            </div>)}
            {!reviews.length && <p className="portal-empty">You have not submitted any reviews yet.</p>}
          </article>
        </>
      )}
      {target && <div className="client-modal-backdrop" role="presentation"><form className="client-confirm-modal client-review-modal" onSubmit={submitReview}>
        <button type="button" className="client-modal-close" aria-label="Close review form" onClick={() => setTarget(null)}>×</button>
        <h2>Rate {target.freelancer?.name || 'Freelancer'}</h2><p>{target.project?.title || 'Completed project'}</p>
        <fieldset className="client-star-rating"><legend>Choose a rating</legend>{[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" aria-label={`${value} star${value === 1 ? '' : 's'}`} aria-pressed={rating === value} onClick={() => setRating(value)}>{value <= rating ? '★' : '☆'}</button>)}</fieldset>
        <label className="client-field">Your review<textarea minLength={5} maxLength={2000} value={comment} onChange={(event) => setComment(event.target.value)} required /></label>
        <div className="portal-action-row"><button type="button" className="portal-action--secondary" onClick={() => setTarget(null)}>Cancel</button><button type="submit" className="portal-action" disabled={busy}>{busy ? 'Submitting...' : 'Submit Review'}</button></div>
      </form></div>}
    </section>
  )
}
