import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  FolderKanban,
  LockKeyhole,
  Mail,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import AuthLayout from '../../layouts/AuthLayout.jsx'
import useFreelancerAuth from '../../context/useFreelancerAuth.js'
import './ClientLogin.css'
import './FreelancerLogin.css'

const benefits = [
  { label: 'Discover relevant projects', Icon: FolderKanban },
  { label: 'Showcase your skills', Icon: Sparkles },
  { label: 'Connect with clients', Icon: MessageSquare },
  { label: 'Grow your freelance career', Icon: Users },
]

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function getLoginErrorMessage(error) {
  const status = error?.response?.status
  const message = error?.response?.data?.message

  if (status === 401) return 'Invalid email address or password. Please try again.'
  if (status === 429) return message || 'Too many sign-in attempts. Please wait and try again.'
  if (status === 400) return message || 'Enter a valid email address and password.'
  if (!error?.response && error?.request) {
    return 'Unable to reach FreelanceHub. Check your connection and try again.'
  }
  return message || 'Sign-in is temporarily unavailable. Please try again.'
}

function getAccountStatus(error) {
  const message = error?.response?.data?.message || ''
  if (/awaiting admin approval/i.test(message)) return 'pending'
  if (/not approved/i.test(message)) return 'rejected'
  if (/verify your email/i.test(message)) return 'unverified'
  return ''
}

function FreelancerLoginIllustration() {
  const prefersReducedMotion = useReducedMotion()

  return (
    <div
      className="client-login-illustration"
      role="img"
      aria-label="Freelancer project workspace with a laptop, clients and active opportunities"
    >
      <div className="client-login-illustration__ring client-login-illustration__ring--outer" />
      <div className="client-login-illustration__ring client-login-illustration__ring--inner" />
      <motion.div
        className="client-login-illustration__laptop"
        aria-hidden="true"
        animate={prefersReducedMotion ? undefined : { y: [0, -5, 0] }}
        transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
      >
        <div className="client-login-illustration__screen">
          <div className="client-login-illustration__topbar">
            <i /><i /><i />
            <span>Freelancer workspace</span>
          </div>
          <div className="client-login-illustration__body">
            <div className="client-login-illustration__sidebar">
              <span><FolderKanban size={15} /></span>
              <i /><i /><i />
            </div>
            <div className="client-login-illustration__projects">
              <strong>Project opportunities</strong>
              <div className="client-login-illustration__project">
                <span><CheckCircle2 size={17} /></span>
                <i /><i />
              </div>
              <div className="client-login-illustration__project">
                <span><Users size={17} /></span>
                <i /><i />
              </div>
              <div className="client-login-illustration__project">
                <span><MessageSquare size={17} /></span>
                <i /><i />
              </div>
            </div>
          </div>
        </div>
        <div className="client-login-illustration__base" />
      </motion.div>
      <motion.span
        className="client-login-illustration__badge client-login-illustration__badge--verified"
        aria-hidden="true"
        animate={prefersReducedMotion ? undefined : { y: [0, -4, 0] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
      >
        <ShieldCheck size={17} />
        New opportunities
      </motion.span>
      <span className="client-login-illustration__badge client-login-illustration__badge--collab" aria-hidden="true">
        <Sparkles size={17} />
        Build your career
      </span>
    </div>
  )
}

const statusDetails = {
  pending: {
    title: 'Pending Admin Approval',
    message: 'Your freelancer account is awaiting admin approval. You can sign in after it is approved.',
  },
  rejected: {
    title: 'Account Not Approved',
    message: 'Your freelancer account was not approved. Please contact support if you think this is an error.',
  },
  unverified: {
    title: 'Verify Your Email',
    message: 'Your email address must be verified before you can sign in. Please contact support for help completing verification.',
  },
}

function FreelancerLogin() {
  const location = useLocation()
  const navigate = useNavigate()
  const prefersReducedMotion = useReducedMotion()
  const { freelancer, isLoading, signIn } = useFreelancerAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [emailError, setEmailError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [formError, setFormError] = useState('')
  const [accountStatus, setAccountStatus] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const submitting = useRef(false)
  const emailInput = useRef(null)
  const passwordInput = useRef(null)
  const routeMessage = typeof location.state?.message === 'string'
    ? location.state.message
    : ''
  const sessionErrorMessage = typeof location.state?.sessionError === 'string'
    ? location.state.sessionError
    : ''

  useEffect(() => {
    if (!isLoading && freelancer?.role === 'freelancer') {
      navigate('/freelancer/dashboard', { replace: true })
    }
  }, [freelancer, isLoading, navigate])

  function validateEmail(value) {
    return emailPattern.test(value.trim()) ? '' : 'Enter a valid email address.'
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting.current || isLoading) return

    const nextEmailError = validateEmail(email)
    const nextPasswordError = password ? '' : 'Enter your password.'
    setEmailError(nextEmailError)
    setPasswordError(nextPasswordError)
    setFormError('')
    setAccountStatus('')

    if (nextEmailError || nextPasswordError) {
      if (nextEmailError) emailInput.current?.focus()
      else passwordInput.current?.focus()
      return
    }

    submitting.current = true
    setIsSubmitting(true)

    try {
      const account = await signIn(email.trim().toLowerCase(), password)
      if (account?.approvalStatus === 'approved' && account?.emailVerified === true) {
        navigate('/freelancer/dashboard', { replace: true })
      } else if (account?.approvalStatus === 'pending') {
        setAccountStatus('pending')
      } else if (account?.approvalStatus === 'rejected') {
        setAccountStatus('rejected')
      } else if (account?.emailVerified !== true) {
        setAccountStatus('unverified')
      } else {
        setFormError('Sign-in is temporarily unavailable. Please try again.')
      }
    } catch (error) {
      const status = getAccountStatus(error)
      if (status) setAccountStatus(status)
      else setFormError(getLoginErrorMessage(error))
    } finally {
      submitting.current = false
      setIsSubmitting(false)
    }
  }

  const statusDetail = statusDetails[accountStatus]

  return (
    <AuthLayout
      role="freelancer-login"
      title="Welcome back to your freelance workspace."
      description="Sign in to find projects, connect with clients and keep your freelance career moving."
      benefits={benefits}
      illustration={<FreelancerLoginIllustration />}
      formTitle="Freelancer Login"
      formSubtitle="Sign in to continue to your freelancer workspace."
    >
      {routeMessage && (
        <p className="client-login-notice" role="status">{routeMessage}</p>
      )}
      {!accountStatus && (sessionErrorMessage || formError) && (
        <p className="auth-error client-login-server-error" role="alert">
          {sessionErrorMessage || formError}
        </p>
      )}

      {statusDetail ? (
        <motion.section
          className="freelancer-login-status"
          aria-labelledby="freelancer-login-status-title"
          initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.25 }}
        >
          <span className="freelancer-login-status__icon">
            <ShieldCheck aria-hidden="true" size={28} />
          </span>
          <h2 className="auth-form-title" id="freelancer-login-status-title">
            {statusDetail.title}
          </h2>
          <p>{statusDetail.message}</p>
          <div className="freelancer-login-status__actions">
            <button
              className="auth-submit-button client-login-submit"
              type="button"
              onClick={() => {
                setAccountStatus('')
                setFormError('')
              }}
            >
              Back to Login
            </button>
            <Link className="auth-link" to="/contact">Contact Support</Link>
            <Link className="auth-link" to="/">Back to Home</Link>
          </div>
        </motion.section>
      ) : (
        <>
          <form className="client-login-form" onSubmit={handleSubmit} noValidate>
            <div className="auth-form-group">
              <label className="auth-label" htmlFor="freelancer-login-email">Email Address</label>
              <div className="client-login-input-wrap">
                <Mail aria-hidden="true" size={18} />
                <input
                  ref={emailInput}
                  className="auth-input"
                  id="freelancer-login-email"
                  name="email"
                  type="email"
                  placeholder="Enter your email address"
                  autoComplete="email"
                  value={email}
                  aria-invalid={Boolean(emailError)}
                  aria-describedby={emailError ? 'freelancer-login-email-error' : undefined}
                  onChange={(event) => {
                    setEmail(event.target.value)
                    if (emailError) setEmailError(validateEmail(event.target.value))
                  }}
                  onBlur={() => {
                    if (email) setEmailError(validateEmail(email))
                  }}
                  required
                />
              </div>
              {emailError && (
                <p className="client-login-field-error" id="freelancer-login-email-error" role="alert">
                  {emailError}
                </p>
              )}
            </div>

            <div className="auth-form-group">
              <label className="auth-label" htmlFor="freelancer-login-password">Password</label>
              <div className="client-login-input-wrap client-login-input-wrap--password">
                <LockKeyhole aria-hidden="true" size={18} />
                <input
                  ref={passwordInput}
                  className="auth-input"
                  id="freelancer-login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  value={password}
                  aria-invalid={Boolean(passwordError)}
                  aria-describedby={passwordError ? 'freelancer-login-password-error' : undefined}
                  onChange={(event) => {
                    setPassword(event.target.value)
                    if (passwordError && event.target.value) setPasswordError('')
                  }}
                  onBlur={() => {
                    if (!password) setPasswordError('Enter your password.')
                  }}
                  required
                />
                <button
                  type="button"
                  className="client-login-password-toggle"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((visible) => !visible)}
                >
                  {showPassword
                    ? <EyeOff aria-hidden="true" size={18} />
                    : <Eye aria-hidden="true" size={18} />}
                </button>
              </div>
              {passwordError && (
                <p className="client-login-field-error" id="freelancer-login-password-error" role="alert">
                  {passwordError}
                </p>
              )}
            </div>

            <div className="client-login-forgot">
              <Link className="auth-link" to="/freelancer/forgot-password">Forgot password?</Link>
            </div>

            <motion.button
              className="auth-submit-button client-login-submit"
              type="submit"
              disabled={isLoading || isSubmitting}
              whileHover={!prefersReducedMotion && !isLoading && !isSubmitting ? { y: -2 } : undefined}
              whileTap={!prefersReducedMotion && !isLoading && !isSubmitting ? { scale: 0.99 } : undefined}
            >
              {isLoading
                ? 'Checking session...'
                : isSubmitting
                  ? 'Signing in...'
                  : 'Sign In'}
              {!isLoading && !isSubmitting && <ArrowRight aria-hidden="true" size={19} />}
            </motion.button>
          </form>

          <div className="client-login-footer freelancer-login-footer">
            <p>
              New to FreelanceHub?{' '}
              <Link className="auth-link" to="/freelancer/register">Create a freelancer account</Link>
            </p>
            <p>
              Want to hire freelancers?{' '}
              <Link className="auth-link" to="/client/login">Client Login</Link>
            </p>
          </div>
        </>
      )}
    </AuthLayout>
  )
}

export default FreelancerLogin
