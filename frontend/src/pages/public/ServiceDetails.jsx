import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BrainCircuit,
  BriefcaseBusiness,
  Check,
  CheckCircle2,
  Clapperboard,
  Cloud,
  Code2,
  LayoutDashboard,
  Megaphone,
  Palette,
  PenTool,
  ShieldCheck,
  Smartphone,
  Users,
} from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { Link, useParams } from 'react-router-dom'
import { servicesData } from '../../data/servicesData.js'
import './ServiceDetails.css'

const serviceIcons = {
  web: Code2,
  mobile: Smartphone,
  design: LayoutDashboard,
  ai: BrainCircuit,
  graphic: Palette,
  marketing: Megaphone,
  writing: PenTool,
  analytics: BarChart3,
  cloud: Cloud,
  video: Clapperboard,
  security: ShieldCheck,
  business: BriefcaseBusiness,
}

function ServiceDetails() {
  const { slug } = useParams()
  const service = servicesData.find((item) => item.slug === slug)
  const prefersReducedMotion = useReducedMotion()

  if (!service) {
    return (
      <main className="service-details-page service-details-page--not-found" id="main-content">
        <div className="service-not-found">
          <span className="service-details-eyebrow">Service directory</span>
          <h1>Service Not Found</h1>
          <p>
            We couldn&apos;t find that service. Browse the service directory to explore
            the available options.
          </p>
          <Link className="button button--primary" to="/services">
            <ArrowLeft aria-hidden="true" size={18} />
            Back to Services
          </Link>
        </div>
      </main>
    )
  }

  const Icon = serviceIcons[service.icon]
  const relatedServices = service.relatedServices
    .map((relatedSlug) => servicesData.find((item) => item.slug === relatedSlug))
    .filter(Boolean)

  return (
    <main className="service-details-page" id="main-content">
      <section className="service-details-hero" aria-labelledby="service-details-title">
        <div className="service-details-container">
          <Link className="service-details-back" to="/services">
            <ArrowLeft aria-hidden="true" size={18} />
            Back to Services
          </Link>
          <div className="service-details-hero__layout">
            <motion.div
              className="service-details-hero__copy"
              initial={prefersReducedMotion ? false : { opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.4 }}
            >
              <span className="service-details-eyebrow">{service.category}</span>
              <h1 id="service-details-title">{service.title}</h1>
              <p>{service.detailedDescription}</p>
              <div className="service-details-hero__actions">
                <Link className="button button--primary" to="/client/register">
                  Hire a Freelancer <ArrowRight aria-hidden="true" size={18} />
                </Link>
                <Link className="button service-details-button--outline" to="/freelancer/register">
                  Offer This Service
                </Link>
              </div>
            </motion.div>
            <motion.div
              aria-hidden="true"
              className={`service-details-art service-details-art--${service.icon}`}
              initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.45, delay: 0.05 }}
            >
              <div className="service-details-art__orbit service-details-art__orbit--outer" />
              <div className="service-details-art__orbit service-details-art__orbit--inner" />
              <div className="service-details-art__tile">
                <Icon size={64} strokeWidth={1.4} />
              </div>
              <div className="service-details-art__mini service-details-art__mini--one">
                <CheckCircle2 size={20} />
              </div>
              <div className="service-details-art__mini service-details-art__mini--two">
                <Users size={20} />
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      <section className="service-details-section" aria-labelledby="service-overview-title">
        <div className="service-details-container service-details-overview">
          <div className="service-details-section__intro">
            <span className="service-details-eyebrow">Service overview</span>
            <h2 id="service-overview-title">Expertise for your project</h2>
            <p>{service.detailedDescription}</p>
          </div>
          <div className="service-details-panels">
            <article className="service-details-panel">
              <div className="service-details-panel__heading">
                <span className="service-details-panel__icon"><BriefcaseBusiness size={21} /></span>
                <h3>Available Specializations</h3>
              </div>
              <ul>
                {service.specializations.map((item) => (
                  <li key={item}><Check aria-hidden="true" size={17} />{item}</li>
                ))}
              </ul>
            </article>
            <article className="service-details-panel">
              <div className="service-details-panel__heading">
                <span className="service-details-panel__icon service-details-panel__icon--mint">
                  <Code2 size={21} />
                </span>
                <h3>Relevant Skills</h3>
              </div>
              <div className="service-details-skills">
                {service.requiredSkills.map((skill) => <span key={skill}>{skill}</span>)}
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="service-details-section service-details-examples" aria-labelledby="service-examples-title">
        <div className="service-details-container service-details-examples__layout">
          <div>
            <span className="service-details-eyebrow">Ideas to get started</span>
            <h2 id="service-examples-title">Common Project Examples</h2>
            <p>
              Every project is different. These examples can help you describe the
              kind of support you are looking for.
            </p>
          </div>
          <ul className="service-details-example-list">
            {service.projectExamples.map((example) => (
              <li key={example}>
                <span><CheckCircle2 aria-hidden="true" size={19} /></span>
                {example}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="service-details-section" aria-labelledby="service-benefits-title">
        <div className="service-details-container">
          <div className="service-details-section__intro">
            <span className="service-details-eyebrow">Why work with a freelancer?</span>
            <h2 id="service-benefits-title">Flexible Expertise, Focused on Your Goals</h2>
          </div>
          <div className="service-details-benefits">
            {service.benefits.map((benefit) => (
              <article className="service-details-benefit" key={benefit}>
                <span><CheckCircle2 aria-hidden="true" size={21} /></span>
                <p>{benefit}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {relatedServices.length > 0 && (
        <section className="service-details-section service-details-related" aria-labelledby="related-services-title">
          <div className="service-details-container">
            <div className="service-details-section__intro">
              <span className="service-details-eyebrow">Explore more expertise</span>
              <h2 id="related-services-title">Related Services</h2>
            </div>
            <div className="service-details-related__grid">
              {relatedServices.map((related) => (
                <Link
                  className="service-details-related-card"
                  key={related.slug}
                  to={`/services/${related.slug}`}
                >
                  <span>{related.title}</span>
                  <ArrowRight aria-hidden="true" size={18} />
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </main>
  )
}

export default ServiceDetails
