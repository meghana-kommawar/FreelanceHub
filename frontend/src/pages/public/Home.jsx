import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowRight,
  MessagesSquare,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import homeBackgroundVideo from '../../assets/videos/home-bg.mp4.mp4'
import CallToAction from '../../components/home/CallToAction.jsx'
import FAQ from '../../components/home/FAQ.jsx'
import HowItWorks from '../../components/home/HowItWorks.jsx'
import ServiceCategories from '../../components/home/ServiceCategories.jsx'
import WhyChooseUs from '../../components/home/WhyChooseUs.jsx'
import './Home.css'

const heroMotion = {
  hidden: { opacity: 0, x: -24 },
  visible: { opacity: 1, x: 0 },
}

function Home() {
  const videoRef = useRef(null)
  const prefersReducedMotion = useReducedMotion()
  const [isVideoPlaying, setIsVideoPlaying] = useState(!prefersReducedMotion)

  useEffect(() => {
    if (prefersReducedMotion) {
      videoRef.current?.pause()
    }
  }, [prefersReducedMotion])

  const toggleVideoPlayback = () => {
    const video = videoRef.current
    if (!video) return

    if (video.paused) {
      video.play().catch(() => setIsVideoPlaying(false))
    } else {
      video.pause()
    }
  }

  return (
    <>
    <main className="hero" id="main-content">
      <video
        aria-hidden="true"
        autoPlay={!prefersReducedMotion}
        className="hero__video"
        loop
        muted
        playsInline
        ref={videoRef}
        onPause={() => setIsVideoPlaying(false)}
        onPlay={() => setIsVideoPlaying(true)}
      >
        <source src={homeBackgroundVideo} type="video/mp4" />
      </video>

      <div className="hero__content">
        <motion.p
          className="hero__badge"
          initial={prefersReducedMotion ? false : 'hidden'}
          animate="visible"
          variants={heroMotion}
          transition={{ duration: 0.55, delay: 0.15 }}
        >
          <Sparkles aria-hidden="true" size={15} />
          AI-Powered Freelance Marketplace
        </motion.p>

        <motion.h1
          className="hero__title"
          initial={prefersReducedMotion ? false : 'hidden'}
          animate="visible"
          variants={heroMotion}
          transition={{ duration: 0.65, delay: 0.25 }}
        >
          <span>Find Talent.</span>
          <span className="hero__title-accent">Build Together.</span>
        </motion.h1>

        <motion.p
          className="hero__description"
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.45 }}
        >
          Connect with skilled freelancers, discover exciting projects and
          collaborate seamlessly from hiring to project completion.
        </motion.p>

        <motion.div
          className="hero__actions"
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.6 }}
        >
          <Link className="button button--primary" to="/client/register">
            Hire a Freelancer
            <ArrowRight aria-hidden="true" size={18} />
          </Link>
          <Link className="button button--outline" to="/freelancer/register">
            Become a Freelancer
          </Link>
        </motion.div>

        <motion.ul
          className="hero__trust"
          aria-label="FreelanceHub features"
          initial={prefersReducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.75 }}
        >
          <li className="hero__trust-item">
            <ShieldCheck aria-hidden="true" size={17} />
            Verified Freelancers
          </li>
          <li className="hero__trust-item">
            <Sparkles aria-hidden="true" size={17} />
            AI-Based Matching
          </li>
          <li className="hero__trust-item">
            <MessagesSquare aria-hidden="true" size={17} />
            Real-Time Collaboration
          </li>
        </motion.ul>
      </div>

      <button
        aria-label={isVideoPlaying ? 'Pause background video' : 'Play background video'}
        className="hero__video-control"
        onClick={toggleVideoPlayback}
        type="button"
      >
        {isVideoPlaying ? (
          <Pause aria-hidden="true" size={17} />
        ) : (
          <Play aria-hidden="true" size={17} />
        )}
      </button>
    </main>
    <ServiceCategories />
    <HowItWorks />
    <WhyChooseUs />
    <FAQ />
    <CallToAction />
    </>
  )
}

export default Home