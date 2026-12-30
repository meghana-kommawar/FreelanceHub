import { ArrowLeft, BriefcaseBusiness } from 'lucide-react'
import { Link } from 'react-router-dom'
import './AuthLayout.css'

function AuthLayout({ aside, children, className = '' }) {
  return (
    <div className={`auth-layout ${className}`.trim()}>
      <header className="auth-layout__topbar">
        <Link className="auth-layout__brand" to="/" aria-label="FreelanceHub home">
          <span className="auth-layout__brand-mark">
            <BriefcaseBusiness aria-hidden="true" size={22} />
          </span>
          <span>Freelance<span>Hub</span></span>
        </Link>
        <Link className="auth-layout__back" to="/">
          <ArrowLeft aria-hidden="true" size={17} />
          Back to Home
        </Link>
      </header>

      <main
        className={`auth-layout__main${aside ? '' : ' auth-layout__main--single'}`}
        id="main-content"
      >
        {aside && <div className="auth-layout__aside">{aside}</div>}
        <div className="auth-layout__content">{children}</div>
      </main>
    </div>
  )
}

export default AuthLayout
