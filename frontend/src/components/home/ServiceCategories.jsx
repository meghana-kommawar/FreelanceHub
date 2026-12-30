import { motion, useReducedMotion } from 'framer-motion'
import {
  BarChart3,
  BrainCircuit,
  Code2,
  FileText,
  Megaphone,
  Palette,
  PenTool,
  Smartphone,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import './ServiceCategories.css'

const services = [
  {
    title: 'Web Development',
    description: 'Build responsive websites and reliable web applications.',
    Icon: Code2,
    tone: 'mint',
  },
  {
    title: 'Mobile App Development',
    description: 'Create useful mobile experiences for iOS and Android.',
    Icon: Smartphone,
    tone: 'blue',
  },
  {
    title: 'UI/UX Design',
    description: 'Make digital products intuitive, accessible and engaging.',
    Icon: PenTool,
    tone: 'purple',
  },
  {
    title: 'Artificial Intelligence & Machine Learning',
    description: 'Turn data and intelligent models into practical tools.',
    Icon: BrainCircuit,
    tone: 'mint',
  },
  {
    title: 'Digital Marketing',
    description: 'Reach the right audience with thoughtful digital campaigns.',
    Icon: Megaphone,
    tone: 'peach',
  },
  {
    title: 'Graphic Design',
    description: 'Create memorable visual identities and brand assets.',
    Icon: Palette,
    tone: 'pink',
  },
  {
    title: 'Content Writing',
    description: 'Share your message with clear, compelling content.',
    Icon: FileText,
    tone: 'blue',
  },
  {
    title: 'Data Science & Analytics',
    description: 'Find useful insights and make confident, data-informed choices.',
    Icon: BarChart3,
    tone: 'purple',
  },
]

function ServiceCategories() {
  const prefersReducedMotion = useReducedMotion()

  return (
    <section className="home-section service-categories" aria-labelledby="services-heading">
      <div className="home-section__inner">
        <div className="home-section__intro">
          <h2 className="home-section__title" id="services-heading">
            Explore Popular Services
          </h2>
          <p className="home-section__subtitle">
            Find the right professionals for your next project.
          </p>
        </div>

        <div className="service-categories__grid">
          {services.map(({ title, description, Icon, tone }, index) => (
            <motion.article
              className="service-card"
              key={title}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.18 }}
              transition={{
                duration: prefersReducedMotion ? 0 : 0.38,
                delay: prefersReducedMotion ? 0 : index * 0.035,
              }}
            >
              <span className={`service-card__icon service-card__icon--${tone}`}>
                <Icon aria-hidden="true" size={25} strokeWidth={1.8} />
              </span>
              <h3 className="service-card__title">{title}</h3>
              <p className="service-card__description">{description}</p>
            </motion.article>
          ))}
        </div>

        <div className="home-section__action">
          <Link className="button button--primary" to="/services">
            View All Services
          </Link>
        </div>
      </div>
    </section>
  )
}

export default ServiceCategories
