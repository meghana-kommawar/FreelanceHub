import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'

function NotFound() {
  return (
    <main className="placeholder-page not-found-page" id="main-content">
      <p className="eyebrow">404 · Page not found</p>
      <h1>This page seems to have wandered off.</h1>
      <p>
        The link may be incorrect, or the page may have moved. Let’s get you
        back on track.
      </p>
      <Link className="button button--primary" to="/">
        <ArrowLeft aria-hidden="true" size={18} />
        Back to Home
      </Link>
    </main>
  )
}

export default NotFound