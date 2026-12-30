import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowLeft,
  BriefcaseBusiness,
  CheckCircle2,
  Code2,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react'
import { useId } from 'react'
import { Link } from 'react-router-dom'
import './AuthLayout.css'

const MotionLink = motion(Link)
const benefitIcons = [CheckCircle2, ShieldCheck, Sparkles, MessageSquare]

function DefaultIllustration({ prefersReducedMotion }) {
  return (
    <div className="auth-illustration__scene" aria-hidden="true">
      <div className="auth-illustration__orbit auth-illustration__orbit--outer" />
      <div className="auth-illustration__orbit auth-illustration__orbit--inner" />
      <div className="auth-illustration__workspace">
        <div className="auth-illustration__workspace-header">
          <span />
          <span />
          <span />
          <strong>Project workspace</strong>
        </div>
        <div className="auth-illustration__workspace-body">
          <div className="auth-illustration__workspace-sidebar">
            <i />
            <i />
            <i />
            <i />
          </div>
          <div className="auth-illustration__workspace-content">
            <strong>Build something great</strong>
            <div className="auth-illustration__task">
              <span><Code2 size={16} /></span>
              <i />
              <i />
            </div>
            <div className="auth-illustration__task">
              <span><Users size={16} /></span>
              <i />
              <i />
            </div>
            <div className="auth-illustration__task">
              <span><CheckCircle2 size={16} /></span>
              <i />
              <i />
            </div>
          </div>
        </div>
        <div className="auth-illustration__workspace-base" />
      </div>
      <motion.span
        className="auth-illustration__float auth-illustration__float--team"
        animate={prefersReducedMotion ? undefined : { y: [0, -6, 0] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
      >
        <Users size={17} />
        Work together
      </motion.span>
      <motion.span
        className="auth-illustration__float auth-illustration__float--message"
        animate={prefersReducedMotion ? undefined : { y: [0, 5, 0] }}
        transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
      >
        <MessageSquare size={18} />
      </motion.span>
      <motion.span
        className="auth-illustration__sparkle"
        animate={prefersReducedMotion ? undefined : { rotate: [0, 12, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
      >
        <Sparkles size={22} />
      </motion.span>
    </div>
  )
}

function AuthLayout({
  title = 'Welcome to FreelanceHub',
  description = 'A better way to find talent, work on projects and collaborate.',
  illustration,
  benefits = [],
  children,
  role = 'account',
  formTitle,
  formSubtitle,
}) {
  const prefersReducedMotion = useReducedMotion()
  const titleId = useId()
  const formTitleId = useId()
  const benefitList = Array.isArray(benefits) ? benefits : []

  return (
    <div className="auth-page" data-role={role}>
      <header className="auth-header">
        <Link
          className="auth-header__brand"
          to="/"
          aria-label="FreelanceHub home"
        >
          <span className="auth-header__brand-mark">
            <BriefcaseBusiness aria-hidden="true" size={22} strokeWidth={2} />
          </span>
          <span>
            Freelance<span className="auth-header__brand-accent">Hub</span>
          </span>
        </Link>

        <MotionLink
          className="auth-header__back"
          to="/"
          whileHover={prefersReducedMotion ? undefined : { x: -2 }}
          whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
        >
          <ArrowLeft aria-hidden="true" size={17} />
          Back to Home
        </MotionLink>
      </header>

      <main className="auth-container" id="main-content">
        <motion.aside
          aria-labelledby={titleId}
          className="auth-illustration"
          data-role={role}
          initial={prefersReducedMotion ? false : { opacity: 0, x: -18 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.42, ease: 'easeOut' }}
        >
          <div className="auth-illustration__content">
            <span className="auth-illustration__eyebrow">
              <Sparkles aria-hidden="true" size={15} />
              FreelanceHub {role !== 'account' ? role : 'community'}
            </span>
            <h1 id={titleId}>{title}</h1>
            <p className="auth-illustration__description">{description}</p>

            {benefitList.length > 0 && (
              <ul className="auth-illustration__benefits">
                {benefitList.map((benefit, index) => {
                  const label = typeof benefit === 'string'
                    ? benefit
                    : benefit.label
                  const Icon = typeof benefit === 'object' && benefit.Icon
                    ? benefit.Icon
                    : benefitIcons[index % benefitIcons.length]

                  return (
                    <li key={`${label}-${index}`}>
                      <span>
                        <Icon aria-hidden="true" size={18} />
                      </span>
                      {label}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          <motion.div
            className="auth-illustration__visual"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.45, delay: prefersReducedMotion ? 0 : 0.08 }}
          >
            {illustration || (
              <DefaultIllustration prefersReducedMotion={prefersReducedMotion} />
            )}
          </motion.div>
        </motion.aside>

        <section className="auth-form-section" aria-labelledby={formTitle ? formTitleId : undefined}>
          <motion.div
            className="auth-form-card"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.4, delay: prefersReducedMotion ? 0 : 0.04 }}
          >
            {(formTitle || formSubtitle) && (
              <div className="auth-form-card__heading">
                {formTitle && (
                  <h2 className="auth-form-title" id={formTitleId}>
                    {formTitle}
                  </h2>
                )}
                {formSubtitle && (
                  <p className="auth-form-subtitle">{formSubtitle}</p>
                )}
              </div>
            )}
            {children}
          </motion.div>
        </section>
      </main>
    </div>
  )
}

export default AuthLayout
