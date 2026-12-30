import {
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  Check,
  CheckCircle2,
  Code2,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  MessageSquare,
  Search,
  Sparkles,
  Users,
  UserRound,
} from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { isValidPhoneNumber } from 'libphonenumber-js'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AuthLayout from '../../layouts/AuthLayout.jsx'
import PhoneInput from '../../components/forms/PhoneInput.jsx'
import clientAuthApi from '../../services/clientAuthApi.js'
import { getGmailSuggestion } from '../../utils/emailAddressSuggestion.js'
import './ClientRegister.css'

const initialForm = {
  name: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
}

const benefits = [
  { label: 'Verified Freelancers', Icon: CheckCircle2 },
  { label: 'AI-Based Talent Matching', Icon: Sparkles },
  { label: 'Real-Time Collaboration', Icon: MessageSquare },
  { label: 'Easy Project Management', Icon: BriefcaseBusiness },
]

function ClientHiringIllustration() {
  return (
    <div
      className="client-register-illustration"
      role="img"
      aria-label="Illustration of a client using a laptop to find and select skilled freelancers"
    >
      <div className="client-register-illustration__ring client-register-illustration__ring--outer" />
      <div className="client-register-illustration__ring client-register-illustration__ring--inner" />
      <div className="client-register-illustration__laptop">
        <div className="client-register-illustration__screen">
          <div className="client-register-illustration__window-bar">
            <i /><i /><i />
            <span>Project workspace</span>
          </div>
          <div className="client-register-illustration__workspace">
            <div className="client-register-illustration__workspace-title">
              <strong>Find skilled talent</strong>
              <Search aria-hidden="true" size={15} />
            </div>
            <div className="client-register-illustration__profile">
              <span className="client-register-illustration__avatar">
                <UserRound aria-hidden="true" size={18} />
              </span>
              <span className="client-register-illustration__profile-copy">
                <strong>Design professional</strong>
                <i />
              </span>
              <CheckCircle2 aria-hidden="true" size={18} />
            </div>
            <div className="client-register-illustration__profile">
              <span className="client-register-illustration__avatar client-register-illustration__avatar--mint">
                <Code2 aria-hidden="true" size={17} />
              </span>
              <span className="client-register-illustration__profile-copy">
                <strong>Development expert</strong>
                <i />
              </span>
              <CheckCircle2 aria-hidden="true" size={18} />
            </div>
          </div>
        </div>
        <div className="client-register-illustration__laptop-base" />
      </div>
      <div className="client-register-illustration__float client-register-illustration__float--verified">
        <Check aria-hidden="true" size={17} />
        Verified talent
      </div>
      <div className="client-register-illustration__float client-register-illustration__float--team">
        <Users aria-hidden="true" size={18} />
        Your project team
      </div>
      <Sparkles
        aria-hidden="true"
        className="client-register-illustration__spark client-register-illustration__spark--one"
        size={21}
      />
      <Sparkles
        aria-hidden="true"
        className="client-register-illustration__spark client-register-illustration__spark--two"
        size={16}
      />
    </div>
  )
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const otpLength = 6
const otpLifetimeMs = 10 * 60 * 1000
const resendCooldownMs = 60 * 1000
const otpRateLimitMs = 15 * 60 * 1000
const formFieldOrder = ['name', 'email', 'phone', 'password', 'confirmPassword']

function getFieldError(field, values) {
  if (field === 'name') {
    const name = values.name.trim()
    if (name.length < 2 || name.length > 100) {
      return 'Enter a name between 2 and 100 characters.'
    }
  }

  if (field === 'email') {
    const email = values.email.trim().toLowerCase()
    if (!emailPattern.test(email)) return 'Enter a valid email address.'
  }

  if (field === 'phone') {
    if (
      !values.phone.startsWith('+') ||
      !isValidPhoneNumber(values.phone)
    ) {
      return 'Enter a valid phone number for the selected country.'
    }
  }

  if (field === 'password') {
    const passwordBytes = new TextEncoder().encode(values.password).length
    if (values.password.length < 8) {
      return 'Password must contain at least 8 characters.'
    }
    if (passwordBytes > 72) {
      return 'Password must not exceed 72 UTF-8 bytes.'
    }
  }

  if (field === 'confirmPassword') {
    if (!values.confirmPassword) return 'Confirm your password.'
    if (values.confirmPassword !== values.password) {
      return 'Passwords do not match.'
    }
  }

  return ''
}

function validateRegistration(values) {
  return formFieldOrder.reduce((errors, field) => {
    const error = getFieldError(field, values)
    if (error) errors[field] = error
    return errors
  }, {})
}

function getPasswordStrength(password) {
  if (!password) {
    return { score: 0, label: 'Not set', message: 'Use at least 8 characters.' }
  }

  const byteLength = new TextEncoder().encode(password).length
  if (byteLength > 72) {
    return { score: 1, label: 'Weak', message: 'This exceeds the 72-byte limit.' }
  }
  if (password.length < 8) {
    return { score: 1, label: 'Weak', message: 'Use at least 8 characters.' }
  }

  const characterGroups = [
    /[a-z]/.test(password),
    /[A-Z]/.test(password),
    /\d/.test(password),
    /[^a-zA-Z0-9]/.test(password),
  ].filter(Boolean).length
  const isStrong = password.length >= 12 && characterGroups >= 2

  return isStrong
    ? { score: 3, label: 'Strong', message: 'A longer password with good variety.' }
    : { score: 2, label: 'Medium', message: 'A longer passphrase can be stronger.' }
}

function maskEmail(email) {
  const [localPart, domain] = email.split('@')
  if (!localPart || !domain) return email
  const visiblePart = localPart.length < 3 ? localPart[0] : localPart.slice(0, 2)
  return `${visiblePart}${'*'.repeat(Math.max(3, localPart.length - visiblePart.length))}@${domain}`
}

function getBackendFieldErrors(message) {
  const lowerMessage = message.toLowerCase()
  const errors = {}

  if (
    lowerMessage.includes('account already uses') ||
    lowerMessage.includes('already being used')
  ) {
    return errors
  }

  if (lowerMessage.includes('name')) errors.name = message
  if (lowerMessage.includes('email')) errors.email = message
  if (lowerMessage.includes('phone')) errors.phone = message
  if (lowerMessage.includes('password')) {
    errors[lowerMessage.includes('match') ? 'confirmPassword' : 'password'] = message
  }

  return errors
}

function getRequestErrorMessage(error, fallback) {
  if (error.response?.data?.message) return error.response.data.message
  if (error.request) {
    return 'Unable to reach FreelanceHub. Check your connection and try again.'
  }
  return error.message || fallback
}

function formatCountdown(seconds) {
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = seconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`
}

function ClientRegister() {
  const navigate = useNavigate()
  const prefersReducedMotion = useReducedMotion()
  const otpRefs = useRef([])
  const fieldRefs = useRef({})
  const actionLock = useRef(false)
  const [form, setForm] = useState(initialForm)
  const [fieldErrors, setFieldErrors] = useState({})
  const [emailSuggestionConfirmed, setEmailSuggestionConfirmed] = useState(false)
  const [formError, setFormError] = useState('')
  const [step, setStep] = useState('register')
  const [busyAction, setBusyAction] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [registrationId, setRegistrationId] = useState('')
  const [registeredEmail, setRegisteredEmail] = useState('')
  const [otp, setOtp] = useState(Array(otpLength).fill(''))
  const [otpError, setOtpError] = useState('')
  const [otpNotice, setOtpNotice] = useState('')
  const [otpExpiresAt, setOtpExpiresAt] = useState(0)
  const [resendAvailableAt, setResendAvailableAt] = useState(0)
  const [registrationExpired, setRegistrationExpired] = useState(false)
  const [clockNow, setClockNow] = useState(0)
  const [redirectSeconds, setRedirectSeconds] = useState(3)

  const passwordStrength = getPasswordStrength(form.password)
  const resendSeconds = Math.max(
    0,
    Math.ceil((resendAvailableAt - clockNow) / 1000),
  )
  const otpSecondsRemaining = otpExpiresAt
    ? Math.max(0, Math.ceil((otpExpiresAt - clockNow) / 1000))
    : null
  const otpCode = otp.join('')
  const gmailSuggestion = getGmailSuggestion(form.email)

  useEffect(() => {
    if (step !== 'otp') return undefined

    const timer = window.setInterval(() => setClockNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [step])

  useEffect(() => {
    if (step === 'otp') otpRefs.current[0]?.focus()
  }, [step])

  useEffect(() => {
    if (step !== 'success') return undefined

    const countdown = window.setInterval(() => {
      setRedirectSeconds((seconds) => Math.max(0, seconds - 1))
    }, 1000)
    const redirect = window.setTimeout(() => {
      navigate('/client/login', {
        replace: true,
        state: { message: 'Your client account has been created successfully.' },
      })
    }, 3000)

    return () => {
      window.clearInterval(countdown)
      window.clearTimeout(redirect)
    }
  }, [navigate, step])

  const handleFormChange = (event) => {
    const { name, value } = event.target
    const nextForm = { ...form, [name]: value }
    setForm(nextForm)
    if (name === 'email') setEmailSuggestionConfirmed(false)
    setFieldErrors((currentErrors) => {
      const nextErrors = { ...currentErrors }
      if (currentErrors[name]) {
        nextErrors[name] = getFieldError(name, nextForm)
      }
      if (name === 'password' && nextForm.confirmPassword) {
        nextErrors.confirmPassword = getFieldError('confirmPassword', nextForm)
      }
      return nextErrors
    })
    setFormError('')
  }

  const handlePhoneChange = (phone) => {
    const nextForm = { ...form, phone }
    setForm(nextForm)
    setFieldErrors((currentErrors) => (
      currentErrors.phone
        ? { ...currentErrors, phone: getFieldError('phone', nextForm) }
        : currentErrors
    ))
    setFormError('')
  }

  const handleFieldBlur = (field) => {
    setFieldErrors((currentErrors) => ({
      ...currentErrors,
      [field]: getFieldError(field, form),
    }))
  }

  const showVerificationStep = (data, email, deliveryOverride) => {
    const now = Date.now()
    const delivery = deliveryOverride || data.delivery?.email

    setRegistrationId(data.registrationId)
    setRegisteredEmail(email)
    setOtp(Array(otpLength).fill(''))
    setOtpError(delivery === 'failed' ? data.message || '' : '')
    setOtpNotice(
      delivery === 'waiting'
        ? 'A verification code may already be active. Resend will be available after the cooldown.'
        : data.message || 'Enter the 6-digit code sent to your email address.',
    )
    setOtpExpiresAt(delivery === 'sent' ? now + otpLifetimeMs : 0)
    setResendAvailableAt(
      delivery === 'failed' ? now : now + resendCooldownMs,
    )
    setClockNow(now)
    setRegistrationExpired(false)
    setStep('otp')
  }

  const showRegistrationSuccess = () => {
    setForm(initialForm)
    setFieldErrors({})
    setShowPassword(false)
    setShowConfirmPassword(false)
    setOtp(Array(otpLength).fill(''))
    setRegistrationId('')
    setRegisteredEmail('')
    setFormError('')
    setOtpError('')
    setOtpNotice('')
    setOtpExpiresAt(0)
    setResendAvailableAt(0)
    setRegistrationExpired(false)
    setClockNow(0)
    setRedirectSeconds(3)
    setStep('success')
  }

  const beginRegistration = async (event) => {
    event.preventDefault()
    if (busyAction || actionLock.current) return

    setFormError('')
    const nextErrors = validateRegistration(form)
    setFieldErrors(nextErrors)
    const firstInvalidField = formFieldOrder.find((field) => nextErrors[field])
    if (firstInvalidField) {
      window.requestAnimationFrame(() => {
        const invalidInput = firstInvalidField === 'phone'
          ? document.getElementById('client-register-phone')
          : fieldRefs.current[firstInvalidField]
        invalidInput?.focus()
      })
      return
    }

    if (gmailSuggestion && !emailSuggestionConfirmed) return

    actionLock.current = true
    setBusyAction('register')
    const normalizedEmail = form.email.trim().toLowerCase()
    try {
      const { data } = await clientAuthApi.post('/register', {
        name: form.name.trim(),
        email: normalizedEmail,
        phone: form.phone.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
      })

      if (data.success && data.emailVerified && data.registrationComplete) {
        showRegistrationSuccess()
        return
      }

      if (!data.registrationId) {
        throw new Error(data.message || 'Registration session was not returned by the server.')
      }

      showVerificationStep(data, normalizedEmail)
    } catch (requestError) {
      const responseData = requestError.response?.data
      const message = getRequestErrorMessage(
        requestError,
        'Registration failed. Please try again.',
      )

      if (
        requestError.response?.status === 503 &&
        responseData?.registrationId &&
        responseData.emailVerified === false
      ) {
        showVerificationStep(responseData, normalizedEmail, 'failed')
        setOtpError(message)
      } else {
        setFormError(message)
        setFieldErrors(getBackendFieldErrors(message))
      }
    } finally {
      actionLock.current = false
      setBusyAction('')
    }
  }

  const updateOtpAt = (startIndex, rawValue) => {
    const digits = rawValue.replace(/\D/g, '').slice(0, otpLength)
    if (!digits) {
      setOtp((currentOtp) =>
        currentOtp.map((digit, index) => (index === startIndex ? '' : digit)),
      )
      return
    }

    const nextOtp = [...otp]
    digits.split('').forEach((digit, offset) => {
      const index = startIndex + offset
      if (index < otpLength) nextOtp[index] = digit
    })
    setOtp(nextOtp)
    setOtpError('')
    setOtpNotice('')
    otpRefs.current[Math.min(startIndex + digits.length, otpLength - 1)]?.focus()
  }

  const handleOtpPaste = (event, index) => {
    const pastedCode = event.clipboardData
      .getData('text')
      .replace(/\D/g, '')
      .slice(0, otpLength)
    if (!pastedCode) return

    event.preventDefault()
    updateOtpAt(index, pastedCode)
  }

  const handleOtpKeyDown = (event, index) => {
    if (event.key === 'Backspace' && !otp[index] && index > 0) {
      event.preventDefault()
      setOtp((currentOtp) =>
        currentOtp.map((digit, currentIndex) =>
          currentIndex === index - 1 ? '' : digit,
        ),
      )
      otpRefs.current[index - 1]?.focus()
    } else if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault()
      otpRefs.current[index - 1]?.focus()
    } else if (event.key === 'ArrowRight' && index < otpLength - 1) {
      event.preventDefault()
      otpRefs.current[index + 1]?.focus()
    }
  }

  const verifyEmail = async (event) => {
    event.preventDefault()
    if (busyAction || actionLock.current || registrationExpired) return
    if (otpCode.length !== otpLength) {
      setOtpError('Enter the 6-digit verification code.')
      return
    }
    if (otpExpiresAt && Date.now() >= otpExpiresAt) {
      setOtpError('That code has expired. Request a new code to continue.')
      return
    }

    actionLock.current = true
    setBusyAction('verify')
    setOtpError('')
    setOtpNotice('')
    try {
      const { data } = await clientAuthApi.post('/register/verify-email', {
        registrationId,
        code: otpCode,
      })

      if (
        data.success &&
        data.emailVerified &&
        (data.completed || data.registrationComplete)
      ) {
        showRegistrationSuccess()
      } else {
        setOtpNotice(data.message || 'Email verification is complete.')
      }
    } catch (requestError) {
      const message = getRequestErrorMessage(
        requestError,
        'Unable to verify this code. Please try again.',
      )
      setOtpError(message)
      if (requestError.response?.status === 410) {
        setRegistrationExpired(true)
        setOtpExpiresAt(0)
        setResendAvailableAt(0)
      }
    } finally {
      actionLock.current = false
      setBusyAction('')
    }
  }

  const resendEmailCode = async () => {
    if (
      busyAction ||
      actionLock.current ||
      registrationExpired ||
      resendSeconds > 0 ||
      !registrationId
    ) {
      return
    }

    actionLock.current = true
    setBusyAction('resend')
    setOtpError('')
    setOtpNotice('')
    try {
      const { data } = await clientAuthApi.post('/register/resend-email', {
        registrationId,
      })

      setOtpNotice(data.message || 'Check your email for the verification code.')
      if (data.sent) {
        const now = Date.now()
        setOtp(Array(otpLength).fill(''))
        setOtpExpiresAt(now + otpLifetimeMs)
        setResendAvailableAt(now + resendCooldownMs)
        setClockNow(now)
        otpRefs.current[0]?.focus()
      } else {
        setResendAvailableAt(Date.now() + resendCooldownMs)
        setClockNow(Date.now())
      }
    } catch (requestError) {
      const message = getRequestErrorMessage(
        requestError,
        'Unable to resend the verification code. Please try again.',
      )
      setOtpError(message)
      if (requestError.response?.status === 410) {
        setRegistrationExpired(true)
        setOtpExpiresAt(0)
        setResendAvailableAt(0)
      } else if (requestError.response?.status === 503) {
        setResendAvailableAt(Date.now())
        setClockNow(Date.now())
      } else if (requestError.response?.status === 429) {
        const now = Date.now()
        setResendAvailableAt(now + otpRateLimitMs)
        setClockNow(now)
      }
    } finally {
      actionLock.current = false
      setBusyAction('')
    }
  }

  const startOver = () => {
    setStep('register')
    setRegistrationId('')
    setRegisteredEmail('')
    setOtp(Array(otpLength).fill(''))
    setOtpError('')
    setOtpNotice('')
    setOtpExpiresAt(0)
    setResendAvailableAt(0)
    setRegistrationExpired(false)
    setFormError('')
  }

  const goToLogin = () => {
    navigate('/client/login', {
      replace: true,
      state: { message: 'Your client account has been created successfully.' },
    })
  }

  const formTitle = step === 'register'
    ? 'Create Client Account'
    : step === 'otp'
      ? 'Verify Your Email'
      : 'Registration Successful!'
  const formSubtitle = step === 'register'
    ? 'Start hiring talented professionals today.'
    : step === 'otp'
      ? 'Complete email verification to finish registration.'
      : 'Your client account has been created successfully.'
  const confirmPasswordMatches =
    Boolean(form.confirmPassword) &&
    form.confirmPassword === form.password &&
    !fieldErrors.confirmPassword

  return (
    <AuthLayout
      title={(
        <>
          Find the <span className="client-register-title-highlight">Right Talent</span>
          <br />
          for Your Project.
        </>
      )}
      description="Join FreelanceHub to discover skilled professionals, manage your projects and collaborate with confidence."
      illustration={<ClientHiringIllustration />}
      benefits={benefits}
      role="client"
      formTitle={formTitle}
      formSubtitle={formSubtitle}
    >
      {step === 'register' && (
        <>
          {formError && <p className="auth-error" role="alert">{formError}</p>}

          <form className="client-register-form" noValidate onSubmit={beginRegistration}>
            <div className="client-register-form__grid">
              <div className="auth-form-group">
                <label className="auth-label" htmlFor="client-register-name">Full Name</label>
                <div className="client-register-input-wrap">
                  <UserRound aria-hidden="true" size={17} />
                  <input
                    autoComplete="name"
                    className="auth-input"
                    id="client-register-name"
                    maxLength={100}
                    name="name"
                    onBlur={() => handleFieldBlur('name')}
                    onChange={handleFormChange}
                    placeholder="Enter full name"
                    ref={(element) => { fieldRefs.current.name = element }}
                    value={form.name}
                    aria-invalid={Boolean(fieldErrors.name)}
                    aria-describedby={fieldErrors.name ? 'client-register-name-error' : undefined}
                    required
                  />
                </div>
                {fieldErrors.name && <span className="client-register-field__error" id="client-register-name-error">{fieldErrors.name}</span>}
              </div>

              <div className="auth-form-group">
                <label className="auth-label" htmlFor="client-register-email">Email Address</label>
                <div className="client-register-input-wrap">
                  <Mail aria-hidden="true" size={17} />
                  <input
                    autoComplete="email"
                    className="auth-input"
                    id="client-register-email"
                    name="email"
                    onBlur={() => handleFieldBlur('email')}
                    onChange={handleFormChange}
                    placeholder="Enter email address"
                    ref={(element) => { fieldRefs.current.email = element }}
                    type="email"
                    value={form.email}
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={[
                      fieldErrors.email ? 'client-register-email-error' : '',
                      gmailSuggestion && !emailSuggestionConfirmed
                        ? 'client-register-email-suggestion'
                        : '',
                    ].filter(Boolean).join(' ') || undefined}
                    required
                  />
                </div>
                {fieldErrors.email && <span className="client-register-field__error" id="client-register-email-error">{fieldErrors.email}</span>}
                {gmailSuggestion && !emailSuggestionConfirmed && (
                  <div
                    className="client-register-field__hint"
                    id="client-register-email-suggestion"
                    role="status"
                  >
                    <span>Did you mean @gmail.com?</span>
                    <button
                      className="auth-link"
                      onClick={() => {
                        setForm((currentForm) => ({
                          ...currentForm,
                          email: gmailSuggestion,
                        }))
                        setFieldErrors((currentErrors) => ({
                          ...currentErrors,
                          email: '',
                        }))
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

              <div className="auth-form-group client-register-field--full">
                <label className="auth-label" htmlFor="client-register-phone">Phone Number</label>
                <PhoneInput
                  describedBy="client-register-phone-hint"
                  defaultCountry="IN"
                  error={fieldErrors.phone}
                  id="client-register-phone"
                  onBlur={() => handleFieldBlur('phone')}
                  onChange={handlePhoneChange}
                  placeholder="Enter phone number"
                  required
                  value={form.phone}
                />
                <span className="client-register-field__hint" id="client-register-phone-hint">
                  Enter a valid number for the selected country.
                </span>
              </div>

              <div className="auth-form-group">
                <label className="auth-label" htmlFor="client-register-password">Password</label>
                <div className="auth-password-wrapper client-register-password">
                  <LockKeyhole aria-hidden="true" size={17} />
                  <input
                    autoComplete="new-password"
                    className="auth-input"
                    id="client-register-password"
                    name="password"
                    onBlur={() => handleFieldBlur('password')}
                    onChange={handleFormChange}
                    placeholder="Enter password"
                    ref={(element) => { fieldRefs.current.password = element }}
                    type={showPassword ? 'text' : 'password'}
                    value={form.password}
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={`client-password-strength client-password-rules${fieldErrors.password ? ' client-register-password-error' : ''}`}
                    required
                  />
                  <button
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((visible) => !visible)}
                    type="button"
                  >
                    {showPassword
                      ? <EyeOff aria-hidden="true" size={18} />
                      : <Eye aria-hidden="true" size={18} />}
                  </button>
                </div>
              </div>

              <div className="auth-form-group">
                <label className="auth-label" htmlFor="client-register-confirm-password">Confirm Password</label>
                <div className="auth-password-wrapper client-register-password">
                  <LockKeyhole aria-hidden="true" size={17} />
                  <input
                    autoComplete="new-password"
                    className="auth-input"
                    id="client-register-confirm-password"
                    name="confirmPassword"
                    onBlur={() => handleFieldBlur('confirmPassword')}
                    onChange={handleFormChange}
                    placeholder="Confirm password"
                    ref={(element) => { fieldRefs.current.confirmPassword = element }}
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={form.confirmPassword}
                    aria-invalid={Boolean(fieldErrors.confirmPassword)}
                    aria-describedby={
                      fieldErrors.confirmPassword
                        ? 'client-register-confirm-password-error'
                        : confirmPasswordMatches
                          ? 'client-register-password-match'
                          : undefined
                    }
                    required
                  />
                  <button
                    aria-label={showConfirmPassword ? 'Hide confirmation password' : 'Show confirmation password'}
                    aria-pressed={showConfirmPassword}
                    onClick={() => setShowConfirmPassword((visible) => !visible)}
                    type="button"
                  >
                    {showConfirmPassword
                      ? <EyeOff aria-hidden="true" size={18} />
                      : <Eye aria-hidden="true" size={18} />}
                  </button>
                </div>
                {fieldErrors.confirmPassword && <span className="client-register-field__error" id="client-register-confirm-password-error">{fieldErrors.confirmPassword}</span>}
                {confirmPasswordMatches && (
                  <span className="client-register-confirm-match" id="client-register-password-match" role="status">
                    <CheckCircle2 aria-hidden="true" size={15} />
                    Passwords match
                  </span>
                )}
              </div>

              <div className="client-register-password-feedback client-register-field--full">
                <div
                  aria-label={`Password strength: ${passwordStrength.label}`}
                  className={`client-password-strength client-password-strength--${passwordStrength.label.toLowerCase().replace(' ', '-')}`}
                  id="client-password-strength"
                  role="meter"
                  aria-valuemin={0}
                  aria-valuemax={3}
                  aria-valuenow={passwordStrength.score}
                  aria-valuetext={passwordStrength.label}
                >
                  <span className={`client-password-strength__bar${passwordStrength.score >= 1 ? ' is-filled' : ''}`} />
                  <span className={`client-password-strength__bar${passwordStrength.score >= 2 ? ' is-filled' : ''}`} />
                  <span className={`client-password-strength__bar${passwordStrength.score >= 3 ? ' is-filled' : ''}`} />
                  <strong>{passwordStrength.label}</strong>
                  <span className="client-password-strength__message">{passwordStrength.message}</span>
                </div>
                <span className="client-register-field__hint" id="client-password-rules">
                  Password must contain at least 8 characters and no more than 72 UTF-8 bytes.
                </span>
                {fieldErrors.password && <span className="client-register-field__error" id="client-register-password-error">{fieldErrors.password}</span>}
              </div>
            </div>

            <button
              className="auth-submit-button client-register-submit"
              disabled={Boolean(busyAction)}
              type="submit"
            >
              {busyAction === 'register' ? (
                <>
                  <span className="client-register-spinner" aria-hidden="true" />
                  Creating Account...
                </>
              ) : (
                <>
                  Create Account <ArrowRight aria-hidden="true" size={18} />
                </>
              )}
            </button>
          </form>

          <div className="client-register-card__links">
            <p>
              Already have an account? <Link className="auth-link" to="/client/login">Login</Link>
            </p>
            <p>
              Want to work as a freelancer?{' '}
              <Link className="auth-link" to="/freelancer/register">Register as Freelancer</Link>
            </p>
          </div>
        </>
      )}

      {step === 'otp' && (
        <div className="client-register-otp">
          <motion.span
            className="client-register-otp__icon"
            initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.8, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.35 }}
          >
            <Mail aria-hidden="true" size={27} />
          </motion.span>
          <p className="client-register-otp__description">
            Enter the verification code sent to <strong>{maskEmail(registeredEmail)}</strong>.
          </p>

          {otpNotice && <p className="client-register-otp__notice" role="status">{otpNotice}</p>}
          {otpError && <p className="auth-error" id="client-register-otp-error" role="alert">{otpError}</p>}

          <form className="client-register-otp__form" noValidate onSubmit={verifyEmail}>
            <fieldset className="client-register-otp__fieldset">
              <legend>6-digit email verification code</legend>
              <div className="client-register-otp__inputs">
                {Array.from({ length: otpLength }, (_, index) => (
                  <input
                    aria-label={`Verification code digit ${index + 1} of ${otpLength}`}
                    aria-describedby={otpError ? 'client-register-otp-error' : undefined}
                    aria-invalid={Boolean(otpError)}
                    autoComplete={index === 0 ? 'one-time-code' : 'off'}
                    inputMode="numeric"
                    key={index}
                    maxLength={otpLength}
                    onChange={(event) => updateOtpAt(index, event.target.value)}
                    onKeyDown={(event) => handleOtpKeyDown(event, index)}
                    onPaste={(event) => handleOtpPaste(event, index)}
                    ref={(element) => { otpRefs.current[index] = element }}
                    value={otp[index]}
                  />
                ))}
              </div>
            </fieldset>

            <div className="client-register-otp__timer">
              {otpExpiresAt
                ? otpSecondsRemaining > 0
                  ? `Code expires in ${formatCountdown(otpSecondsRemaining)}`
                  : 'This code has expired. Request a new one.'
                : 'Verification codes expire 10 minutes after delivery.'}
            </div>

            <button
              className="auth-submit-button client-register-submit"
              disabled={
                Boolean(busyAction) ||
                registrationExpired ||
                (otpExpiresAt > 0 && otpSecondsRemaining === 0)
              }
              type="submit"
            >
              {busyAction === 'verify' ? (
                <>
                  <span className="client-register-spinner" aria-hidden="true" />
                  Verifying...
                </>
              ) : (
                <>Verify OTP <ArrowRight aria-hidden="true" size={18} /></>
              )}
            </button>
          </form>

          <div className="client-register-otp__resend">
            <span>Didn&apos;t receive the code?</span>
            <button
              disabled={
                Boolean(busyAction) ||
                registrationExpired ||
                resendSeconds > 0
              }
              onClick={resendEmailCode}
              type="button"
            >
              {busyAction === 'resend'
                ? (
                  <>
                    <span className="client-register-spinner client-register-spinner--inline" aria-hidden="true" />
                    Sending...
                  </>
                )
                : resendSeconds > 0
                  ? `Resend code in ${formatCountdown(resendSeconds)}`
                  : 'Resend OTP'}
            </button>
          </div>
          {registrationExpired && (
            <button
              className="client-register-otp__start-over"
              disabled={Boolean(busyAction)}
              onClick={startOver}
              type="button"
            >
              Start registration again
            </button>
          )}
          <button
            className="client-register-otp__back"
            disabled={Boolean(busyAction)}
            onClick={startOver}
            type="button"
          >
            <ArrowLeft aria-hidden="true" size={16} />
            Back to registration details
          </button>
        </div>
      )}

      {step === 'success' && (
        <motion.div
          className="client-register-success"
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.36 }}
        >
          <motion.span
            className="client-register-success__check"
            initial={prefersReducedMotion ? false : { scale: 0.7 }}
            animate={{ scale: 1 }}
            transition={{
              type: 'spring',
              stiffness: 220,
              damping: 16,
              duration: prefersReducedMotion ? 0 : undefined,
            }}
          >
            <Check aria-hidden="true" size={40} strokeWidth={2.5} />
          </motion.span>
          <p>
            Your client account has been created successfully. You can now log in and start hiring freelancers.
          </p>
          <button className="auth-submit-button client-register-submit" onClick={goToLogin} type="button">
            Go to Login <ArrowRight aria-hidden="true" size={18} />
          </button>
          <span className="client-register-success__redirect" role="status">
            Redirecting to login in {redirectSeconds} {redirectSeconds === 1 ? 'second' : 'seconds'}...
          </span>
        </motion.div>
      )}
    </AuthLayout>
  )
}

export default ClientRegister
