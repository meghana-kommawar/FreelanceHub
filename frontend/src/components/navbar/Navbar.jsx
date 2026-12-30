import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  BriefcaseBusiness,
  ChevronDown,
  Menu,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import './Navbar.css'

const loginOptions = [
  { label: 'Client Login', to: '/client/login', Icon: UserRound },
  { label: 'Freelancer Login', to: '/freelancer/login', Icon: BriefcaseBusiness },
  { label: 'Admin Login', to: '/admin/login', Icon: ShieldCheck },
]

const registerOptions = [
  { label: 'Register as Client', to: '/client/register' },
  { label: 'Register as Freelancer', to: '/freelancer/register' },
]

const navigationLinks = [
  { label: 'Home', to: '/', end: true },
  { label: 'About', to: '/about' },
  { label: 'Services', to: '/services' },
  { label: 'Contact', to: '/contact' },
]

function Navbar() {
  const [dropdownState, setDropdownState] = useState({
    pathname: null,
    name: null,
  })
  const [openMenuPath, setOpenMenuPath] = useState(null)
  const [isScrolled, setIsScrolled] = useState(false)
  const navbarRef = useRef(null)
  const location = useLocation()
  const isHomePage = location.pathname === '/'
  const prefersReducedMotion = useReducedMotion()
  const activeDropdown =
    dropdownState.pathname === location.pathname ? dropdownState.name : null
  const isMenuOpen = openMenuPath === location.pathname

  useEffect(() => {
    const updateScrollState = () => setIsScrolled(window.scrollY > 24)
    updateScrollState()
    window.addEventListener('scroll', updateScrollState, { passive: true })
    return () => window.removeEventListener('scroll', updateScrollState)
  }, [])

  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (!navbarRef.current?.contains(event.target)) {
        setDropdownState({ pathname: null, name: null })
        setOpenMenuPath(null)
      }
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setDropdownState({ pathname: null, name: null })
        setOpenMenuPath(null)
      }
    }

    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [])

  const toggleDropdown = (name) => {
    setDropdownState((currentDropdown) =>
      currentDropdown.pathname === location.pathname &&
      currentDropdown.name === name
        ? { pathname: null, name: null }
        : { pathname: location.pathname, name },
    )
  }

  const renderDropdown = (name, label, options) => (
    <div className="navbar__dropdown">
      <button
        className="navbar__dropdown-trigger"
        type="button"
        aria-expanded={activeDropdown === name}
        aria-controls={`navbar-${name}-menu`}
        onClick={() => toggleDropdown(name)}
      >
        {label}
        <ChevronDown
          aria-hidden="true"
          className={activeDropdown === name ? 'is-rotated' : ''}
          size={16}
        />
      </button>
      <AnimatePresence>
        {activeDropdown === name && (
          <motion.div
            className="navbar__dropdown-menu"
            id={`navbar-${name}-menu`}
            initial={
              prefersReducedMotion
                ? false
                : { opacity: 0, y: 8, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.18,
              ease: 'easeOut',
            }}
          >
            {options.map((option) => (
              <Link
                className="navbar__dropdown-link"
                key={option.to}
                to={option.to}
                onClick={() => {
                  setDropdownState({ pathname: null, name: null })
                  setOpenMenuPath(null)
                }}
              >
                {option.Icon && <option.Icon aria-hidden="true" size={17} />}
                <span>{option.label}</span>
              </Link>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )

  const navbarClassName = [
    'navbar',
    isHomePage && !isScrolled ? 'navbar--top' : 'navbar--scrolled',
  ].join(' ')

  return (
    <motion.header
      animate={{ y: 0, opacity: 1 }}
      className={navbarClassName}
      initial={prefersReducedMotion ? false : { y: -18, opacity: 0 }}
      ref={navbarRef}
      transition={{
        duration: prefersReducedMotion ? 0 : 0.5,
        ease: 'easeOut',
      }}
    >
      <nav className="navbar__inner" aria-label="Main navigation">
        <Link
          className="navbar__brand"
          to="/"
          aria-label="FreelanceHub home"
          onClick={() => {
            setDropdownState({ pathname: null, name: null })
            setOpenMenuPath(null)
          }}
        >
          <span className="navbar__brand-mark">
            <BriefcaseBusiness aria-hidden="true" size={22} strokeWidth={2} />
          </span>
          <span>
            Freelance<span className="navbar__brand-accent">Hub</span>
          </span>
        </Link>

        <button
          className="navbar__menu-toggle"
          type="button"
          aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={isMenuOpen}
          aria-controls="navbar-menu"
          onClick={() => {
            setOpenMenuPath((menuPath) =>
              menuPath === location.pathname ? null : location.pathname,
            )
            setDropdownState({ pathname: null, name: null })
          }}
        >
          {isMenuOpen ? (
            <X aria-hidden="true" size={23} />
          ) : (
            <Menu aria-hidden="true" size={23} />
          )}
        </button>

        <div
          className={`navbar__menu${isMenuOpen ? ' navbar__menu--open' : ''}`}
          id="navbar-menu"
        >
          <div className="navbar__links">
            {navigationLinks.map(({ label, to, end }) => (
              <NavLink
                className={({ isActive }) =>
                  `navbar__link${isActive ? ' navbar__link--active' : ''}`
                }
                end={end}
                key={to}
                to={to}
                onClick={() => {
                  setOpenMenuPath(null)
                  setDropdownState({ pathname: null, name: null })
                }}
              >
                {label}
              </NavLink>
            ))}
          </div>

          <div className="navbar__actions">
            {renderDropdown('login', 'Login', loginOptions)}
            {renderDropdown('register', 'Get Started', registerOptions)}
          </div>
        </div>
      </nav>
    </motion.header>
  )
}

export default Navbar