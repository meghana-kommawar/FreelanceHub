import {
  ArrowRight,
  BarChart3,
  BrainCircuit,
  BriefcaseBusiness,
  CheckCircle2,
  Clapperboard,
  Cloud,
  Code2,
  LayoutDashboard,
  Megaphone,
  Palette,
  PenTool,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { serviceCategories, servicesData } from '../../data/servicesData.js'
import './Services.css'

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

const popularSearches = ['React.js', 'Python', 'UI/UX', 'Logo Design', 'AWS', 'AI']

function Services() {
  const [searchTerm, setSearchTerm] = useState('')
  const [activeCategory, setActiveCategory] = useState('All Services')
  const prefersReducedMotion = useReducedMotion()
  const resultsRef = useRef(null)
  const searchInputRef = useRef(null)

  const filteredServices = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase()

    return servicesData.filter((service) => {
      const matchesCategory =
        activeCategory === 'All Services' || service.category === activeCategory
      const searchableContent = [
        service.title,
        service.category,
        service.description,
        ...service.tags,
        ...service.specializations,
        ...service.requiredSkills,
      ]
        .join(' ')
        .toLowerCase()
      const matchesSearch =
        !normalizedSearch || searchableContent.includes(normalizedSearch)

      return matchesCategory && matchesSearch
    })
  }, [activeCategory, searchTerm])

  const scrollToResults = () => {
    resultsRef.current?.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'start',
    })
  }

  const handleSearchSubmit = (event) => {
    event.preventDefault()
    scrollToResults()
  }

  const handlePopularSearch = (term) => {
    setSearchTerm(term)
    setActiveCategory('All Services')
    scrollToResults()
  }

  const clearFilters = () => {
    setSearchTerm('')
    setActiveCategory('All Services')
    searchInputRef.current?.focus()
  }

  return (
    <main className="services-page" id="main-content">
      <section className="services-hero" aria-labelledby="services-hero-title">
        <div className="services-container services-hero__layout">
          <motion.div
            className="services-hero__copy"
            initial={prefersReducedMotion ? false : { opacity: 0, x: -18 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.45 }}
          >
            <span className="services-eyebrow">
              <Sparkles aria-hidden="true" size={17} />
              Skills for every next step
            </span>
            <h1 id="services-hero-title">Explore Our Services</h1>
            <p>
              Discover talented professionals and find the right services to
              bring your ideas to life.
            </p>

            <form
              className="services-search"
              role="search"
              onSubmit={handleSearchSubmit}
            >
              <label className="services-visually-hidden" htmlFor="service-search">
                Search services, skills or technologies
              </label>
              <Search aria-hidden="true" className="services-search__icon" size={21} />
              <input
                autoComplete="off"
                id="service-search"
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Search for services, skills or technologies..."
                ref={searchInputRef}
                type="text"
                value={searchTerm}
              />
              {searchTerm && (
                <button
                  aria-label="Clear search"
                  className="services-search__clear"
                  onClick={() => setSearchTerm('')}
                  type="button"
                >
                  <X aria-hidden="true" size={18} />
                </button>
              )}
              <button className="button button--primary services-search__submit" type="submit">
                Search
              </button>
            </form>

            <div className="services-popular">
              <span>Popular searches:</span>
              <div className="services-popular__terms">
                {popularSearches.map((term) => (
                  <button
                    key={term}
                    onClick={() => handlePopularSearch(term)}
                    type="button"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>

          <motion.div
            aria-label="Illustration of professionals collaborating on technology and design"
            className="services-hero-art"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.55, delay: 0.08 }}
            role="img"
          >
            <div className="services-hero-art__halo" />
            <div className="services-hero-art__orbit services-hero-art__orbit--one" />
            <div className="services-hero-art__orbit services-hero-art__orbit--two" />
            <div className="services-hero-art__screen">
              <div className="services-hero-art__screen-top">
                <i />
                <i />
                <i />
                <span>project workspace</span>
              </div>
              <div className="services-hero-art__screen-content">
                <div className="services-hero-art__sidebar">
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
                <div className="services-hero-art__board">
                  <div className="services-hero-art__board-title" />
                  <div className="services-hero-art__board-row">
                    <span><Code2 aria-hidden="true" size={20} /></span>
                    <i />
                    <i />
                  </div>
                  <div className="services-hero-art__board-row">
                    <span><Palette aria-hidden="true" size={20} /></span>
                    <i />
                    <i />
                  </div>
                  <div className="services-hero-art__board-row">
                    <span><BrainCircuit aria-hidden="true" size={20} /></span>
                    <i />
                    <i />
                  </div>
                </div>
              </div>
            </div>
            <div className="services-hero-art__float services-hero-art__float--top">
              <CheckCircle2 aria-hidden="true" size={18} />
              Skilled professionals
            </div>
            <div className="services-hero-art__float services-hero-art__float--bottom">
              <Users aria-hidden="true" size={20} />
              <span><strong>Work together</strong><small>From idea to delivery</small></span>
            </div>
            <div className="services-hero-art__badge services-hero-art__badge--design">
              <Palette aria-hidden="true" size={19} />
            </div>
            <div className="services-hero-art__badge services-hero-art__badge--code">
              <Code2 aria-hidden="true" size={19} />
            </div>
          </motion.div>
        </div>
      </section>

      <section
        className="services-section services-catalog"
        id="service-categories"
        ref={resultsRef}
        aria-labelledby="services-catalog-title"
      >
        <div className="services-container">
          <div className="services-section__intro">
            <span className="services-section__eyebrow">Explore the possibilities</span>
            <h2 id="services-catalog-title">Find the Right Service for Your Project</h2>
            <p>Browse a range of skills and expertise to move your project forward.</p>
          </div>

          <div className="services-filters" aria-label="Filter services by category">
            {serviceCategories.map((category) => (
              <button
                aria-pressed={activeCategory === category}
                className={`services-filter${activeCategory === category ? ' is-active' : ''}`}
                key={category}
                onClick={() => setActiveCategory(category)}
                type="button"
              >
                {category}
              </button>
            ))}
          </div>

          <p className="services-results-count" aria-live="polite">
            Showing <strong>{filteredServices.length}</strong> of {servicesData.length} services
          </p>

          {filteredServices.length > 0 ? (
            <motion.div className="services-grid" layout={!prefersReducedMotion}>
              {filteredServices.map((service, index) => {
                const Icon = serviceIcons[service.icon]
                return (
                  <motion.article
                    className="service-card"
                    key={service.slug}
                    layout={!prefersReducedMotion}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{
                      duration: prefersReducedMotion ? 0 : 0.32,
                      delay: prefersReducedMotion ? 0 : Math.min(index % 3, 2) * 0.04,
                    }}
                  >
                    <div className={`service-card__icon service-card__icon--${service.icon}`}>
                      <Icon aria-hidden="true" size={25} strokeWidth={1.8} />
                    </div>
                    <h3>{service.title}</h3>
                    <p className="service-card__description">{service.description}</p>
                    <div className="service-card__tags" aria-label="Skills">
                      {service.tags.slice(0, 4).map((tag) => (
                        <span key={tag}>{tag}</span>
                      ))}
                    </div>
                    <Link
                      aria-label={`Explore ${service.title}`}
                      className="service-card__link"
                      to={`/services/${service.slug}`}
                    >
                      Explore Service
                      <ArrowRight aria-hidden="true" size={17} />
                    </Link>
                  </motion.article>
                )
              })}
            </motion.div>
          ) : (
            <div className="services-empty" role="status">
              <Search aria-hidden="true" size={26} />
              <h3>No matching services found</h3>
              <p>Try another search term or clear your filters to see all services.</p>
              <button className="button button--primary" onClick={clearFilters} type="button">
                Clear Filters
              </button>
            </div>
          )}
          {filteredServices.length > 0 &&
            (searchTerm || activeCategory !== 'All Services') && (
              <div className="services-clear-wrap">
                <button className="services-clear-filters" onClick={clearFilters} type="button">
                  Clear Filters
                </button>
              </div>
            )}
        </div>
      </section>

      <section className="services-section services-start" aria-labelledby="services-start-title">
        <div className="services-container">
          <div className="services-section__intro">
            <span className="services-section__eyebrow">A simple way to begin</span>
            <h2 id="services-start-title">How to Get Started</h2>
            <p>Move from finding the right expertise to starting meaningful work.</p>
          </div>
          <div className="services-steps">
            <div className="services-step">
              <div className="services-step__icon"><Search aria-hidden="true" size={25} /></div>
              <span className="services-step__number">01</span>
              <h3>Choose a Service</h3>
              <p>Explore service categories and find the expertise your project needs.</p>
            </div>
            <div className="services-step__connector" aria-hidden="true"><ArrowRight size={22} /></div>
            <div className="services-step">
              <div className="services-step__icon"><Users aria-hidden="true" size={25} /></div>
              <span className="services-step__number">02</span>
              <h3>Find a Suitable Freelancer</h3>
              <p>Review relevant skills and connect with a professional who fits your work.</p>
            </div>
            <div className="services-step__connector" aria-hidden="true"><ArrowRight size={22} /></div>
            <div className="services-step">
              <div className="services-step__icon"><CheckCircle2 aria-hidden="true" size={25} /></div>
              <span className="services-step__number">03</span>
              <h3>Start Your Project</h3>
              <p>Discuss the requirements and collaborate toward your project goals.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="services-section services-cta" aria-labelledby="services-cta-title">
        <div className="services-container services-cta__inner">
          <div className="services-cta__ornament services-cta__ornament--one" />
          <div className="services-cta__ornament services-cta__ornament--two" />
          <span className="services-cta__eyebrow">Your next project starts here</span>
          <h2 id="services-cta-title">Can&apos;t Find What You&apos;re Looking For?</h2>
          <p>
            Share your project requirements and discover professionals who match your needs.
          </p>
          <div className="services-cta__actions">
            <Link className="button services-cta__button services-cta__button--light" to="/client/register">
              Post a Project <ArrowRight aria-hidden="true" size={18} />
            </Link>
            <Link className="button services-cta__button services-cta__button--outline" to="/contact">
              Contact Us
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
}

export default Services