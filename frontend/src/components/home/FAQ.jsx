import { motion, useReducedMotion } from 'framer-motion'
import { Minus, Plus } from 'lucide-react'
import { useState } from 'react'
import './FAQ.css'

const questions = [
  {
    question: 'What is FreelanceHub?',
    answer:
      'FreelanceHub is a marketplace where clients can find independent professionals, manage project work and collaborate from hiring through completion.',
  },
  {
    question: 'How do I register as a client?',
    answer:
      'Choose Register as Client from the Get Started menu, then follow the registration steps to create your client account.',
  },
  {
    question: 'How do I become a freelancer?',
    answer:
      'Register as a freelancer, complete your profile and submit it for the platform verification process. Once verified, you can explore and apply for projects.',
  },
  {
    question: 'Why is freelancer verification required?',
    answer:
      'Verification adds a review step to freelancer profiles and helps clients make more informed decisions when choosing who to work with.',
  },
  {
    question: 'How does AI-based matching work?',
    answer:
      'FreelanceHub uses project requirements and freelancer skills to suggest professionals who may be a good fit for the work.',
  },
  {
    question: 'Can I communicate directly with freelancers?',
    answer:
      'Yes. FreelanceHub supports project conversations so clients and freelancers can discuss work and share updates.',
  },
  {
    question: 'How can I track project progress?',
    answer:
      'Use the project workspace to follow progress, milestones and related updates as work moves forward.',
  },
  {
    question: 'How can I report a problem?',
    answer:
      'Use the available reporting options in your account to describe the issue so it can be reviewed by the platform team.',
  },
]

function FAQ() {
  const [expandedIndex, setExpandedIndex] = useState(null)
  const prefersReducedMotion = useReducedMotion()

  return (
    <section className="home-section faq-section" aria-labelledby="faq-heading">
      <div className="home-section__inner faq-section__inner">
        <div className="home-section__intro">
          <h2 className="home-section__title" id="faq-heading">
            Frequently Asked Questions
          </h2>
          <p className="home-section__subtitle">
            Quick answers to common questions about getting started.
          </p>
        </div>

        <div className="faq-list">
          {questions.map(({ question, answer }, index) => {
            const isExpanded = expandedIndex === index
            const panelId = `faq-answer-${index + 1}`
            const triggerId = `faq-question-${index + 1}`

            return (
              <article className="faq-item" key={question}>
                <h3 className="faq-item__heading">
                  <button
                    aria-controls={panelId}
                    aria-expanded={isExpanded}
                    className="faq-item__trigger"
                    id={triggerId}
                    onClick={() =>
                      setExpandedIndex(isExpanded ? null : index)
                    }
                    type="button"
                  >
                    <span>{question}</span>
                    <span className="faq-item__toggle-icon" aria-hidden="true">
                      {isExpanded ? <Minus size={20} /> : <Plus size={20} />}
                    </span>
                  </button>
                </h3>
                <motion.div
                  aria-hidden={!isExpanded}
                  aria-labelledby={triggerId}
                  className="faq-item__panel"
                  id={panelId}
                  initial={false}
                  inert={!isExpanded}
                  role="region"
                  animate={{
                    height: isExpanded ? 'auto' : 0,
                    opacity: isExpanded ? 1 : 0,
                  }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.24,
                    ease: 'easeInOut',
                  }}
                >
                  <p className="faq-item__answer">{answer}</p>
                </motion.div>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}

export default FAQ
