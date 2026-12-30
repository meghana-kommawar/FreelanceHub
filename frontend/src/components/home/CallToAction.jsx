import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import './CallToAction.css'

function CallToAction() {
  const prefersReducedMotion = useReducedMotion()

  return (
    <section className="home-section call-to-action" aria-labelledby="cta-heading">
      <motion.div
        className="call-to-action__card"
        initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.35 }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.4 }}
      >
        <div className="call-to-action__content">
          <h2 id="cta-heading">Ready to Start Your Journey?</h2>
          <p>
            Join FreelanceHub and discover opportunities to hire talented
            professionals or grow your freelance career.
          </p>
          <div className="call-to-action__actions">
            <Link
              className="button call-to-action__button call-to-action__button--light"
              to="/client/register"
            >
              Hire a Freelancer
              <ArrowRight aria-hidden="true" size={18} />
            </Link>
            <Link
              className="button call-to-action__button call-to-action__button--outline"
              to="/freelancer/register"
            >
              Become a Freelancer
            </Link>
          </div>
        </div>
      </motion.div>
    </section>
  )
}

export default CallToAction
