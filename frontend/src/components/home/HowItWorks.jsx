import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useRef, useState } from 'react'
import './HowItWorks.css'

const workflows = {
  clients: [
    {
      title: 'Create an Account',
      description: 'Set up your client account to start planning your project.',
    },
    {
      title: 'Post a Project',
      description: 'Describe the work, skills and outcomes you need.',
    },
    {
      title: 'Find and Hire Talent',
      description: 'Review relevant professionals and choose a good fit.',
    },
    {
      title: 'Collaborate and Pay',
      description: 'Work together, follow progress and manage payment.',
    },
  ],
  freelancers: [
    {
      title: 'Register and Complete Your Profile',
      description: 'Showcase your skills, experience and portfolio.',
    },
    {
      title: 'Get Verified by Admin',
      description: 'Complete the platform review process for your profile.',
    },
    {
      title: 'Find and Apply for Projects',
      description: 'Explore relevant opportunities and submit proposals.',
    },
    {
      title: 'Complete Work and Get Paid',
      description: 'Deliver agreed work and track payment progress.',
    },
  ],
}

const tabs = [
  { id: 'clients', label: 'For Clients' },
  { id: 'freelancers', label: 'For Freelancers' },
]

function HowItWorks() {
  const [activeTab, setActiveTab] = useState('clients')
  const tabRefs = useRef([])
  const prefersReducedMotion = useReducedMotion()

  const handleTabKeyDown = (event, currentIndex) => {
    let nextIndex = currentIndex
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % tabs.length
    if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + tabs.length) % tabs.length
    if (event.key === 'Home') nextIndex = 0
    if (event.key === 'End') nextIndex = tabs.length - 1
    if (nextIndex === currentIndex) return

    event.preventDefault()
    setActiveTab(tabs[nextIndex].id)
    tabRefs.current[nextIndex]?.focus()
  }

  return (
    <section
      className="home-section how-it-works"
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
    >
      <div className="home-section__inner">
        <div className="home-section__intro">
          <h2 className="home-section__title" id="how-it-works-heading">
            How FreelanceHub Works
          </h2>
          <p className="home-section__subtitle">
            A clear path from your first step to project completion.
          </p>
        </div>

        <div className="how-it-works__tabs" role="tablist" aria-label="Choose your path">
          {tabs.map(({ id, label }, index) => (
            <button
              aria-controls="how-it-works-panel"
              aria-selected={activeTab === id}
              className={`how-it-works__tab${activeTab === id ? ' is-active' : ''}`}
              id={`how-it-works-tab-${id}`}
              key={id}
              onClick={() => setActiveTab(id)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
              ref={(element) => {
                tabRefs.current[index] = element
              }}
              role="tab"
              tabIndex={activeTab === id ? 0 : -1}
              type="button"
            >
              {label}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            animate={{ opacity: 1, y: 0 }}
            className="how-it-works__panel"
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            id="how-it-works-panel"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            key={activeTab}
            role="tabpanel"
            aria-labelledby={`how-it-works-tab-${activeTab}`}
            transition={{ duration: prefersReducedMotion ? 0 : 0.24 }}
          >
            <ol className="how-it-works__steps">
              {workflows[activeTab].map(({ title, description }, index) => (
                <li className="how-step" key={title}>
                  <span className="how-step__number" aria-hidden="true">
                    {index + 1}
                  </span>
                  <h3 className="how-step__title">{title}</h3>
                  <p className="how-step__description">{description}</p>
                </li>
              ))}
            </ol>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  )
}

export default HowItWorks
