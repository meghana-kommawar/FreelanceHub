import Navbar from './components/navbar/Navbar.jsx'
import Footer from './components/footer/Footer.jsx'
import AppRoutes from './routes/AppRoutes.jsx'
import { useLocation } from 'react-router-dom'
import FreelancerAuthProvider from './context/FreelancerAuthProvider.jsx'

function App() {
  const { pathname } = useLocation()
  const isAuthenticationPage =
    pathname.startsWith('/admin/') ||
    pathname.startsWith('/client/') ||
    pathname.startsWith('/freelancer/') ||
    /^\/(?:client|freelancer|admin)\/(?:register|login|forgot-password|reset-password|dashboard)(?:\/|$)/.test(pathname) ||
    pathname.startsWith('/otp') ||
    pathname === '/reset-password' ||
    pathname === '/client/dashboard'

  return (
    <FreelancerAuthProvider>
      <>
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        {!isAuthenticationPage && <Navbar />}
        <AppRoutes />
        {!isAuthenticationPage && <Footer />}
      </>
    </FreelancerAuthProvider>
  )
}

export default App