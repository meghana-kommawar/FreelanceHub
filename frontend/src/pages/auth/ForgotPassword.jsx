import {
  ArrowRight,
  KeyRound,
  LockKeyhole,
  Mail,
  ShieldCheck,
} from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import AuthLayout from '../../layouts/AuthLayout.jsx'
import clientAuthApi from '../../services/clientAuthApi.js'
import { getGmailSuggestion } from '../../utils/emailAddressSuggestion.js'
import './ForgotPassword.css'

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const otpLifetimeMs = 10 * 60 * 1000
const resendCooldownMs = 60 * 1000

function getRequestErrorMessage(error) {
  const status = error?.response?.status

  if (status === 400) return 'Enter a valid email address.'
  if (status === 429) return 'Too many recovery attempts. Please wait before trying again.'
  if (status === 503) {
    return 'Password recovery email is temporarily unavailable. Please try again later.'
  }
  if (!error?.response && error?.request) {
    return 'Unable to reach FreelanceHub. Check your connection and try again.'
  }

  return 'We could not request a reset code right now. Please try again.'
}

function RecoveryIllustration() {
  const prefersReducedMotion = useReducedMotion()
  const floatTransition = { duration: 4.2, repeat: Infinity, ease: 'easeInOut' }

  return (
    <div
      className="forgot-password-illustration"
      role="img"
      aria-label="A secure account recovery workspace with a laptop, email, lock, key and shield"
    >
      <div className="forgot-password-illustration__ring forgot-password-illustration__ring--outer" />
      <div className="forgot-password-illustration__ring forgot-password-illustration__ring--inner" />
      <motion.div
        className="forgot-password-illustration__laptop"
        aria-hidden="true"
        animate={prefersReducedMotion ? undefined : { y: [0, -5, 0] }}
        transition={floatTransition}
      >
        <div className="forgot-password-illustration__screen">
          <div className="forgot-password-illustration__topbar">
            <i /><i /><i />
            <span>Account security</span>
          </div>
          <div className="forgot-password-illustration__content">
            <span className="forgot-password-illustration__secure-icon">
              <ShieldCheck size={26} />
            </span>
            <strong>Secure password recovery</strong>
            <span className="forgot-password-illustration__line" />
            <span className="forgot-password-illustration__line forgot-password-illustration__line--short" />
          </div>
        </div>
        <div className="forgot-password-illustration__base" />
      </motion.div>
      <motion.span
        className="forgot-password-illustration__float forgot-password-illustration__float--lock"
        aria-hidden="true"
        animate={prefersReducedMotion ? undefined : { y: [0, -5, 0] }}
        transition={{ ...floatTransition, delay: 0.2 }}
      >
        <LockKeyhole size={19} />
      </motion.span>
      <motion.span
        className="forgot-password-illustration__float forgot-password-illustration__float--mail"
        aria-hidden="true"
        animate={prefersReducedMotion ? undefined : { y: [0, 4, 0] }}
        transition={{ ...floatTransition, delay: 0.5 }}
      >
        <Mail size={20} />
      </motion.span>
      <span className="forgot-password-illustration__float forgot-password-illustration__float--key" aria-hidden="true">
        <KeyRound size={18} />
      </span>
      <span className="forgot-password-illustration__spark" aria-hidden="true">
        <ShieldCheck size={22} />
      </span>
    </div>
  )
}

function ForgotPassword() {
  const location = useLocation()
  const navigate = useNavigate()
  const prefersReducedMotion = useReducedMotion()
  const [email, setEmail] = useState(
    typeof location.state?.email === 'string' ? location.state.email : '',
  )
  const [emailError, setEmailError] = useState('')
  const [emailSuggestionConfirmed, setEmailSuggestionConfirmed] = useState(false)
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const isSubmittingRef = useRef(false)
  const emailInput = useRef(null)
  const routeMessage = typeof location.state?.message === 'string'
    ? location.state.message
    : ''
  const gmailSuggestion = getGmailSuggestion(email)

  function validateEmail(value) {
    if (!value.trim()) return 'Please enter your email address.'
    if (!emailPattern.test(value.trim())) return 'Enter a valid email address.'
    return ''
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSubmittingRef.current) return

    const normalizedEmail = email.trim().toLowerCase()
    const validationError = validateEmail(email)
    setEmailError(validationError)
    setFormError('')

    if (validationError) {
      emailInput.current?.focus()
      return
    }

    if (gmailSuggestion && !emailSuggestionConfirmed) return

    isSubmittingRef.current = true
    setIsSubmitting(true)
    const requestStartedAt = Date.now()
    let recoveryState

    try {
      const { data } = await clientAuthApi.post('/forgot-password', {
        email: normalizedEmail,
      })

      if (data?.success !== true) {
        throw new Error('FreelanceHub could not request a reset code.')
      }

      recoveryState = {
        email: normalizedEmail,
        expiresAt: requestStartedAt + otpLifetimeMs,
        resendAvailableAt: Date.now() + resendCooldownMs,
      }
    } catch (error) {
      setFormError(getRequestErrorMessage(error))
    } finally {
      isSubmittingRef.current = false
      setIsSubmitting(false)
    }

    if (recoveryState) {
      navigate('/client/reset-password', { state: recoveryState })
    }
  }

  return (
    <AuthLayout
      role="client-forgot-password"
      title={(
        <>
          Forgot Your Password?
          <br />
          <span className="forgot-password__title-accent">
            We&apos;ve Got You Covered.
          </span>
        </>
      )}
      description="Enter your registered email address to receive instructions for resetting your password."
      illustration={<RecoveryIllustration />}
    >
      <div className="recovery-card-heading">
        <span className="recovery-card-heading__icon">
          <LockKeyhole aria-hidden="true" size={25} />
        </span>
        <h2 className="auth-form-title">Forgot Password?</h2>
        <p className="auth-form-subtitle">
          Enter your registered email address and we will help you recover your account.
        </p>
      </div>

      {routeMessage && (
        <p className="auth-error recovery-form-error" role="alert">
          {routeMessage}
        </p>
      )}
      {formError && (
        <p className="auth-error recovery-form-error" role="alert">
          {formError}
        </p>
      )}

      <form className="recovery-form" onSubmit={handleSubmit} noValidate>
        <div className="auth-form-group">
          <label className="auth-label" htmlFor="forgot-password-email">
            Email Address
          </label>
          <div className="recovery-input-wrap">
            <Mail aria-hidden="true" size={19} />
            <input
              ref={emailInput}
              className="auth-input"
              id="forgot-password-email"
              name="email"
              type="email"
              placeholder="Enter your registered email"
              autoComplete="email"
              value={email}
              aria-invalid={Boolean(emailError)}
              aria-describedby={[
                emailError ? 'forgot-password-email-error' : '',
                gmailSuggestion && !emailSuggestionConfirmed
                  ? 'forgot-password-email-suggestion'
                  : '',
              ].filter(Boolean).join(' ') || undefined}
              onChange={(event) => {
                setEmail(event.target.value)
                setEmailSuggestionConfirmed(false)
                if (emailError) setEmailError(validateEmail(event.target.value))
              }}
              required
            />
          </div>
          {emailError && (
            <p className="recovery-field-error" id="forgot-password-email-error" role="alert">
              {emailError}
            </p>
          )}
          {gmailSuggestion && !emailSuggestionConfirmed && (
            <div className="recovery-email-suggestion" id="forgot-password-email-suggestion" role="status">
              <span>Did you mean @gmail.com?</span>
              <button
                className="auth-link"
                onClick={() => {
                  setEmail(gmailSuggestion)
                  setEmailError('')
                }}
                type="button"
              >
                Use {gmailSuggestion}
              </button>
              <button
                className="auth-link"
                onClick={() => setEmailSuggestionConfirmed(true)}
                type="button"
              >
                Keep original address
              </button>
            </div>
          )}
        </div>

        <motion.button
          className="auth-submit-button recovery-submit"
          type="submit"
          disabled={isSubmitting}
          whileHover={!prefersReducedMotion && !isSubmitting ? { y: -2 } : undefined}
          whileTap={!prefersReducedMotion && !isSubmitting ? { scale: 0.99 } : undefined}
        >
          {isSubmitting ? (
            <>
              <span className="recovery-spinner" aria-hidden="true" />
              Sending code...
            </>
          ) : (
            <>
              Send OTP
              <ArrowRight aria-hidden="true" size={19} />
            </>
          )}
        </motion.button>
      </form>

      <p className="recovery-back-link">
        Remember your password?{' '}
        <Link className="auth-link" to="/client/login">
          Back to Login
        </Link>
      </p>
    </AuthLayout>
  )
}

export default ForgotPassword
