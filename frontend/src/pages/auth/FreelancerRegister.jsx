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
  Plus,
  Search,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { isValidPhoneNumber } from 'libphonenumber-js'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import PhoneInput from '../../components/forms/PhoneInput.jsx'
import AuthLayout from '../../layouts/AuthLayout.jsx'
import freelancerAuthApi from '../../services/freelancerAuthApi.js'
import { getGmailSuggestion } from '../../utils/emailAddressSuggestion.js'
import './ClientRegister.css'
import './FreelancerRegister.css'

const initialForm = {
  name: '',
  email: '',
  phone: '',
  linkedinUrl: '',
  githubUrl: '',
  password: '',
  confirmPassword: '',
}
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const skillOptions = [
  'JavaScript', 'TypeScript', 'React', 'Node.js', 'Python', 'Java', 'C#',
  'PHP', 'HTML', 'CSS', 'UI/UX Design', 'Figma', 'Graphic Design',
  'Content Writing', 'Copywriting', 'SEO', 'Digital Marketing', 'Data Analysis',
  'Machine Learning', 'WordPress', 'MongoDB', 'PostgreSQL', 'AWS', 'Testing',
]
const otpLength = 6
const otpLifetimeMs = 10 * 60 * 1000
const resendCooldownMs = 60 * 1000
const otpRateLimitMs = 15 * 60 * 1000
const formFieldOrder = ['name', 'email', 'phone', 'skills', 'linkedinUrl', 'githubUrl', 'password', 'confirmPassword']

const benefits = [
  'Find Relevant Projects',
  'Showcase Your Skills',
  'Connect with Clients',
  'Grow Your Earnings',
]

function FreelancerIllustration() {
  return (
    <div
      className="client-register-illustration"
      role="img"
      aria-label="Illustration of a freelancer showcasing project skills on a laptop"
    >
      <div className="client-register-illustration__ring client-register-illustration__ring--outer" />
      <div className="client-register-illustration__ring client-register-illustration__ring--inner" />
      <div className="client-register-illustration__laptop">
        <div className="client-register-illustration__screen">
          <div className="client-register-illustration__window-bar">
            <i /><i /><i />
            <span>Freelancer workspace</span>
          </div>
          <div className="client-register-illustration__workspace">
            <div className="client-register-illustration__workspace-title">
              <strong>Projects for you</strong>
              <Search aria-hidden="true" size={15} />
            </div>
            <div className="client-register-illustration__profile">
              <span className="client-register-illustration__avatar">
                <Code2 aria-hidden="true" size={18} />
              </span>
              <span className="client-register-illustration__profile-copy">
                <strong>Showcase your skills</strong>
                <i />
              </span>
              <CheckCircle2 aria-hidden="true" size={18} />
            </div>
            <div className="client-register-illustration__profile">
              <span className="client-register-illustration__avatar client-register-illustration__avatar--mint">
                <Sparkles aria-hidden="true" size={17} />
              </span>
              <span className="client-register-illustration__profile-copy">
                <strong>Grow your career</strong>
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
        Find new projects
      </div>
      <div className="client-register-illustration__float client-register-illustration__float--team">
        <Sparkles aria-hidden="true" size={18} />
        Grow your career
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

function getFieldError(field, values, skills) {
  if (field === 'name') {
    const name = values.name.trim()
    if (name.length < 2 || name.length > 100) {
      return 'Enter a name between 2 and 100 characters.'
    }
  }

  if (field === 'email' && !emailPattern.test(values.email.trim().toLowerCase())) {
    return 'Enter a valid email address.'
  }

  if (field === 'phone' && (!values.phone.startsWith('+') || !isValidPhoneNumber(values.phone))) {
    return 'Enter a valid phone number for the selected country.'
  }

  if (field === 'skills') {
    const value = skills.join(', ')
    if (value.length < 2 || value.length > 500) {
      return 'Enter skills totaling between 2 and 500 characters.'
    }
  }

  if (field === 'linkedinUrl' && !isValidProfileUrl(values.linkedinUrl, ['linkedin.com', 'www.linkedin.com'])) {
    return 'Enter a valid HTTPS LinkedIn profile URL.'
  }

  if (field === 'githubUrl' && !isValidProfileUrl(values.githubUrl, ['github.com'])) {
    return 'Enter a valid HTTPS GitHub profile URL.'
  }

  if (field === 'password') {
    const passwordBytes = new TextEncoder().encode(values.password).length
    if (values.password.length < 8 || passwordBytes > 72) return 'Invalid password.'
  }

  if (field === 'confirmPassword') {
    if (!values.confirmPassword) return 'Confirm your password.'
    if (values.confirmPassword !== values.password) return 'Passwords do not match.'
  }

  return ''
}

function isValidProfileUrl(value, allowedHosts) {
  try {
    const url = new URL(value.trim())
    return (
      url.protocol === 'https:' &&
      allowedHosts.includes(url.hostname.toLowerCase()) &&
      url.pathname !== '/' &&
      !url.username &&
      !url.password
    )
  } catch {
    return false
  }
}

function validateRegistration(values, skills) {
  return formFieldOrder.reduce((errors, field) => {
    const error = getFieldError(field, values, skills)
    if (error) errors[field] = error
    return errors
  }, {})
}

function getPasswordStrength(password) {
  if (!password) {
    return { score: 0, label: 'Not set' }
  }

  const byteLength = new TextEncoder().encode(password).length
  if (byteLength > 72) {
    return { score: 1, label: 'Weak' }
  }
  if (password.length < 8) {
    return { score: 1, label: 'Weak' }
  }

  const characterGroups = [
    /[a-z]/.test(password),
    /[A-Z]/.test(password),
    /\d/.test(password),
    /[^a-zA-Z0-9]/.test(password),
  ].filter(Boolean).length
  const isStrong = password.length >= 12 && characterGroups >= 2

  return isStrong
    ? { score: 3, label: 'Strong' }
    : { score: 2, label: 'Medium' }
}

function maskEmail(email) {
  const [localPart, domain] = email.split('@')
  if (!localPart || !domain) return email
  const visiblePart = localPart.length < 3 ? localPart[0] : localPart.slice(0, 2)
  return `${visiblePart}${'*'.repeat(Math.max(3, localPart.length - visiblePart.length))}@${domain}`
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

function FreelancerRegister() {
  const prefersReducedMotion = useReducedMotion()
  const otpRefs = useRef([])
  const fieldRefs = useRef({})
  const actionLock = useRef(false)
  const [form, setForm] = useState(initialForm)
  const [skills, setSkills] = useState([])
  const [skillQuery, setSkillQuery] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [emailSuggestionConfirmed, setEmailSuggestionConfirmed] = useState(false)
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
  const [approvalStatus, setApprovalStatus] = useState('')

  const passwordStrength = getPasswordStrength(form.password)
  const skillString = skills.join(', ')
  const skillSuggestions = skillOptions.filter((skill) => (
    skill.toLowerCase().includes(skillQuery.trim().toLowerCase()) &&
    !skills.some((selected) => selected.toLowerCase() === skill.toLowerCase())
  ))
  const resendSeconds = Math.max(0, Math.ceil((resendAvailableAt - clockNow) / 1000))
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

  function handleFormChange(event) {
    const { name, value } = event.target
    const nextForm = { ...form, [name]: value }
    setForm(nextForm)
    if (name === 'email') setEmailSuggestionConfirmed(false)
    setFieldErrors((currentErrors) => {
      const nextErrors = { ...currentErrors }
      if (currentErrors[name]) {
        nextErrors[name] = getFieldError(name, nextForm, skills)
      }
      if (name === 'password' && nextForm.confirmPassword) {
        nextErrors.confirmPassword = getFieldError('confirmPassword', nextForm, skills)
      }
      return nextErrors
    })
    setFormError('')
  }

  function handlePhoneChange(phone) {
    const nextForm = { ...form, phone }
    setForm(nextForm)
    setFieldErrors((currentErrors) => (
      currentErrors.phone
        ? { ...currentErrors, phone: getFieldError('phone', nextForm, skills) }
        : currentErrors
    ))
    setFormError('')
  }

  function handleSkillChange(event) {
    const value = event.target.value
    setSkillQuery(value)
    const nextSkills = skills
    const skillError = getFieldError('skills', form, nextSkills)
    setFieldErrors((current) => ({ ...current, skills: value ? '' : skillError }))
    setFormError('')
  }

  function addSkill(skill = skillQuery) {
    const value = skill.trim()
    if (!value) return
    if (value.includes(',')) {
      setFieldErrors((current) => ({
        ...current,
        skills: 'Use separate skills without commas.',
      }))
      return
    }
    if (skills.some((selected) => selected.toLowerCase() === value.toLowerCase())) {
      setSkillQuery('')
      return
    }
    const nextSkills = [...skills, value]
    if (nextSkills.join(', ').length > 500) {
      setFieldErrors((current) => ({
        ...current,
        skills: 'Selected skills cannot exceed 500 characters.',
      }))
      return
    }
    setSkills(nextSkills)
    setSkillQuery('')
    setFieldErrors((current) => ({
      ...current,
      skills: getFieldError('skills', form, nextSkills),
    }))
  }

  function removeSkill(skill) {
    const nextSkills = skills.filter((selected) => selected !== skill)
    setSkills(nextSkills)
    setFieldErrors((current) => ({
      ...current,
      skills: getFieldError('skills', form, nextSkills),
    }))
  }

  function handleFieldBlur(field) {
    setFieldErrors((current) => ({
      ...current,
      [field]: getFieldError(field, form, skills),
    }))
  }

  function showVerificationStep(data, email, deliveryOverride) {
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
    setResendAvailableAt(delivery === 'failed' ? now : now + resendCooldownMs)
    setClockNow(now)
    setRegistrationExpired(false)
    setStep('otp')
  }

  function showRegistrationSuccess(freelancer) {
    if (!freelancer?.approvalStatus) {
      const message = 'Email verification completed, but the backend did not return an approval status. Please contact support.'
      if (step === 'otp') setOtpError(message)
      else setFormError(message)
      return
    }
    setApprovalStatus(freelancer.approvalStatus)
    setOtp(Array(otpLength).fill(''))
    setRegistrationId('')
    setRegisteredEmail('')
    setOtpError('')
    setOtpNotice('')
    setOtpExpiresAt(0)
    setResendAvailableAt(0)
    setRegistrationExpired(false)
    setClockNow(0)
    setStep('success')
  }

  async function beginRegistration(event) {
    event.preventDefault()
    if (busyAction || actionLock.current) return

    setFormError('')
    const nextErrors = validateRegistration(form, skills)
    setFieldErrors(nextErrors)
    const firstInvalidField = formFieldOrder.find((field) => nextErrors[field])
    if (firstInvalidField) {
      window.requestAnimationFrame(() => {
        const invalidInput = firstInvalidField === 'phone'
          ? document.getElementById('freelancer-register-phone')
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
      const { data } = await freelancerAuthApi.post('/register', {
        name: form.name.trim(),
        email: normalizedEmail,
        skills: skillString,
        password: form.password,
      })

      if (data.success && data.emailVerified && data.registrationComplete) {
        showRegistrationSuccess(data.freelancer)
        return
      }
      if (!data.registrationId) {
        throw new Error(data.message || 'Registration session was not returned by the server.')
      }
      showVerificationStep(data, normalizedEmail)
    } catch (requestError) {
      const responseData = requestError.response?.data
      const message = getRequestErrorMessage(requestError, 'Registration failed. Please try again.')
      if (
        requestError.response?.status === 503 &&
        responseData?.registrationId &&
        responseData.emailVerified === false
      ) {
        showVerificationStep(responseData, normalizedEmail, 'failed')
        setOtpError(message)
      } else {
        setFormError(message)
      }
    } finally {
      actionLock.current = false
      setBusyAction('')
    }
  }

  function updateOtpAt(startIndex, rawValue) {
    const digits = rawValue.replace(/\D/g, '').slice(0, otpLength)
    if (!digits) {
      setOtp((currentOtp) => currentOtp.map((digit, index) => (
        index === startIndex ? '' : digit
      )))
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

  function handleOtpPaste(event, index) {
    const pastedCode = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, otpLength)
    if (!pastedCode) return
    event.preventDefault()
    updateOtpAt(index, pastedCode)
  }

  function handleOtpKeyDown(event, index) {
    if (event.key === 'Backspace' && !otp[index] && index > 0) {
      event.preventDefault()
      setOtp((currentOtp) => currentOtp.map((digit, currentIndex) => (
        currentIndex === index - 1 ? '' : digit
      )))
      otpRefs.current[index - 1]?.focus()
    } else if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault()
      otpRefs.current[index - 1]?.focus()
    } else if (event.key === 'ArrowRight' && index < otpLength - 1) {
      event.preventDefault()
      otpRefs.current[index + 1]?.focus()
    }
  }

  async function verifyEmail(event) {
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
      const { data } = await freelancerAuthApi.post('/register/verify-email', {
        registrationId,
        code: otpCode,
      })
      if (data.success && data.emailVerified && data.completed && data.freelancer) {
        showRegistrationSuccess(data.freelancer)
      } else {
        setOtpNotice(data.message || 'The backend did not confirm registration completion.')
      }
    } catch (requestError) {
      const message = getRequestErrorMessage(requestError, 'Unable to verify this code. Please try again.')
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

  async function resendEmailCode() {
    if (
      busyAction ||
      actionLock.current ||
      registrationExpired ||
      resendSeconds > 0 ||
      !registrationId
    ) return

    actionLock.current = true
    setBusyAction('resend')
    setOtpError('')
    setOtpNotice('')
    try {
      const { data } = await freelancerAuthApi.post('/register/resend-email', {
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
      const message = getRequestErrorMessage(requestError, 'Unable to resend the verification code. Please try again.')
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

  function startOver() {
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

  const formTitle = step === 'register'
    ? 'Create Freelancer Account'
    : step === 'otp'
      ? 'Verify Your Email'
      : 'Registration Successful!'
  const formSubtitle = step === 'register'
    ? 'Start your freelancing journey today.'
    : step === 'otp'
      ? 'Complete email verification to finish registration.'
      : 'Your account has been submitted for admin approval.'
  const confirmPasswordMatches = Boolean(form.confirmPassword) &&
    form.confirmPassword === form.password &&
    !fieldErrors.confirmPassword

  return (
    <AuthLayout
      title={(
        <>
          Turn Your <span className="client-register-title-highlight">Skills</span>
          <br />
          Into Opportunities.
        </>
      )}
      description="Join FreelanceHub to discover projects, connect with clients and grow your freelance career."
      illustration={<FreelancerIllustration />}
      benefits={benefits}
      role="freelancer"
      formTitle={formTitle}
      formSubtitle={formSubtitle}
    >
      {step === 'register' && (
        <>
          {formError && <p className="auth-error" role="alert">{formError}</p>}

          <form className="client-register-form" noValidate onSubmit={beginRegistration}>
            <div className="client-register-form__grid freelancer-register-form__grid">
              <div className="auth-form-group">
                <label className="auth-label" htmlFor="freelancer-register-name">Full Name</label>
                <div className="client-register-input-wrap">
                  <UserRound aria-hidden="true" size={17} />
                  <input
                    autoComplete="name"
                    className="auth-input"
                    id="freelancer-register-name"
                    maxLength={100}
                    name="name"
                    onBlur={() => handleFieldBlur('name')}
                    onChange={handleFormChange}
                    placeholder="Enter full name"
                    ref={(element) => { fieldRefs.current.name = element }}
                    value={form.name}
                    aria-invalid={Boolean(fieldErrors.name)}
                    aria-describedby={fieldErrors.name ? 'freelancer-register-name-error' : undefined}
                    required
                  />
                </div>
                {fieldErrors.name && <span className="client-register-field__error" id="freelancer-register-name-error">{fieldErrors.name}</span>}
              </div>

              <div className="auth-form-group">
                <label className="auth-label" htmlFor="freelancer-register-email">Email Address</label>
                <div className="client-register-input-wrap">
                  <Mail aria-hidden="true" size={17} />
                  <input
                    autoComplete="email"
                    className="auth-input"
                    id="freelancer-register-email"
                    name="email"
                    onBlur={() => handleFieldBlur('email')}
                    onChange={handleFormChange}
                    placeholder="Enter email address"
                    ref={(element) => { fieldRefs.current.email = element }}
                    type="email"
                    value={form.email}
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={[
                      fieldErrors.email ? 'freelancer-register-email-error' : '',
                      gmailSuggestion && !emailSuggestionConfirmed
                        ? 'freelancer-register-email-suggestion'
                        : '',
                    ].filter(Boolean).join(' ') || undefined}
                    required
                  />
                </div>
                {fieldErrors.email && <span className="client-register-field__error" id="freelancer-register-email-error">{fieldErrors.email}</span>}
                {gmailSuggestion && !emailSuggestionConfirmed && (
                  <div
                    className="client-register-field__hint freelancer-register-email-suggestion"
                    id="freelancer-register-email-suggestion"
                    role="status"
                  >
                    <span>Did you mean @gmail.com?</span>
                    <button
                      className="auth-link"
                      onClick={() => {
                        setForm((currentForm) => ({ ...currentForm, email: gmailSuggestion }))
                        setFieldErrors((currentErrors) => ({ ...currentErrors, email: '' }))
                      }}
                      type="button"
                    >
                      Use {gmailSuggestion}
                    </button>
                    <button className="auth-link" onClick={() => setEmailSuggestionConfirmed(true)} type="button">
                      Keep original address
                    </button>
                  </div>
                )}
              </div>

              <div className="auth-form-group client-register-field--full">
                <label className="auth-label" htmlFor="freelancer-register-phone">Phone Number</label>
                <PhoneInput
                  describedBy="freelancer-register-phone-hint"
                  defaultCountry="IN"
                  error={fieldErrors.phone}
                  id="freelancer-register-phone"
                  onBlur={() => handleFieldBlur('phone')}
                  onChange={handlePhoneChange}
                  placeholder="Enter phone number"
                  required
                  value={form.phone}
                />
                <span className="client-register-field__hint" id="freelancer-register-phone-hint">
                  Enter a valid number for the selected country.
                </span>
              </div>

              <div className="auth-form-group client-register-field--full freelancer-register-skills-field">
                <label className="auth-label" htmlFor="freelancer-register-skills">Skills</label>
                <div className="client-register-input-wrap">
                  <Search aria-hidden="true" size={17} />
                  <input
                    autoComplete="off"
                    className="auth-input"
                    id="freelancer-register-skills"
                    onBlur={() => {
                      if (!skillQuery.trim()) handleFieldBlur('skills')
                    }}
                    onChange={handleSkillChange}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && skillQuery.trim()) {
                        event.preventDefault()
                        const exactMatch = skillOptions.find((skill) => (
                          skill.toLowerCase() === skillQuery.trim().toLowerCase()
                        ))
                        addSkill(exactMatch || skillQuery)
                      }
                    }}
                    placeholder="Search skills"
                    ref={(element) => { fieldRefs.current.skills = element }}
                    role="combobox"
                    aria-expanded={Boolean(skillQuery)}
                    aria-controls="freelancer-register-skill-options"
                    aria-invalid={Boolean(fieldErrors.skills)}
                    aria-describedby={fieldErrors.skills ? 'freelancer-register-skills-error' : 'freelancer-register-skills-hint'}
                    value={skillQuery}
                  />
                  {skillQuery && (
                    <div className="freelancer-register-skill-options" id="freelancer-register-skill-options" role="listbox">
                      {skillSuggestions.slice(0, 7).map((skill) => (
                        <button key={skill} onClick={() => addSkill(skill)} role="option" aria-selected="false" type="button">
                          {skill}
                        </button>
                      ))}
                      {!skillOptions.some((skill) => (
                        skill.toLowerCase() === skillQuery.trim().toLowerCase()
                      )) && (
                        <button onClick={() => addSkill(skillQuery)} role="option" aria-selected="false" type="button">
                          <Plus aria-hidden="true" size={15} /> Add “{skillQuery.trim()}”
                        </button>
                      )}
                    </div>
                  )}
                </div>
                <div className="freelancer-register-skill-tags" aria-label="Selected skills">
                  {skills.map((skill) => (
                    <span className="freelancer-register-skill-tag" key={skill}>
                      {skill}
                      <button
                        aria-label={`Remove ${skill}`}
                        onClick={() => removeSkill(skill)}
                        type="button"
                      >
                        <X aria-hidden="true" size={14} />
                      </button>
                    </span>
                  ))}
                  {!skills.length && <span className="freelancer-register-skill-empty">Selected skills will appear here.</span>}
                </div>
                <span className="client-register-field__hint" id="freelancer-register-skills-hint">
                  Press Enter or select to add skills. Comma-separated: {skillString.length}/500 characters.
                </span>
                {fieldErrors.skills && <span className="client-register-field__error" id="freelancer-register-skills-error">{fieldErrors.skills}</span>}
              </div>

              <div className="auth-form-group">
                <label className="auth-label" htmlFor="freelancer-register-linkedin">LinkedIn Profile</label>
                <div className="client-register-input-wrap">
                  <BriefcaseBusiness aria-hidden="true" size={17} />
                  <input
                    autoComplete="url"
                    className="auth-input"
                    id="freelancer-register-linkedin"
                    name="linkedinUrl"
                    onBlur={() => handleFieldBlur('linkedinUrl')}
                    onChange={handleFormChange}
                    placeholder="https://linkedin.com/in/username"
                    ref={(element) => { fieldRefs.current.linkedinUrl = element }}
                    type="url"
                    value={form.linkedinUrl}
                    aria-invalid={Boolean(fieldErrors.linkedinUrl)}
                    aria-describedby={fieldErrors.linkedinUrl ? 'freelancer-register-linkedin-error' : undefined}
                    required
                  />
                </div>
                {fieldErrors.linkedinUrl && <span className="client-register-field__error" id="freelancer-register-linkedin-error">{fieldErrors.linkedinUrl}</span>}
              </div>

              <div className="auth-form-group">
                <label className="auth-label" htmlFor="freelancer-register-github">GitHub Profile</label>
                <div className="client-register-input-wrap">
                  <Code2 aria-hidden="true" size={17} />
                  <input
                    autoComplete="url"
                    className="auth-input"
                    id="freelancer-register-github"
                    name="githubUrl"
                    onBlur={() => handleFieldBlur('githubUrl')}
                    onChange={handleFormChange}
                    placeholder="https://github.com/username"
                    ref={(element) => { fieldRefs.current.githubUrl = element }}
                    type="url"
                    value={form.githubUrl}
                    aria-invalid={Boolean(fieldErrors.githubUrl)}
                    aria-describedby={fieldErrors.githubUrl ? 'freelancer-register-github-error' : undefined}
                    required
                  />
                </div>
                {fieldErrors.githubUrl && <span className="client-register-field__error" id="freelancer-register-github-error">{fieldErrors.githubUrl}</span>}
              </div>

              <div className="auth-form-group">
                <label className="auth-label" htmlFor="freelancer-register-password">Password</label>
                <div className="auth-password-wrapper client-register-password">
                  <LockKeyhole aria-hidden="true" size={17} />
                  <input
                    autoComplete="new-password"
                    className="auth-input"
                    id="freelancer-register-password"
                    name="password"
                    onBlur={() => handleFieldBlur('password')}
                    onChange={handleFormChange}
                    placeholder="Enter password"
                    ref={(element) => { fieldRefs.current.password = element }}
                    type={showPassword ? 'text' : 'password'}
                    value={form.password}
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby="freelancer-password-strength"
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
                <label className="auth-label" htmlFor="freelancer-register-confirm-password">Confirm Password</label>
                <div className="auth-password-wrapper client-register-password">
                  <LockKeyhole aria-hidden="true" size={17} />
                  <input
                    autoComplete="new-password"
                    className="auth-input"
                    id="freelancer-register-confirm-password"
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
                        ? 'freelancer-register-confirm-password-error'
                        : confirmPasswordMatches
                          ? 'freelancer-register-password-match'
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
                {fieldErrors.confirmPassword && <span className="client-register-field__error" id="freelancer-register-confirm-password-error">{fieldErrors.confirmPassword}</span>}
                {confirmPasswordMatches && (
                  <span className="client-register-confirm-match" id="freelancer-register-password-match" role="status">
                    <CheckCircle2 aria-hidden="true" size={15} />
                    Passwords match
                  </span>
                )}
              </div>

              <div className="client-register-password-feedback freelancer-register-password-feedback">
                <div
                  aria-label={`Password strength: ${passwordStrength.label}`}
                  className={`client-password-strength client-password-strength--${passwordStrength.label.toLowerCase().replace(' ', '-')}`}
                  id="freelancer-password-strength"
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
                </div>
              </div>
            </div>

            <button className="auth-submit-button client-register-submit" disabled={Boolean(busyAction)} type="submit">
              {busyAction === 'register' ? (
                <>
                  <span className="client-register-spinner" aria-hidden="true" />
                  Creating Account...
                </>
              ) : (
                <>Create Account <ArrowRight aria-hidden="true" size={18} /></>
              )}
            </button>
          </form>

          <div className="client-register-card__links">
            <p>
              Already have an account? <Link className="auth-link" to="/freelancer/login">Login</Link>
            </p>
            <p>
              Want to hire freelancers? <Link className="auth-link" to="/client/register">Register as Client</Link>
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
          {otpError && <p className="auth-error" id="freelancer-register-otp-error" role="alert">{otpError}</p>}

          <form className="client-register-otp__form" noValidate onSubmit={verifyEmail}>
            <fieldset className="client-register-otp__fieldset">
              <legend>6-digit email verification code</legend>
              <div className="client-register-otp__inputs">
                {Array.from({ length: otpLength }, (_, index) => (
                  <input
                    aria-label={`Verification code digit ${index + 1} of ${otpLength}`}
                    aria-describedby={otpError ? 'freelancer-register-otp-error' : undefined}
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
              disabled={Boolean(busyAction) || registrationExpired || resendSeconds > 0}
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
          <button className="client-register-otp__back" disabled={Boolean(busyAction)} onClick={startOver} type="button">
            <ArrowLeft aria-hidden="true" size={16} />
            Back to registration details
          </button>
        </div>
      )}

      {step === 'success' && (
        <motion.div
          className="client-register-success freelancer-register-success"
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
          <h3>Registration Successful!</h3>
          <p>
            {approvalStatus === 'pending'
              ? 'Your account has been submitted for admin approval. Once approved, you can log in and complete your professional profile.'
              : `Your account has been submitted. Current approval status: ${approvalStatus}.`}
          </p>
          <strong className="freelancer-register-approval-status">
            {approvalStatus === 'pending'
              ? 'Pending Admin Approval'
              : `Approval Status: ${approvalStatus.charAt(0).toUpperCase()}${approvalStatus.slice(1)}`}
          </strong>
          <div className="freelancer-register-unpersisted-links" role="note">
            <strong>Phone, LinkedIn, and GitHub were not saved by registration.</strong>
            <span>After approval, add these values under My Profile:</span>
            <a href={`tel:${form.phone}`}>{form.phone}</a>
            <a href={form.linkedinUrl} target="_blank" rel="noreferrer">{form.linkedinUrl}</a>
            <a href={form.githubUrl} target="_blank" rel="noreferrer">{form.githubUrl}</a>
          </div>
          <Link className="auth-submit-button client-register-submit" to="/freelancer/login">
            Go to Login <ArrowRight aria-hidden="true" size={18} />
          </Link>
        </motion.div>
      )}
    </AuthLayout>
  )
}

export default FreelancerRegister
