import { motion, useReducedMotion } from 'framer-motion'
import {
  BadgeCheck,
  ClipboardList,
  MessagesSquare,
  SearchCheck,
  Star,
  WalletCards,
} from 'lucide-react'
import './WhyChooseUs.css'

const features = [
  {
    title: 'AI-Based Matching',
    description: 'Discover professionals whose skills align with your project needs.',
    Icon: SearchCheck,
  },
  {
    title: 'Verified Freelancers',
    description: 'Find profiles reviewed through the platform verification process.',
    Icon: BadgeCheck,
  },
  {
    title: 'Real-Time Communication',
    description: 'Keep project conversations and updates connected to your work.',
    Icon: MessagesSquare,
  },
  {
    title: 'Project and Milestone Management',
    description: 'Organize project work into clear milestones and track progress.',
    Icon: ClipboardList,
  },
  {
    title: 'Payment Tracking',
    description: 'Follow payment progress alongside your project milestones.',
    Icon: WalletCards,
  },
  {
    title: 'Ratings and Reviews',
    description: 'Share feedback and learn from completed project experiences.',
    Icon: Star,
  },
]

function WhyChooseUs() {
  const prefersReducedMotion = useReducedMotion()

  return (
    <section className="home-section why-choose-us" aria-labelledby="why-heading">
      <div className="home-section__inner">
        <div className="home-section__intro">
          <h2 className="home-section__title" id="why-heading">
            Why Choose FreelanceHub?
          </h2>
          <p className="home-section__subtitle">
            Helpful tools and trusted workflows for every stage of your project.
          </p>
        </div>

        <div className="why-choose-us__grid">
          {features.map(({ title, description, Icon }, index) => (
            <motion.article
              className="feature-card"
              key={title}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{
                duration: prefersReducedMotion ? 0 : 0.38,
                delay: prefersReducedMotion ? 0 : index * 0.04,
              }}
            >
              <span className="feature-card__icon">
                <Icon aria-hidden="true" size={24} strokeWidth={1.8} />
              </span>
              <h3 className="feature-card__title">{title}</h3>
              <p className="feature-card__description">{description}</p>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  )
}

export default WhyChooseUs
