import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowRight,
  BadgeCheck,
  BriefcaseBusiness,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  Handshake,
  Laptop,
  Lightbulb,
  MessageSquare,
  MessagesSquare,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  Users,
  WalletCards,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import './About.css'

const offerItems = [
  {
    title: 'AI-Based Matching',
    description:
      'Connect project needs with freelancer skills to find relevant opportunities.',
    Icon: Sparkles,
  },
  {
    title: 'Freelancer Verification',
    description:
      'Give clients more confidence with a review process for freelancer profiles.',
    Icon: BadgeCheck,
  },
  {
    title: 'Real-Time Communication',
    description:
      'Keep project conversations and updates connected to the work.',
    Icon: MessagesSquare,
  },
  {
    title: 'Project and Task Management',
    description:
      'Organize projects into tasks and milestones that are easier to follow.',
    Icon: ClipboardCheck,
  },
  {
    title: 'Payment and Earnings Tracking',
    description:
      'Follow payment progress and earnings as projects move forward.',
    Icon: WalletCards,
  },
  {
    title: 'Ratings and Reviews',
    description:
      'Share feedback after completed work and build a stronger professional profile.',
    Icon: Star,
  },
]

const values = [
  {
    title: 'Trust',
    description:
      'Build stronger working relationships through thoughtful verification and clear expectations.',
    Icon: ShieldCheck,
    tone: 'mint',
  },
  {
    title: 'Transparency',
    description:
      'Keep project communication, progress and next steps easy to understand.',
    Icon: Eye,
    tone: 'blue',
  },
  {
    title: 'Innovation',
    description:
      'Use practical technology to make finding and managing freelance work simpler.',
    Icon: Lightbulb,
    tone: 'peach',
  },
  {
    title: 'Collaboration',
    description:
      'Help clients and freelancers bring their expertise together to do great work.',
    Icon: Handshake,
    tone: 'purple',
  },
]

const technologies = [
  'React.js',
  'Node.js',
  'Express.js',
  'MongoDB',
  'Socket.IO',
  'REST APIs',
  'JWT Authentication',
]

function Reveal({ children, className = '', delay = 0, reducedMotion }) {
  return (
    <motion.div
      className={className}
      initial={reducedMotion ? false : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{
        duration: reducedMotion ? 0 : 0.42,
        delay: reducedMotion ? 0 : delay,
      }}
    >
      {children}
    </motion.div>
  )
}

function About() {
  const prefersReducedMotion = useReducedMotion()

  return (
    <main className="about-page" id="main-content">
      <section className="home-section about-hero" aria-labelledby="about-hero-heading">
        <div className="home-section__inner about-hero__layout">
          <motion.div
            className="about-hero__copy"
            initial={prefersReducedMotion ? false : { opacity: 0, x: -18 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.45 }}
          >
            <p className="about-badge">
              <Sparkles aria-hidden="true" size={16} />
              About FreelanceHub
            </p>
            <h1 className="about-hero__heading" id="about-hero-heading">
              <span>Connecting Talent.</span>
              <span className="about-text-accent">Creating Opportunities.</span>
            </h1>
            <p className="about-hero__description">
              FreelanceHub connects talented freelancers with clients who need
              their expertise. From discovering opportunities to managing
              projects, our platform brings communication, hiring and
              collaboration together in one place.
            </p>
            <div className="about-hero__actions">
              <Link className="button button--primary" to="/services">
                Explore Services
                <ArrowRight aria-hidden="true" size={18} />
              </Link>
              <Link
                className="button about-button--outline"
                to="/about#join-freelancehub"
              >
                Get Started
              </Link>
            </div>
          </motion.div>

          <motion.div
            className="about-hero__art"
            role="img"
            aria-label="People collaborating around a shared project workspace"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.5,
              delay: prefersReducedMotion ? 0 : 0.12,
            }}
          >
            <div className="about-hero__art-orbit about-hero__art-orbit--one" />
            <div className="about-hero__art-orbit about-hero__art-orbit--two" />
            <div className="about-workspace">
              <div className="about-workspace__topbar">
                <span />
                <span />
                <span />
                <p>Project workspace</p>
                <Users aria-hidden="true" size={19} />
              </div>
              <div className="about-workspace__body">
                <div className="about-workspace__sidebar" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                  <i />
                </div>
                <div className="about-workspace__board">
                  <div className="about-workspace__board-heading">
                    <span />
                    <span />
                  </div>
                  <div className="about-workspace__columns">
                    <div className="about-workspace__task-column">
                      <span className="about-workspace__column-label" />
                      <span className="about-workspace__task">
                        <i />
                        <i />
                      </span>
                      <span className="about-workspace__task">
                        <i />
                        <i />
                      </span>
                    </div>
                    <div className="about-workspace__task-column">
                      <span className="about-workspace__column-label about-workspace__column-label--mint" />
                      <span className="about-workspace__task">
                        <i />
                        <i />
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="about-workspace__laptop-base" />
            </div>
            <div className="about-hero__float about-hero__float--chat">
              <MessageSquare aria-hidden="true" size={21} />
            </div>
            <div className="about-hero__float about-hero__float--check">
              <CheckCircle2 aria-hidden="true" size={23} />
            </div>
            <div className="about-hero__people">
              <span>
                <Users aria-hidden="true" size={24} />
              </span>
              <div>
                <strong>Work, together</strong>
                <small>Ideas into outcomes</small>
              </div>
            </div>
            <Laptop className="about-hero__laptop-icon" aria-hidden="true" size={25} />
          </motion.div>
        </div>
      </section>

      <section
        className="home-section about-who"
        aria-labelledby="about-who-heading"
      >
        <div className="home-section__inner about-who__layout">
          <Reveal className="about-who__visual" reducedMotion={prefersReducedMotion}>
            <div className="about-who__visual-center">
              <BriefcaseBusiness aria-hidden="true" size={36} />
              <span>FreelanceHub</span>
            </div>
            <span className="about-who__visual-node about-who__visual-node--top">
              <Users aria-hidden="true" size={25} />
            </span>
            <span className="about-who__visual-node about-who__visual-node--right">
              <MessagesSquare aria-hidden="true" size={24} />
            </span>
            <span className="about-who__visual-node about-who__visual-node--bottom">
              <ClipboardCheck aria-hidden="true" size={25} />
            </span>
            <span className="about-who__visual-node about-who__visual-node--left">
              <Sparkles aria-hidden="true" size={24} />
            </span>
            <span className="about-who__visual-line about-who__visual-line--vertical" />
            <span className="about-who__visual-line about-who__visual-line--horizontal" />
          </Reveal>

          <Reveal className="about-who__copy" reducedMotion={prefersReducedMotion}>
            <p className="about-eyebrow">Built for better collaboration</p>
            <h2 className="about-section__heading" id="about-who-heading">
              Who We Are
            </h2>
            <p>
              FreelanceHub is a freelancer hiring and project collaboration
              platform designed to simplify the way clients and freelancers
              work together.
            </p>
            <p>
              Clients can discover skilled professionals, post projects and
              manage their work. Freelancers can showcase their skills, find
              suitable opportunities and build professional relationships.
            </p>
            <p>
              Our platform brings project management, communication,
              skill-based matching and freelancer verification into a single
              environment.
            </p>
          </Reveal>
        </div>
      </section>

      <section
        className="home-section about-mission"
        aria-labelledby="about-mission-heading"
      >
        <div className="home-section__inner">
          <div className="home-section__intro">
            <p className="about-eyebrow">What guides us</p>
            <h2 className="home-section__title" id="about-mission-heading">
              Our Mission and Vision
            </h2>
          </div>
          <div className="about-mission__grid">
            <Reveal reducedMotion={prefersReducedMotion}>
              <article className="about-purpose-card about-purpose-card--mission">
                <span className="about-purpose-card__icon">
                  <Target aria-hidden="true" size={29} />
                </span>
                <h3>Our Mission</h3>
                <p>
                  To simplify freelance hiring and project collaboration by
                  connecting clients with skilled professionals through an
                  accessible and reliable digital platform.
                </p>
              </article>
            </Reveal>
            <Reveal delay={0.08} reducedMotion={prefersReducedMotion}>
              <article className="about-purpose-card about-purpose-card--vision">
                <span className="about-purpose-card__icon">
                  <Eye aria-hidden="true" size={29} />
                </span>
                <h3>Our Vision</h3>
                <p>
                  To create a trusted freelance community where professionals
                  can discover opportunities, develop their careers and
                  collaborate without geographical limitations.
                </p>
              </article>
            </Reveal>
          </div>
        </div>
      </section>

      <section
        className="home-section about-offer"
        aria-labelledby="about-offer-heading"
      >
        <div className="home-section__inner">
          <div className="home-section__intro">
            <p className="about-eyebrow">Tools for meaningful work</p>
            <h2 className="home-section__title" id="about-offer-heading">
              What We Offer
            </h2>
          </div>
          <div className="about-offer__grid">
            {offerItems.map(({ title, description, Icon }, index) => (
              <Reveal
                className="about-offer__reveal"
                delay={(index % 3) * 0.04}
                key={title}
                reducedMotion={prefersReducedMotion}
              >
                <article className="about-feature-card">
                  <span className="about-feature-card__icon">
                    <Icon aria-hidden="true" size={24} />
                  </span>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section
        className="home-section about-values"
        aria-labelledby="about-values-heading"
      >
        <div className="home-section__inner">
          <div className="home-section__intro">
            <p className="about-eyebrow">How we work</p>
            <h2 className="home-section__title" id="about-values-heading">
              Our Core Values
            </h2>
          </div>
          <div className="about-values__grid">
            {values.map(({ title, description, Icon, tone }, index) => (
              <Reveal
                className="about-values__reveal"
                delay={index * 0.04}
                key={title}
                reducedMotion={prefersReducedMotion}
              >
                <article className="about-value-card">
                  <span className={`about-value-card__icon about-value-card__icon--${tone}`}>
                    <Icon aria-hidden="true" size={25} />
                  </span>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section
        className="home-section about-technology"
        aria-labelledby="about-technology-heading"
      >
        <div className="home-section__inner">
          <Reveal
            className="home-section__intro"
            reducedMotion={prefersReducedMotion}
          >
            <p className="about-eyebrow">Built with proven tools</p>
            <h2 className="home-section__title" id="about-technology-heading">
              Technology Behind FreelanceHub
            </h2>
          </Reveal>
          <div className="about-technology__badges" aria-label="Technology stack">
            {technologies.map((technology, index) => (
              <Reveal
                className="about-technology__badge-reveal"
                delay={(index % 4) * 0.035}
                key={technology}
                reducedMotion={prefersReducedMotion}
              >
                <span className="about-technology__badge">{technology}</span>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section
        className="home-section about-join"
        id="join-freelancehub"
        aria-labelledby="about-join-heading"
      >
        <Reveal className="about-join__card" reducedMotion={prefersReducedMotion}>
          <p className="about-join__eyebrow">Your next project starts here</p>
          <h2 id="about-join-heading">Let&apos;s Build Something Together</h2>
          <p className="about-join__description">
            Whether you are looking for talented professionals or searching for
            your next opportunity, FreelanceHub is here to support your journey.
          </p>
          <div className="about-join__actions">
            <Link
              className="button about-join__button about-join__button--light"
              to="/client/register"
            >
              Hire a Freelancer
              <ArrowRight aria-hidden="true" size={18} />
            </Link>
            <Link
              className="button about-join__button about-join__button--outline"
              to="/freelancer/register"
            >
              Become a Freelancer
            </Link>
          </div>
        </Reveal>
      </section>
    </main>
  )
}

export default About
