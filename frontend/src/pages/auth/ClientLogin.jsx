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
import useClientAuth from '../../context/useClientAuth.js'
import './ClientLogin.css'

const benefits = [
  { label: 'Manage your projects', Icon: FolderKanban },
  { label: 'Collaborate in one workspace', Icon: MessageSquare },
  { label: 'Connect with verified talent', Icon: ShieldCheck },
  { label: 'Keep work moving forward', Icon: Users },
]

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function getLoginErrorMessage(error) {
  const status = error?.response?.status
  const message = error?.response?.data?.message

  if (status === 401) {
    return 'Invalid email address or password. Please try again.'
  }

  if (status === 403) {
    if (/verify your email/i.test(message || '')) {
      return 'Please verify your email address before signing in.'
    }
    if (/blocked|contact support/i.test(message || '')) {
      return message
    }
    return message || 'This client account cannot sign in right now.'
  }

  if (status === 429) {
    return message || 'Too many sign-in attempts. Please wait and try again.'
  }

  if (status === 400) {
    return message || 'Enter a valid email address and password.'
  }

  if (!error?.response) {
    if (error?.request) {
      return 'Unable to reach FreelanceHub. Check your connection and try again.'
    }
    return error?.message || 'Sign-in could not be completed. Please try again.'
  }

  return message || 'Sign-in is temporarily unavailable. Please try again.'
}

function ClientLoginIllustration() {
  const prefersReducedMotion = useReducedMotion()

  return (
    <div
      className="client-login-illustration"
      role="img"
      aria-label="Client project workspace with a laptop, collaborators and project tasks"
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
            <span>Client workspace</span>
          </div>
          <div className="client-login-illustration__body">
            <div className="client-login-illustration__sidebar">
              <span><FolderKanban size={15} /></span>
              <i /><i /><i />
            </div>
            <div className="client-login-illustration__projects">
              <strong>Project overview</strong>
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
        Verified talent
      </motion.span>
      <span className="client-login-illustration__badge client-login-illustration__badge--collab" aria-hidden="true">
        <Sparkles size={17} />
        Built together
      </span>
    </div>
  )
}

function ClientLogin() {
  const location = useLocation()
  const navigate = useNavigate()
  const prefersReducedMotion = useReducedMotion()
  const { client, isLoading, signIn } = useClientAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [emailError, setEmailError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [formError, setFormError] = useState('')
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
    if (!isLoading && client?.role === 'client') {
      navigate('/client/dashboard', { replace: true })
    }
  }, [client, isLoading, navigate])

  function validateEmail(value) {
    return emailPattern.test(value.trim())
      ? ''
      : 'Enter a valid email address.'
  }

  function handleEmailBlur() {
    if (email) setEmailError(validateEmail(email))
  }

  function handlePasswordBlur() {
    if (!password) setPasswordError('Enter your password.')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting.current || isLoading) return

    const nextEmailError = validateEmail(email)
    const nextPasswordError = password ? '' : 'Enter your password.'
    setEmailError(nextEmailError)
    setPasswordError(nextPasswordError)
    setFormError('')

    if (nextEmailError || nextPasswordError) {
      if (nextEmailError) emailInput.current?.focus()
      else passwordInput.current?.focus()
      return
    }

    submitting.current = true
    setIsSubmitting(true)

    try {
      await signIn(email.trim().toLowerCase(), password)
      navigate('/client/dashboard', { replace: true })
    } catch (error) {
      setFormError(getLoginErrorMessage(error))
    } finally {
      submitting.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout
      role="client-login"
      title="Welcome back to your workspace."
      description="Sign in to manage projects, connect with freelancers and keep your collaboration moving."
      benefits={benefits}
      illustration={<ClientLoginIllustration />}
      formTitle="Client Login"
      formSubtitle="Sign in to continue to your client workspace."
    >
      {routeMessage && (
        <p className="client-login-notice" role="status">
          {routeMessage}
        </p>
      )}
      {(sessionErrorMessage || formError) && (
        <p className="auth-error client-login-server-error" role="alert">
          {sessionErrorMessage || formError}
        </p>
      )}

      <form className="client-login-form" onSubmit={handleSubmit} noValidate>
        <div className="auth-form-group">
          <label className="auth-label" htmlFor="client-login-email">
            Email Address
          </label>
          <div className="client-login-input-wrap">
            <Mail aria-hidden="true" size={18} />
            <input
              ref={emailInput}
              className="auth-input"
              id="client-login-email"
              name="email"
              type="email"
              placeholder="Enter your email address"
              autoComplete="email"
              value={email}
              aria-invalid={Boolean(emailError)}
              aria-describedby={emailError ? 'client-login-email-error' : undefined}
              onChange={(event) => {
                setEmail(event.target.value)
                if (emailError) setEmailError(validateEmail(event.target.value))
              }}
              onBlur={handleEmailBlur}
              required
            />
          </div>
          {emailError && (
            <p className="client-login-field-error" id="client-login-email-error" role="alert">
              {emailError}
            </p>
          )}
        </div>

        <div className="auth-form-group">
          <label className="auth-label" htmlFor="client-login-password">
            Password
          </label>
          <div className="client-login-input-wrap client-login-input-wrap--password">
            <LockKeyhole aria-hidden="true" size={18} />
            <input
              ref={passwordInput}
              className="auth-input"
              id="client-login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter your password"
              autoComplete="current-password"
              value={password}
              aria-invalid={Boolean(passwordError)}
              aria-describedby={passwordError ? 'client-login-password-error' : undefined}
              onChange={(event) => {
                setPassword(event.target.value)
                if (passwordError && event.target.value) setPasswordError('')
              }}
              onBlur={handlePasswordBlur}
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
            <p className="client-login-field-error" id="client-login-password-error" role="alert">
              {passwordError}
            </p>
          )}
        </div>

        <div className="client-login-forgot">
          <Link className="auth-link" to="/client/forgot-password">
            Forgot password?
          </Link>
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

      <div className="client-login-footer">
        <p>
          New to FreelanceHub?{' '}
          <Link className="auth-link" to="/client/register">
            Create a client account
          </Link>
        </p>
        <p>
          Looking to offer your services?{' '}
          <Link className="auth-link" to="/freelancer/login">
            Freelancer Login
          </Link>
        </p>
      </div>
    </AuthLayout>
  )
}

export default ClientLogin
