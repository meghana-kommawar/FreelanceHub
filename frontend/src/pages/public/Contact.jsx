import {
  ArrowRight,
  BriefcaseBusiness,
  CircleHelp,
  Headphones,
  LifeBuoy,
  Mail,
  MessageCircle,
  MessageSquare,
  Send,
  UserRound,
  Wrench,
} from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import './Contact.css'

const initialValues = {
  fullName: '',
  email: '',
  phone: '',
  userType: '',
  category: '',
  subject: '',
  message: '',
}

const supportOptions = [
  {
    title: 'Email Support',
    description: 'For written questions about using FreelanceHub.',
    Icon: Mail,
    tone: 'mint',
  },
  {
    title: 'Technical Support',
    description: 'For help describing a site or feature issue.',
    Icon: Wrench,
    tone: 'blue',
  },
  {
    title: 'Account Assistance',
    description: 'For questions about account access or getting started.',
    Icon: UserRound,
    tone: 'peach',
  },
  {
    title: 'General Enquiries',
    description: 'For other questions about the platform.',
    Icon: CircleHelp,
    tone: 'purple',
  },
]

const helpCards = [
  {
    title: 'Frequently Asked Questions',
    description: 'Find answers to common questions.',
    button: 'View FAQs',
    to: '/#faq-heading',
    Icon: CircleHelp,
    tone: 'mint',
  },
  {
    title: 'Share Your Feedback',
    description: 'Help us improve your experience.',
    button: 'Give Feedback',
    to: '/feedback',
    Icon: MessageSquare,
    tone: 'peach',
  },
  {
    title: 'Explore Our Services',
    description: 'Discover available freelance services.',
    button: 'Explore Services',
    to: '/services',
    Icon: BriefcaseBusiness,
    tone: 'blue',
  },
]



function validateContact(values) {
  const errors = {}
  const trimmedEmail = values.email.trim()
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  const trimmedPhone = values.phone.trim()
  const phoneDigits = trimmedPhone.replace(/\D/g, '')
  const phonePattern = /^\+?[\d\s().-]+$/
  const trimmedMessage = values.message.trim()

  if (!values.fullName.trim()) errors.fullName = 'Enter your full name.'
  if (!trimmedEmail) {
    errors.email = 'Enter your email address.'
  } else if (!emailPattern.test(trimmedEmail)) {
    errors.email = 'Enter a valid email address.'
  }
  if (
    trimmedPhone &&
    (!phonePattern.test(trimmedPhone) || phoneDigits.length < 7 || phoneDigits.length > 15)
  ) {
    errors.phone = 'Enter a valid phone number, or leave this field blank.'
  }
  if (!values.userType) errors.userType = 'Select your user type.'
  if (!values.category) errors.category = 'Select an enquiry category.'
  if (!values.subject.trim()) errors.subject = 'Enter a subject.'
  if (trimmedMessage.length < 10) {
    errors.message = 'Your message must be at least 10 characters.'
  }

  return errors
}

function Contact() {
  const [values, setValues] = useState(initialValues)
  const [errors, setErrors] = useState({})
  const [submissionNotice, setSubmissionNotice] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const prefersReducedMotion = useReducedMotion()
  const messageCount = values.message.length

  const handleChange = (event) => {
    const { name, value } = event.target
    setValues((currentValues) => ({ ...currentValues, [name]: value }))
    setErrors((currentErrors) => ({ ...currentErrors, [name]: '' }))
    setSubmissionNotice('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const nextErrors = validateContact(values)
    setErrors(nextErrors)
    setSubmissionNotice('')

    if (Object.keys(nextErrors).length > 0) return

    setSubmitting(true)
    try {
      const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/+$/, '')
      const { data } = await axios.post(`${apiBaseUrl}/contact`, values)
      setSubmissionNotice(data.message || 'Your message has been sent successfully.')
      setValues(initialValues)
    } catch (requestError) {
      setSubmissionNotice(
        requestError.response?.data?.message || 'Your message could not be sent. Please try again.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="contact-page" id="main-content">
      <section className="contact-hero" aria-labelledby="contact-hero-title">
        <div className="contact-container contact-hero__layout">
          <motion.div
            className="contact-hero__copy"
            initial={prefersReducedMotion ? false : { opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.42 }}
          >
            <span className="contact-eyebrow">
              <MessageCircle aria-hidden="true" size={17} />
              We&apos;re here to help
            </span>
            <h1 id="contact-hero-title">
              Get in <span>Touch</span> With Us
            </h1>
            <p>
              Have a question, need assistance or want to learn more about
              FreelanceHub? We are here to help you.
            </p>
          </motion.div>

          <motion.div
            aria-label="Customer support illustration with a support specialist, laptop, messages and email"
            className="contact-hero-art"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.5, delay: 0.06 }}
            role="img"
          >
            <div className="contact-hero-art__halo" />
            <div className="contact-hero-art__orbit contact-hero-art__orbit--outer" />
            <div className="contact-hero-art__orbit contact-hero-art__orbit--inner" />
            <div className="contact-hero-art__workspace">
              <div className="contact-hero-art__workspace-top">
                <i /><i /><i />
                <span>FreelanceHub support</span>
              </div>
              <div className="contact-hero-art__workspace-body">
                <div className="contact-hero-art__assistant">
                  <div className="contact-hero-art__assistant-head" />
                  <Headphones aria-hidden="true" className="contact-hero-art__headphones" size={52} />
                  <div className="contact-hero-art__assistant-body" />
                  <div className="contact-hero-art__laptop">
                    <div><MessageSquare aria-hidden="true" size={22} /></div>
                    <span />
                    <span />
                  </div>
                </div>
                <div className="contact-hero-art__message-lines">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            </div>
            <div className="contact-hero-art__bubble contact-hero-art__bubble--mail">
              <Mail aria-hidden="true" size={22} />
            </div>
            <div className="contact-hero-art__bubble contact-hero-art__bubble--chat">
              <MessageCircle aria-hidden="true" size={23} />
            </div>
            <div className="contact-hero-art__floating-label">
              <LifeBuoy aria-hidden="true" size={18} />
              <span>Support enquiries</span>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="contact-section" aria-labelledby="contact-form-section-title">
        <div className="contact-container contact-layout">
          <motion.div
            className="contact-information"
            initial={prefersReducedMotion ? false : { opacity: 0, x: -14 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.36 }}
          >
            <span className="contact-section-eyebrow">Contact FreelanceHub</span>
            <h2 id="contact-form-section-title">Let&apos;s Start a Conversation</h2>
            <p className="contact-information__intro">
              Whether you are a client, freelancer or visitor, feel free to
              reach out to us.
            </p>

            <div className="contact-support-options">
              {supportOptions.map(({ title, description, Icon, tone }) => (
                <article className="contact-support-option" key={title}>
                  <span className={`contact-support-option__icon contact-support-option__icon--${tone}`}>
                    <Icon aria-hidden="true" size={20} />
                  </span>
                  <div>
                    <h3>{title}</h3>
                    <p>{description}</p>
                  </div>
                </article>
              ))}
            </div>

            <div className="contact-feedback-prompt">
              <span className="contact-feedback-prompt__icon">
                <MessageSquare aria-hidden="true" size={21} />
              </span>
              <div>
                <h3>Looking to share your experience?</h3>
                <p>Visit our separate feedback page to share your thoughts.</p>
                <Link className="contact-inline-link" to="/feedback">
                  Give Feedback <ArrowRight aria-hidden="true" size={16} />
                </Link>
              </div>
            </div>
          </motion.div>

          <motion.div
            className="contact-form-card"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.12 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.38, delay: prefersReducedMotion ? 0 : 0.04 }}
          >
            <div className="contact-form-card__heading">
              <span className="contact-form-card__icon">
                <Send aria-hidden="true" size={21} />
              </span>
              <div>
                <h2>Send Us a Message</h2>
                <p>Share a few details so we can understand your enquiry.</p>
              </div>
            </div>


            <form className="contact-form" noValidate onSubmit={handleSubmit}>
              <div className="contact-form__grid">
                <div className="contact-form__field">
                  <label htmlFor="contact-full-name">Full Name</label>
                  <input
                    autoComplete="name"
                    id="contact-full-name"
                    name="fullName"
                    onChange={handleChange}
                    placeholder="Enter your full name"
                    value={values.fullName}
                    aria-invalid={Boolean(errors.fullName)}
                    aria-describedby={errors.fullName ? 'contact-full-name-error' : undefined}
                    required
                  />
                  {errors.fullName && <p className="contact-form__error" id="contact-full-name-error" role="alert">{errors.fullName}</p>}
                </div>

                <div className="contact-form__field">
                  <label htmlFor="contact-email">Email Address</label>
                  <input
                    autoComplete="email"
                    id="contact-email"
                    name="email"
                    onChange={handleChange}
                    placeholder="Enter your email address"
                    type="email"
                    value={values.email}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? 'contact-email-error' : undefined}
                    required
                  />
                  {errors.email && <p className="contact-form__error" id="contact-email-error" role="alert">{errors.email}</p>}
                </div>

                <div className="contact-form__field">
                  <label htmlFor="contact-phone">Phone Number <span>(Optional)</span></label>
                  <input
                    autoComplete="tel"
                    id="contact-phone"
                    name="phone"
                    onChange={handleChange}
                    placeholder="Enter your phone number"
                    type="tel"
                    value={values.phone}
                    aria-invalid={Boolean(errors.phone)}
                    aria-describedby={errors.phone ? 'contact-phone-error' : undefined}
                  />
                  {errors.phone && <p className="contact-form__error" id="contact-phone-error" role="alert">{errors.phone}</p>}
                </div>

                <div className="contact-form__field">
                  <label htmlFor="contact-user-type">User Type</label>
                  <select
                    id="contact-user-type"
                    name="userType"
                    onChange={handleChange}
                    value={values.userType}
                    aria-invalid={Boolean(errors.userType)}
                    aria-describedby={errors.userType ? 'contact-user-type-error' : undefined}
                    required
                  >
                    <option value="">Select your user type</option>
                    <option value="client">Client</option>
                    <option value="freelancer">Freelancer</option>
                    <option value="visitor">Visitor</option>
                  </select>
                  {errors.userType && <p className="contact-form__error" id="contact-user-type-error" role="alert">{errors.userType}</p>}
                </div>

                <div className="contact-form__field">
                  <label htmlFor="contact-category">Enquiry Category</label>
                  <select
                    id="contact-category"
                    name="category"
                    onChange={handleChange}
                    value={values.category}
                    aria-invalid={Boolean(errors.category)}
                    aria-describedby={errors.category ? 'contact-category-error' : undefined}
                    required
                  >
                    <option value="">Choose an enquiry category</option>
                    <option value="general">General Enquiry</option>
                    <option value="registration">Registration Issue</option>
                    <option value="login">Login Issue</option>
                    <option value="verification">Freelancer Verification</option>
                    <option value="project">Project Related Issue</option>
                    <option value="payment">Payment Related Issue</option>
                    <option value="technical">Technical Support</option>
                    <option value="other">Other</option>
                  </select>
                  {errors.category && <p className="contact-form__error" id="contact-category-error" role="alert">{errors.category}</p>}
                </div>

                <div className="contact-form__field">
                  <label htmlFor="contact-subject">Subject</label>
                  <input
                    id="contact-subject"
                    name="subject"
                    onChange={handleChange}
                    placeholder="Enter the subject"
                    value={values.subject}
                    aria-invalid={Boolean(errors.subject)}
                    aria-describedby={errors.subject ? 'contact-subject-error' : undefined}
                    required
                  />
                  {errors.subject && <p className="contact-form__error" id="contact-subject-error" role="alert">{errors.subject}</p>}
                </div>

                <div className="contact-form__field contact-form__field--full">
                  <label htmlFor="contact-message">Message</label>
                  <textarea
                    id="contact-message"
                    maxLength={1000}
                    name="message"
                    onChange={handleChange}
                    placeholder="Describe your enquiry here..."
                    rows={5}
                    value={values.message}
                    aria-invalid={Boolean(errors.message)}
                    aria-describedby={`contact-message-count${errors.message ? ' contact-message-error' : ''}`}
                    required
                  />
                  <div className="contact-form__message-meta">
                    {errors.message
                      ? <p className="contact-form__error" id="contact-message-error" role="alert">{errors.message}</p>
                      : <span />}
                    <span id="contact-message-count" aria-live="polite">
                      {messageCount}/1000
                    </span>
                  </div>
                </div>
              </div>

              {submissionNotice && (
                <p className="contact-form__notice" role="status" aria-live="polite">
                  {submissionNotice}
                </p>
              )}
              <button className="button button--primary contact-form__submit" type="submit" disabled={submitting}>
                {submitting ? 'Sending...' : 'Send Message'} <Send aria-hidden="true" size={18} />
              </button>
            </form>
          </motion.div>
        </div>
      </section>

      <section className="contact-help-section" aria-labelledby="contact-help-title">
        <div className="contact-container">
          <div className="contact-section-intro">
            <span className="contact-section-eyebrow">More ways to get help</span>
            <h2 id="contact-help-title">Need More Help?</h2>
            <p>Explore these resources for answers, ideas and the next step.</p>
          </div>
          <div className="contact-help-grid">
            {helpCards.map(({ title, description, button, to, Icon, tone }, index) => (
              <motion.article
                className="contact-help-card"
                key={title}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.18 }}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.32,
                  delay: prefersReducedMotion ? 0 : index * 0.04,
                }}
              >
                <span className={`contact-help-card__icon contact-help-card__icon--${tone}`}>
                  <Icon aria-hidden="true" size={24} />
                </span>
                <h3>{title}</h3>
                <p>{description}</p>
                <Link className="contact-help-card__link" to={to}>
                  {button} <ArrowRight aria-hidden="true" size={17} />
                </Link>
              </motion.article>
            ))}
          </div>
        </div>
      </section>
    </main>
  )
}

export default Contact