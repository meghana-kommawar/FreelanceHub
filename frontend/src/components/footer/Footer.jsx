import { ArrowUp, BriefcaseBusiness } from 'lucide-react'
import { Link } from 'react-router-dom'
import './Footer.css'

const currentYear = new Date().getFullYear()

function Footer() {
  const backToTop = () => {
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches

    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    })
  }

  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__columns">
          <div className="site-footer__brand-column">
            <Link className="site-footer__brand" to="/" aria-label="FreelanceHub home">
              <span className="site-footer__brand-mark">
                <BriefcaseBusiness aria-hidden="true" size={22} />
              </span>
              <span>
                Freelance<span>Hub</span>
              </span>
            </Link>
            <p className="site-footer__description">
              A place for clients and freelancers to find each other and bring
              great projects to life.
            </p>
          </div>

          <nav className="site-footer__column" aria-label="Quick links">
            <h2>Quick Links</h2>
            <Link to="/">Home</Link>
            <Link to="/about">About Us</Link>
            <Link to="/services">Services</Link>
            <Link to="/contact">Contact Us</Link>
          </nav>

          <nav className="site-footer__column" aria-label="For clients">
            <h2>For Clients</h2>
            <Link to="/client/register">Client Registration</Link>
            <Link to="/client/login">Client Login</Link>
            <Link to="/#how-it-works">How It Works</Link>
          </nav>

          <nav className="site-footer__column" aria-label="For freelancers">
            <h2>For Freelancers</h2>
            <Link to="/freelancer/register">Freelancer Registration</Link>
            <Link to="/freelancer/login">Freelancer Login</Link>
            <Link to="/#how-it-works">Verification Process</Link>
          </nav>
        </div>

        <div className="site-footer__bottom">
          <p>© {currentYear} FreelanceHub. All rights reserved.</p>
          <button
            className="site-footer__back-to-top"
            onClick={backToTop}
            type="button"
          >
            Back to Top
            <ArrowUp aria-hidden="true" size={17} />
          </button>
        </div>
      </div>
    </footer>
  )
}

export default Footer