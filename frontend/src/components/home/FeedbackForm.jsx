import { motion, useReducedMotion } from 'framer-motion'
import {
  Heart,
  Lightbulb,
  MessageCircle,
  MessageSquareText,
  Send,
  Star,
  ThumbsUp,
} from 'lucide-react'
import { useRef, useState } from 'react'
import feedbackApi from '../../services/feedbackApi.js'
import './FeedbackForm.css'

const initialValues = {
  fullName: '',
  email: '',
  userType: '',
  category: '',
  message: '',
}

const ratingLabels = {
  1: 'Very Poor',
  2: 'Poor',
  3: 'Average',
  4: 'Good',
  5: 'Excellent',
}

const feedbackPoints = [
  { label: 'Your opinion matters', Icon: Heart },
  { label: 'Help us improve our services', Icon: Lightbulb },
  { label: 'Share your experience', Icon: MessageCircle },
]

function validateFeedback(values, rating) {
  const errors = {}
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  const messageLength = values.message.trim().length

  if (!values.fullName.trim()) {
    errors.fullName = 'Enter your full name.'
  }
  if (!values.email.trim()) {
    errors.email = 'Enter your email address.'
  } else if (!emailPattern.test(values.email.trim())) {
    errors.email = 'Enter a valid email address.'
  }
  if (!values.userType) {
    errors.userType = 'Select your user type.'
  }
  if (!values.category) {
    errors.category = 'Select a feedback category.'
  }
  if (!rating) {
    errors.rating = 'Choose a rating from 1 to 5 stars.'
  }
  if (messageLength < 10) {
    errors.message = 'Feedback must be at least 10 characters.'
  }

  return errors
}

function FeedbackForm() {
  const [values, setValues] = useState(initialValues)
  const [rating, setRating] = useState(0)
  const [hoverRating, setHoverRating] = useState(0)
  const [errors, setErrors] = useState({})
  const [submissionNotice, setSubmissionNotice] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const starRefs = useRef([])
  const prefersReducedMotion = useReducedMotion()

  const handleChange = (event) => {
    const { name, value } = event.target
    setValues((currentValues) => ({ ...currentValues, [name]: value }))
    setErrors((currentErrors) => ({ ...currentErrors, [name]: '' }))
    setSubmissionNotice('')
  }

  const handleRatingChange = (value) => {
    setRating(value)
    setErrors((currentErrors) => ({ ...currentErrors, rating: '' }))
    setSubmissionNotice('')
  }

  const handleStarKeyDown = (event, currentValue) => {
    let nextValue

    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      nextValue = Math.min(5, currentValue + 1)
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      nextValue = Math.max(1, currentValue - 1)
    } else if (event.key === 'Home') {
      nextValue = 1
    } else if (event.key === 'End') {
      nextValue = 5
    } else {
      return
    }

    event.preventDefault()
    handleRatingChange(nextValue)
    starRefs.current[nextValue - 1]?.focus()
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const nextErrors = validateFeedback(values, rating)
    setErrors(nextErrors)
    setSubmissionNotice('')

    if (Object.keys(nextErrors).length > 0) return

    setIsSubmitting(true)
    try {
      const { data } = await feedbackApi.post('/', { ...values, rating })
      if (data?.success !== true) throw new Error(data?.message || 'Feedback could not be submitted.')
      setSubmissionNotice('Thank you. Your feedback was submitted.')
      setValues(initialValues)
      setRating(0)
    } catch (error) {
      setSubmissionNotice(error.response?.data?.message || error.message || 'Feedback could not be submitted. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const messageCount = values.message.length
  const displayedRating = hoverRating || rating

  return (
    <section
      className="home-section feedback-section"
      id="feedback"
      aria-labelledby="feedback-heading"
    >
      <div className="home-section__inner feedback-section__layout">
        <motion.div
          className="feedback-section__intro"
          initial={prefersReducedMotion ? false : { opacity: 0, x: -14 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.4 }}
        >
          <h2 className="home-section__title" id="feedback-heading">
            We Value Your Feedback
          </h2>
          <p className="feedback-section__description">
            Help us improve FreelanceHub by sharing your experience, suggestions
            and ideas.
          </p>

          <div
            className="feedback-illustration"
            role="img"
            aria-label="Feedback illustration with message bubbles and five stars"
          >
            <div className="feedback-illustration__bubble feedback-illustration__bubble--large">
              <MessageSquareText aria-hidden="true" size={38} />
            </div>
            <div className="feedback-illustration__review">
              <div className="feedback-illustration__stars" aria-hidden="true">
                {Array.from({ length: 5 }, (_, index) => (
                  <Star key={index} size={19} fill="currentColor" />
                ))}
              </div>
              <span className="feedback-illustration__review-line" />
              <span className="feedback-illustration__review-line feedback-illustration__review-line--short" />
            </div>
            <span className="feedback-illustration__bubble feedback-illustration__bubble--small">
              <ThumbsUp aria-hidden="true" size={22} />
            </span>
          </div>

          <ul className="feedback-section__points">
            {feedbackPoints.map(({ label, Icon }) => (
              <li key={label}>
                <span>
                  <Icon aria-hidden="true" size={19} />
                </span>
                {label}
              </li>
            ))}
          </ul>
        </motion.div>

        <motion.form
          className="feedback-form"
          noValidate
          onSubmit={handleSubmit}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.4, delay: prefersReducedMotion ? 0 : 0.08 }}
        >
          <div className="feedback-form__fields">
            <div className="feedback-form__field">
              <label htmlFor="feedback-full-name">Full Name</label>
              <input
                autoComplete="name"
                id="feedback-full-name"
                name="fullName"
                onChange={handleChange}
                placeholder="Enter your full name"
                required
                aria-invalid={Boolean(errors.fullName)}
                aria-describedby={errors.fullName ? 'feedback-full-name-error' : undefined}
                value={values.fullName}
              />
              {errors.fullName && (
                <p className="feedback-form__error" id="feedback-full-name-error" role="alert">
                  {errors.fullName}
                </p>
              )}
            </div>

            <div className="feedback-form__field">
              <label htmlFor="feedback-email">Email Address</label>
              <input
                autoComplete="email"
                id="feedback-email"
                name="email"
                onChange={handleChange}
                placeholder="Enter your email address"
                required
                type="email"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'feedback-email-error' : undefined}
                value={values.email}
              />
              {errors.email && (
                <p className="feedback-form__error" id="feedback-email-error" role="alert">
                  {errors.email}
                </p>
              )}
            </div>

            <div className="feedback-form__field">
              <label htmlFor="feedback-user-type">User Type</label>
              <select
                id="feedback-user-type"
                name="userType"
                onChange={handleChange}
                required
                aria-invalid={Boolean(errors.userType)}
                aria-describedby={errors.userType ? 'feedback-user-type-error' : undefined}
                value={values.userType}
              >
                <option value="">Select your user type</option>
                <option value="client">Client</option>
                <option value="freelancer">Freelancer</option>
                <option value="visitor">Visitor</option>
              </select>
              {errors.userType && (
                <p className="feedback-form__error" id="feedback-user-type-error" role="alert">
                  {errors.userType}
                </p>
              )}
            </div>

            <div className="feedback-form__field">
              <label htmlFor="feedback-category">Feedback Category</label>
              <select
                id="feedback-category"
                name="category"
                onChange={handleChange}
                required
                aria-invalid={Boolean(errors.category)}
                aria-describedby={errors.category ? 'feedback-category-error' : undefined}
                value={values.category}
              >
                <option value="">Select a category</option>
                <option value="general">General Feedback</option>
                <option value="website">Website Experience</option>
                <option value="feature">Feature Suggestion</option>
                <option value="technical">Technical Issue</option>
                <option value="support">Customer Support</option>
                <option value="other">Other</option>
              </select>
              {errors.category && (
                <p className="feedback-form__error" id="feedback-category-error" role="alert">
                  {errors.category}
                </p>
              )}
            </div>

            <fieldset className="feedback-form__field feedback-form__rating">
              <legend>Overall Rating</legend>
              <div
                className="feedback-form__stars"
                role="radiogroup"
                aria-label="Overall rating"
                aria-required="true"
                aria-invalid={Boolean(errors.rating)}
                aria-describedby={`feedback-rating-label${errors.rating ? ' feedback-rating-error' : ''}`}
              >
                {Object.entries(ratingLabels).map(([value, label]) => {
                  const starValue = Number(value)
                  const isSelected = rating === starValue
                  const isFilled = displayedRating >= starValue

                  return (
                    <button
                      aria-checked={isSelected}
                      aria-label={`${starValue} ${starValue === 1 ? 'Star' : 'Stars'} - ${label}`}
                      className={`feedback-form__star${isFilled ? ' is-filled' : ''}`}
                      key={value}
                      onBlur={() => setHoverRating(0)}
                      onClick={() => handleRatingChange(starValue)}
                      onFocus={() => setHoverRating(starValue)}
                      onKeyDown={(event) => handleStarKeyDown(event, starValue)}
                      onMouseEnter={() => setHoverRating(starValue)}
                      onMouseLeave={() => setHoverRating(0)}
                      ref={(element) => {
                        starRefs.current[starValue - 1] = element
                      }}
                      role="radio"
                      tabIndex={
                        isSelected || (!rating && starValue === 1) ? 0 : -1
                      }
                      type="button"
                    >
                      <Star aria-hidden="true" fill="currentColor" size={29} />
                    </button>
                  )
                })}
              </div>
              <p
                className="feedback-form__rating-label"
                id="feedback-rating-label"
                aria-live="polite"
              >
                {displayedRating
                  ? `${displayedRating} Star${displayedRating === 1 ? '' : 's'} - ${ratingLabels[displayedRating]}`
                  : 'Choose a rating'}
              </p>
              {errors.rating && (
                <p className="feedback-form__error" id="feedback-rating-error" role="alert">
                  {errors.rating}
                </p>
              )}
            </fieldset>

            <div className="feedback-form__field feedback-form__message-field">
              <label htmlFor="feedback-message">Feedback Message</label>
              <textarea
                id="feedback-message"
                maxLength={1000}
                minLength={10}
                name="message"
                onChange={handleChange}
                placeholder="Share your feedback with us..."
                required
                aria-invalid={Boolean(errors.message)}
                aria-describedby={`feedback-message-count${errors.message ? ' feedback-message-error' : ''}`}
                value={values.message}
              />
              <div className="feedback-form__message-meta">
                {errors.message ? (
                  <p className="feedback-form__error" id="feedback-message-error" role="alert">
                    {errors.message}
                  </p>
                ) : (
                  <span />
                )}
                <span id="feedback-message-count" aria-live="polite">
                  {messageCount}/1000 characters
                </span>
              </div>
            </div>
          </div>

          {submissionNotice && (
            <p className="feedback-form__notice" role="status" aria-live="polite">
              {submissionNotice}
            </p>
          )}

          <button className="button button--primary feedback-form__submit" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Submitting...' : 'Submit Feedback'}
            <Send aria-hidden="true" size={18} />
          </button>
        </motion.form>
      </div>
    </section>
  )
}

export default FeedbackForm
