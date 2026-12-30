import { motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import FeedbackForm from '../../components/home/FeedbackForm.jsx'
import './Feedback.css'

function Feedback() {
  const prefersReducedMotion = useReducedMotion()

  return (
    <main className="feedback-page" id="main-content">
      <motion.div
        className="feedback-page__back"
        initial={prefersReducedMotion ? false : { opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.3 }}
      >
        <Link className="feedback-page__back-link" to="/">
          <ArrowLeft aria-hidden="true" size={17} />
          Back to Home
        </Link>
      </motion.div>
      <FeedbackForm />
    </main>
  )
}

export default Feedback
