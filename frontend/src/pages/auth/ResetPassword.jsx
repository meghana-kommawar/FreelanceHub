import {
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  Mail,
  ShieldCheck,
} from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom'
import AuthLayout from '../../layouts/AuthLayout.jsx'
import useClientAuth from '../../context/useClientAuth.js'
import clientAuthApi from '../../services/clientAuthApi.js'
import './ForgotPassword.css'
import './ResetPassword.css'

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const otpLength = 6
const otpLifetimeMs = 10 * 60 * 1000
const resendCooldownMs = 60 * 1000

function getPasswordError(password) {
  if (!password) return 'Please enter your new password.'

  const passwordBytes = new TextEncoder().encode(password).length
  if (password.length < 8 || passwordBytes > 72) {
    return 'Password does not meet the required criteria.'
  }

  return ''
}

function getPasswordStrength(password) {
  const bytes = new TextEncoder().encode(password).length
  if (!password || password.length < 8 || bytes > 72) {
    return { label: 'Weak', level: 1 }
  }
  if (password.length < 12) return { label: 'Medium', level: 2 }
  return { label: 'Strong', level: 3 }
}

function getResetError(error) {
  const status = error?.response?.status
  const backendMessage = error?.response?.data?.message || ''

  if (status === 400) {
    if (/Password must contain at least 8 characters/i.test(backendMessage)) {
      return {
        message: 'Password does not meet the required criteria. It must contain at least 8 characters.',
        needsNewCode: false,
      }
    }
    if (/Password must not exceed 72 UTF-8 bytes/i.test(backendMessage)) {
      return {
        message: 'Password does not meet the required criteria. It must not exceed 72 UTF-8 bytes.',
        needsNewCode: false,
      }
    }
    if (/invalid or expired/i.test(backendMessage)) {
      return {
        message: 'That reset code is invalid or expired. Request a new code and try again.',
        needsNewCode: true,
      }
    }
    return {
      message: 'Check the email address and 6-digit reset code, then try again.',
      needsNewCode: false,
    }
  }

  if (status === 429) {
    return {
      message: 'Too many recovery attempts. Please wait before trying again.',
      needsNewCode: false,
    }
  }

  if (status === 503) {
    return {
      message: 'Password reset is temporarily unavailable. Please try again later.',
      needsNewCode: false,
    }
  }

  if (!error?.response && error?.request) {
    return {
      message: 'Unable to reach FreelanceHub. Check your connection and try again.',
      needsNewCode: false,
    }
  }

  return {
    message: 'We could not reset your password. Please try again.',
    needsNewCode: false,
  }
}

function getRequestError(error) {
  const status = error?.response?.status

  if (status === 429) return 'Too many recovery attempts. Please wait before trying again.'
  if (status === 503) {
    return 'Password recovery email is temporarily unavailable. Please try again later.'
  }
  if (!error?.response && error?.request) {
    return 'Unable to reach FreelanceHub. Check your connection and try again.'
  }

  return 'We could not request a new reset code. Please try again.'
}

function maskEmail(email) {
  const atIndex = email.lastIndexOf('@')
  if (atIndex <= 0) return email

  const localPart = email.slice(0, atIndex)
  const domain = email.slice(atIndex + 1)
  return `${localPart[0]}${'*'.repeat(Math.max(3, localPart.length - 1))}@${domain}`
}

function formatTime(milliseconds) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000))
  const minutes = Math.floor(seconds / 60)
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

function ResetIllustration() {
  const prefersReducedMotion = useReducedMotion()

  return (
    <div
      className="reset-password-illustration"
      role="img"
      aria-label="A secure password recovery workspace with a protected account"
    >
      <div className="reset-password-illustration__ring reset-password-illustration__ring--outer" />
      <div className="reset-password-illustration__ring reset-password-illustration__ring--inner" />
      <motion.div
        className="reset-password-illustration__laptop"
        aria-hidden="true"
        animate={prefersReducedMotion ? undefined : { y: [0, -5, 0] }}
        transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
      >
        <div className="reset-password-illustration__screen">
          <div className="reset-password-illustration__topbar">
            <i /><i /><i />
            <span>Security settings</span>
          </div>
          <div className="reset-password-illustration__content">
            <span className="reset-password-illustration__secure-icon">
              <ShieldCheck size={25} />
            </span>
            <strong>Protect your account</strong>
            <span className="reset-password-illustration__line" />
            <span className="reset-password-illustration__line" />
          </div>
        </div>
        <div className="reset-password-illustration__base" />
      </motion.div>
      <motion.span
        className="reset-password-illustration__float reset-password-illustration__float--key"
        aria-hidden="true"
        animate={prefersReducedMotion ? undefined : { y: [0, -5, 0] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
      >
        <KeyRound size={19} />
      </motion.span>
      <span className="reset-password-illustration__float reset-password-illustration__float--shield" aria-hidden="true">
        <ShieldCheck size={20} />
      </span>
      <span className="reset-password-illustration__spark" aria-hidden="true">
        <LockKeyhole size={21} />
      </span>
    </div>
  )
}

function OtpFields({ digits, onChange, onPaste, onKeyDown, refs, error }) {
  return (
    <div
      className="reset-password-otp"
      role="group"
      aria-label="6-digit password reset code"
      aria-describedby={error ? 'reset-code-error' : 'reset-code-hint'}
    >
      {digits.map((digit, index) => (
        <input
          key={`reset-code-${index}`}
          ref={(element) => { refs.current[index] = element }}
          className="reset-password-otp__input"
          type="text"
          inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          pattern="[0-9]*"
          maxLength={index === 0 ? otpLength : 1}
          aria-label={`Reset code digit ${index + 1} of ${otpLength}`}
          aria-invalid={Boolean(error)}
          value={digit}
          onChange={(event) => onChange(index, event.target.value)}
          onPaste={(event) => onPaste(index, event)}
          onKeyDown={(event) => onKeyDown(index, event)}
        />
      ))}
    </div>
  )
}

function ResetPassword() {
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { clearClientSession } = useClientAuth()
  const initialEmail = typeof location.state?.email === 'string'
    ? location.state.email
    : searchParams.get('email') || ''
  const [email, setEmail] = useState(initialEmail.trim().toLowerCase())
  const initialExpiresAt = Number.isFinite(location.state?.expiresAt)
    ? location.state.expiresAt
    : null
  const initialResendAt = Number.isFinite(location.state?.resendAvailableAt)
    ? location.state.resendAvailableAt
    : null

  const [digits, setDigits] = useState(Array(otpLength).fill(''))
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState(
    typeof location.state?.notice === 'string' ? location.state.notice : '',
  )
  const [requiresNewCode, setRequiresNewCode] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isResending, setIsResending] = useState(false)
  const [isComplete, setIsComplete] = useState(false)
  const [redirectSeconds, setRedirectSeconds] = useState(3)
  const [expiresAt, setExpiresAt] = useState(initialExpiresAt)
  const [resendAvailableAt, setResendAvailableAt] = useState(initialResendAt)
  const [clockNow, setClockNow] = useState(0)
  const submitting = useRef(false)
  const resending = useRef(false)
  const otpInputs = useRef([])
  const passwordInput = useRef(null)
  const confirmInput = useRef(null)
  const prefersReducedMotion = useReducedMotion()
  const code = digits.join('')
  const passwordStrength = getPasswordStrength(password)
  const passwordBytes = new TextEncoder().encode(password).length
  const passwordsMatch = Boolean(confirmPassword) && confirmPassword === password
  const resendRemaining = resendAvailableAt
    ? Math.max(0, resendAvailableAt - clockNow)
    : 0
  const expirationRemaining = expiresAt
    ? Math.max(0, expiresAt - clockNow)
    : null
  const isResendCoolingDown = Boolean(
    resendAvailableAt && (clockNow === 0 || resendRemaining > 0),
  )

  useEffect(() => {
    if (isComplete || (!expiresAt && !resendAvailableAt)) return undefined

    const initialTick = window.setTimeout(() => setClockNow(Date.now()), 0)
    const timer = window.setInterval(() => setClockNow(Date.now()), 1000)
    return () => {
      window.clearTimeout(initialTick)
      window.clearInterval(timer)
    }
  }, [expiresAt, isComplete, resendAvailableAt])

  useEffect(() => {
    if (!isComplete) return undefined

    let remaining = 3
    const timer = window.setInterval(() => {
      remaining -= 1
      setRedirectSeconds(remaining)
      if (remaining <= 0) {
        window.clearInterval(timer)
        navigate('/client/login', {
          replace: true,
          state: { message: 'Your password has been reset. You can now sign in.' },
        })
      }
    }, 1000)

    return () => window.clearInterval(timer)
  }, [isComplete, navigate])

  function updateDigits(index, value) {
    const numericValue = value.replace(/\D/g, '')
    if (!numericValue) {
      setDigits((current) => current.map((digit, digitIndex) => (
        digitIndex === index ? '' : digit
      )))
      return
    }

    const newDigits = numericValue.slice(0, otpLength - index)
    setDigits((current) => {
      const next = [...current]
      newDigits.split('').forEach((digit, offset) => {
        next[index + offset] = digit
      })
      return next
    })
    setFieldErrors((current) => ({ ...current, code: '' }))
    setFormError('')
    setRequiresNewCode(false)
    const nextIndex = Math.min(index + newDigits.length, otpLength - 1)
    otpInputs.current[nextIndex]?.focus()
  }

  function handleOtpPaste(index, event) {
    const pastedDigits = event.clipboardData.getData('text').replace(/\D/g, '')
    if (!pastedDigits) return

    event.preventDefault()
    updateDigits(index, pastedDigits)
    otpInputs.current[Math.min(index + pastedDigits.length, otpLength - 1)]?.focus()
  }

  function handleOtpKeyDown(index, event) {
    if (event.key === 'Backspace') {
      event.preventDefault()
      if (digits[index]) {
        setDigits((current) => current.map((digit, digitIndex) => (
          digitIndex === index ? '' : digit
        )))
      } else if (index > 0) {
        setDigits((current) => current.map((digit, digitIndex) => (
          digitIndex === index - 1 ? '' : digit
        )))
        otpInputs.current[index - 1]?.focus()
      }
    } else if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault()
      otpInputs.current[index - 1]?.focus()
    } else if (event.key === 'ArrowRight' && index < otpLength - 1) {
      event.preventDefault()
      otpInputs.current[index + 1]?.focus()
    }
  }

  function validatePasswordFields() {
    const errors = {}
    if (code.length !== otpLength) {
      errors.code = 'Enter the 6-digit reset code from your email.'
    }
    errors.password = getPasswordError(password)
    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your new password.'
    } else if (confirmPassword !== password) {
      errors.confirmPassword = 'Passwords do not match.'
    }
    Object.keys(errors).forEach((key) => {
      if (!errors[key]) delete errors[key]
    })
    setFieldErrors(errors)
    return errors
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting.current || isSubmitting) return

    const errors = validatePasswordFields()
    setFormError('')
    setNotice('')
    setRequiresNewCode(false)

    if (Object.keys(errors).length > 0) {
      if (errors.code) otpInputs.current[0]?.focus()
      else if (errors.password) passwordInput.current?.focus()
      else confirmInput.current?.focus()
      return
    }

    submitting.current = true
    setIsSubmitting(true)

    try {
      const { data } = await clientAuthApi.post('/reset-password', {
        email,
        code,
        password,
      })

      if (data?.success !== true) {
        throw new Error('FreelanceHub could not reset the password.')
      }

      setDigits(Array(otpLength).fill(''))
      setPassword('')
      setConfirmPassword('')
      setEmail('')
      setFieldErrors({})
      setFormError('')
      setNotice('')
      setExpiresAt(null)
      setResendAvailableAt(null)
      clearClientSession()
      setIsComplete(true)
      navigate('/client/reset-password', {
        replace: true,
        state: { passwordResetComplete: true },
      })
    } catch (error) {
      const result = getResetError(error)
      setFormError(result.message)
      setRequiresNewCode(result.needsNewCode)
    } finally {
      submitting.current = false
      setIsSubmitting(false)
    }
  }

  async function handleResend() {
    if (resending.current || isResending || isResendCoolingDown) return

    resending.current = true
    setIsResending(true)
    setFormError('')
    setNotice('')
    setRequiresNewCode(false)
    const requestStartedAt = Date.now()

    try {
      const { data } = await clientAuthApi.post('/forgot-password', { email })
      if (data?.success !== true) {
        throw new Error('FreelanceHub could not request a new reset code.')
      }

      const nextExpiresAt = requestStartedAt + otpLifetimeMs
      const nextResendAvailableAt = Date.now() + resendCooldownMs
      setExpiresAt(nextExpiresAt)
      setResendAvailableAt(nextResendAvailableAt)
      setClockNow(Date.now())
      setDigits(Array(otpLength).fill(''))
      setNotice('If an account exists for this email, a new reset code will be sent.')
      navigate(`${location.pathname}${location.search}`, {
        replace: true,
        state: {
          ...(location.state || {}),
          email,
          expiresAt: nextExpiresAt,
          resendAvailableAt: nextResendAvailableAt,
        },
      })
    } catch (error) {
      setFormError(getRequestError(error))
    } finally {
      resending.current = false
      setIsResending(false)
    }
  }

  function goToLogin() {
    navigate('/client/login', {
      replace: true,
      state: { message: 'Your password has been reset. You can now sign in.' },
    })
  }

  if (!isComplete && !emailPattern.test(email)) {
    return (
      <Navigate
        to="/client/forgot-password"
        replace
        state={{ message: 'Request a reset code before continuing.' }}
      />
    )
  }

  return (
    <AuthLayout
      role="client-reset-password"
      title={(
        <>
          Create a New Password.
          <br />
          <span className="reset-password__title-accent">
            Recover Your Account.
          </span>
        </>
      )}
      description="Choose a strong password to secure your FreelanceHub account and get back to work."
      illustration={<ResetIllustration />}
    >
      {isComplete ? (
        <section className="reset-password-success" aria-labelledby="reset-success-title">
          <motion.span
            className="reset-password-success__icon"
            initial={prefersReducedMotion ? false : { scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.35, ease: 'easeOut' }}
          >
            <CheckCircle2 aria-hidden="true" size={45} />
          </motion.span>
          <h2 className="auth-form-title" id="reset-success-title">
            Password Reset Successful!
          </h2>
          <p>
            Your password has been updated successfully. You can now log in with your new password.
          </p>
          <p className="reset-password-success__countdown" role="status" aria-live="polite">
            Redirecting to login in {redirectSeconds} seconds...
          </p>
          <motion.button
            className="auth-submit-button recovery-submit"
            type="button"
            onClick={goToLogin}
            whileHover={!prefersReducedMotion ? { y: -2 } : undefined}
            whileTap={!prefersReducedMotion ? { scale: 0.99 } : undefined}
          >
            Go to Login
            <ArrowRight aria-hidden="true" size={19} />
          </motion.button>
        </section>
      ) : (
        <>
          <div className="recovery-card-heading reset-password-card-heading">
            <span className="recovery-card-heading__icon">
              <KeyRound aria-hidden="true" size={25} />
            </span>
            <p className="reset-password-step">Verify Your Email</p>
            <h2 className="auth-form-title">Reset Password</h2>
            <p className="auth-form-subtitle">
              Enter the code sent to your email and choose a new password.
            </p>
          </div>

          <div className="reset-password-email" aria-label={`Recovery email ${maskEmail(email)}`}>
            <Mail aria-hidden="true" size={17} />
            <span>For <strong>{maskEmail(email)}</strong></span>
          </div>

          <p className="reset-password-neutral" role="status">
            If an account exists for this email, you will receive a reset code.
          </p>

          {notice && (
            <p className="reset-password-notice" role="status">
              {notice}
            </p>
          )}
          {formError && (
            <p className="auth-error recovery-form-error" role="alert">
              {formError}
            </p>
          )}

          <form className="reset-password-form" onSubmit={handleSubmit} noValidate>
            <div className="reset-password-form__group">
              <label className="auth-label" htmlFor="reset-code-0">
                6-Digit Reset Code
              </label>
              <OtpFields
                digits={digits}
                onChange={updateDigits}
                onPaste={handleOtpPaste}
                onKeyDown={handleOtpKeyDown}
                refs={otpInputs}
                error={Boolean(fieldErrors.code)}
              />
              {fieldErrors.code ? (
                <p className="recovery-field-error" id="reset-code-error" role="alert">
                  {fieldErrors.code}
                </p>
              ) : (
                <p className="reset-password-hint" id="reset-code-hint">
                  {expirationRemaining !== null
                    ? clockNow === 0 || expirationRemaining > 0
                      ? `Code expires in ${formatTime(clockNow ? expirationRemaining : otpLifetimeMs)}.`
                      : 'This code may have expired. Request a new one if it does not work.'
                    : 'Enter the 6-digit code from your email.'}
                </p>
              )}
            </div>

            <div className="reset-password-form__group">
              <label className="auth-label" htmlFor="reset-new-password">
                New Password
              </label>
              <div className="reset-password-input-wrap">
                <LockKeyhole aria-hidden="true" size={18} />
                <input
                  ref={passwordInput}
                  className="auth-input"
                  id="reset-new-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Enter new password"
                  value={password}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={
                    fieldErrors.password
                      ? 'reset-password-rules reset-new-password-error'
                      : 'reset-password-rules'
                  }
                  onChange={(event) => {
                    const nextPassword = event.target.value
                    setPassword(nextPassword)
                    setFormError('')
                    setFieldErrors((current) => ({
                      ...current,
                      password: current.password ? getPasswordError(nextPassword) : '',
                      confirmPassword: confirmPassword
                        ? confirmPassword === nextPassword
                          ? ''
                          : 'Passwords do not match.'
                        : current.confirmPassword,
                    }))
                  }}
                  required
                />
                <button
                  className="reset-password-visibility"
                  type="button"
                  aria-label={showPassword ? 'Hide new password' : 'Show new password'}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((visible) => !visible)}
                >
                  {showPassword
                    ? <EyeOff aria-hidden="true" size={18} />
                    : <Eye aria-hidden="true" size={18} />}
                </button>
              </div>
              <div className={`reset-password-strength reset-password-strength--${passwordStrength.label.toLowerCase()}`}>
                <span className="reset-password-strength__label">
                  Password strength: <strong>{passwordStrength.label}</strong>
                </span>
                <span
                  className="reset-password-strength__track"
                  role="img"
                  aria-label={`Password strength ${passwordStrength.label}`}
                >
                  {[1, 2, 3].map((level) => (
                    <i
                      className={level <= passwordStrength.level ? 'is-active' : ''}
                      key={level}
                    />
                  ))}
                </span>
              </div>
              <ul className="reset-password-rules" id="reset-password-rules">
                <li className={password.length >= 8 ? 'is-met' : ''}>
                  <Check aria-hidden="true" size={14} />
                  At least 8 characters
                </li>
                <li className={password && passwordBytes <= 72 ? 'is-met' : ''}>
                  <Check aria-hidden="true" size={14} />
                  No more than 72 UTF-8 bytes
                </li>
              </ul>
              {fieldErrors.password && (
                <p className="recovery-field-error" id="reset-new-password-error" role="alert">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <div className="reset-password-form__group reset-password-form__group--confirm">
              <label className="auth-label" htmlFor="reset-confirm-password">
                Confirm New Password
              </label>
              <div className="reset-password-input-wrap">
                <LockKeyhole aria-hidden="true" size={18} />
                <input
                  ref={confirmInput}
                  className="auth-input"
                  id="reset-confirm-password"
                  name="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  aria-invalid={Boolean(fieldErrors.confirmPassword)}
                  aria-describedby={
                    fieldErrors.confirmPassword
                      ? 'reset-confirm-password-error'
                      : passwordsMatch
                        ? 'reset-password-match'
                        : undefined
                  }
                  onChange={(event) => {
                    const nextConfirmation = event.target.value
                    setConfirmPassword(nextConfirmation)
                    setFormError('')
                    setFieldErrors((current) => ({
                      ...current,
                      confirmPassword: !nextConfirmation
                        ? current.confirmPassword
                        : nextConfirmation === password
                          ? ''
                          : 'Passwords do not match.',
                    }))
                  }}
                  required
                />
                <button
                  className="reset-password-visibility"
                  type="button"
                  aria-label={showConfirmPassword ? 'Hide confirmation password' : 'Show confirmation password'}
                  aria-pressed={showConfirmPassword}
                  onClick={() => setShowConfirmPassword((visible) => !visible)}
                >
                  {showConfirmPassword
                    ? <EyeOff aria-hidden="true" size={18} />
                    : <Eye aria-hidden="true" size={18} />}
                </button>
              </div>
              {fieldErrors.confirmPassword && (
                <p className="recovery-field-error" id="reset-confirm-password-error" role="alert">
                  {fieldErrors.confirmPassword}
                </p>
              )}
              {passwordsMatch && !fieldErrors.confirmPassword && (
                <p className="reset-password-match" id="reset-password-match" role="status">
                  <CheckCircle2 aria-hidden="true" size={15} />
                  Passwords match
                </p>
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
                  Resetting password...
                </>
              ) : (
                <>
                  Reset Password
                  <ArrowRight aria-hidden="true" size={19} />
                </>
              )}
            </motion.button>
          </form>

          <div className="reset-password-actions">
            <button
              className="reset-password-resend"
              type="button"
              onClick={handleResend}
              disabled={isResending || isResendCoolingDown}
            >
              {isResending
                ? 'Requesting code...'
                : isResendCoolingDown
                  ? `Resend code in ${formatTime(clockNow ? resendRemaining : resendCooldownMs)}`
                  : 'Resend reset code'}
            </button>
            {requiresNewCode && (
              <button
                className="reset-password-request-new"
                type="button"
                onClick={handleResend}
                disabled={isResending || isResendCoolingDown}
              >
                Request a new OTP
              </button>
            )}
            <Link
              className="auth-link"
              to="/client/forgot-password"
              state={{ email }}
            >
              Change email address
            </Link>
            <Link className="auth-link" to="/client/login">
              Back to Login
            </Link>
          </div>
        </>
      )}
    </AuthLayout>
  )
}

export default ResetPassword
