import {
  ArrowRight,
  BarChart3,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import AuthLayout from '../../layouts/AuthLayout.jsx'
import useAdminAuth from '../../context/useAdminAuth.js'
import './ClientLogin.css'
import './AdminLogin.css'

const benefits = [
  { label: 'Manage Clients and Freelancers', Icon: Users },
  { label: 'Verify Freelancer Applications', Icon: UserCheck },
  { label: 'Monitor Platform Analytics', Icon: BarChart3 },
  { label: 'Manage Complaints and Feedback', Icon: ShieldCheck },
]

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function getLoginErrorMessage(error) {
  const status = error?.response?.status
  const message = error?.response?.data?.message
  if (status === 401) return 'Invalid email address or password.'
  if (status === 403) return message || 'This account is not authorized for administration.'
  if (status === 429) return message || 'Too many sign-in attempts. Please wait and try again.'
  if (status === 400) return message || 'Enter a valid email address and password.'
  if (!error?.response && error?.request) {
    return 'Unable to reach FreelanceHub. Check your connection and try again.'
  }
  return message || 'Sign-in is temporarily unavailable. Please try again.'
}

function AdminIllustration() {
  const prefersReducedMotion = useReducedMotion()
  return (
    <div className="admin-login-illustration" role="img" aria-label="Administrator working with platform dashboard charts">
      <motion.div
        className="admin-login-illustration__laptop"
        animate={prefersReducedMotion ? undefined : { y: [0, -5, 0] }}
        transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
      >
        <div className="admin-login-illustration__screen">
          <div className="admin-login-illustration__topbar"><i /><i /><i /><span>Administration</span></div>
          <div className="admin-login-illustration__body">
            <div className="admin-login-illustration__sidebar"><ShieldCheck size={16} /><i /><i /><i /></div>
            <div className="admin-login-illustration__charts">
              <strong>Platform overview</strong>
              <div className="admin-login-illustration__metrics"><i /><i /><i /></div>
              <div className="admin-login-illustration__bars"><b /><b /><b /><b /></div>
            </div>
          </div>
        </div>
        <div className="admin-login-illustration__base" />
      </motion.div>
      <motion.span
        className="admin-login-illustration__float admin-login-illustration__float--shield"
        animate={prefersReducedMotion ? undefined : { y: [0, -4, 0] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
      ><ShieldCheck size={17} /> Secure</motion.span>
      <span className="admin-login-illustration__float admin-login-illustration__float--users"><Users size={17} /> Users</span>
    </div>
  )
}

export default function AdminLogin() {
  const location = useLocation()
  const navigate = useNavigate()
  const prefersReducedMotion = useReducedMotion()
  const { admin, isLoading, signIn } = useAdminAuth()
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

  useEffect(() => {
    if (!isLoading && admin?.role === 'admin') {
      navigate('/admin/dashboard', { replace: true })
    }
  }, [admin, isLoading, navigate])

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

    if (nextEmailError || nextPasswordError) {
      (nextEmailError ? emailInput : passwordInput).current?.focus()
      return
    }

    submitting.current = true
    setIsSubmitting(true)
    try {
      await signIn(email.trim().toLowerCase(), password)
      navigate('/admin/dashboard', { replace: true })
    } catch (error) {
      setFormError(getLoginErrorMessage(error))
    } finally {
      submitting.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout
      role="admin-login"
      title={<><span>Manage Your Platform. </span><span className="admin-login-title-accent">Lead With Confidence.</span></>}
      description="Manage users, verify freelancers, review complaints and monitor your FreelanceHub platform."
      benefits={benefits}
      illustration={<AdminIllustration />}
      formTitle="Admin Login"
      formSubtitle="Sign in to access your administration panel."
    >
      {(location.state?.sessionError || formError) && (
        <p className="auth-error client-login-server-error" role="alert">
          {location.state?.sessionError || formError}
        </p>
      )}
      {location.state?.message && (
        <p className="client-login-notice" role="status">{location.state.message}</p>
      )}
      <form className="client-login-form" onSubmit={handleSubmit} noValidate>
        <div className="auth-form-group">
          <label className="auth-label" htmlFor="admin-login-email">ADMIN EMAIL</label>
          <div className="client-login-input-wrap">
            <Mail aria-hidden="true" size={18} />
            <input
              ref={emailInput}
              className="auth-input"
              id="admin-login-email"
              type="email"
              placeholder="Enter admin email address"
              autoComplete="email"
              value={email}
              aria-invalid={Boolean(emailError)}
              onChange={(event) => {
                setEmail(event.target.value)
                if (emailError) setEmailError(validateEmail(event.target.value))
              }}
              onBlur={() => { if (email) setEmailError(validateEmail(email)) }}
              required
            />
          </div>
          {emailError && <p className="client-login-field-error" role="alert">{emailError}</p>}
        </div>

        <div className="auth-form-group">
          <label className="auth-label" htmlFor="admin-login-password">PASSWORD</label>
          <div className="client-login-input-wrap client-login-input-wrap--password">
            <LockKeyhole aria-hidden="true" size={18} />
            <input
              ref={passwordInput}
              className="auth-input"
              id="admin-login-password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter your password"
              autoComplete="current-password"
              value={password}
              aria-invalid={Boolean(passwordError)}
              onChange={(event) => {
                setPassword(event.target.value)
                if (passwordError && event.target.value) setPasswordError('')
              }}
              onBlur={() => { if (!password) setPasswordError('Enter your password.') }}
              required
            />
            <button
              type="button"
              className="client-login-password-toggle"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword((visible) => !visible)}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {passwordError && <p className="client-login-field-error" role="alert">{passwordError}</p>}
        </div>

        <motion.button
          className="auth-submit-button client-login-submit"
          type="submit"
          disabled={isLoading || isSubmitting}
          whileHover={!prefersReducedMotion && !isLoading && !isSubmitting ? { y: -2 } : undefined}
          whileTap={!prefersReducedMotion && !isLoading && !isSubmitting ? { scale: 0.99 } : undefined}
        >
          {isSubmitting ? 'Signing in...' : 'Login to Dashboard'}
          {!isSubmitting && <ArrowRight aria-hidden="true" size={19} />}
        </motion.button>
      </form>
      <p className="admin-login-authorized">Authorized administrators only.</p>
    </AuthLayout>
  )
}
