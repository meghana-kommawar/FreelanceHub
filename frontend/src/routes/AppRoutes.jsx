import { useReducedMotion } from 'framer-motion'
import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import AuthLayout from '../components/auth/AuthLayout.jsx'
import About from '../pages/public/About.jsx'
import Feedback from '../pages/public/Feedback.jsx'
import Home from '../pages/public/Home.jsx'
import NotFound from '../pages/public/NotFound.jsx'
import ServiceDetails from '../pages/public/ServiceDetails.jsx'
import Services from '../pages/public/Services.jsx'
import ProtectedRoute from './ProtectedRoute.jsx'
import ProtectedFreelancerRoute from './ProtectedFreelancerRoute.jsx'
import ProtectedAdminRoute from './ProtectedAdminRoute.jsx'
import ClientPageLayout from '../layouts/AuthLayout.jsx'
import FreelancerLayout from '../layouts/FreelancerLayout.jsx'
import '../pages/client/ClientWorkspace.css'
import '../pages/portal/PortalModulePage.css'
const PortalLayout = lazy(() => import('../layouts/PortalLayout.jsx'))
const WorkspaceModulePage = lazy(() => import('../pages/portal/WorkspaceModulePage.jsx'))

const Contact = lazy(() => import('../pages/public/Contact.jsx'))
const ClientRegister = lazy(() => import('../pages/auth/ClientRegister.jsx'))
const FreelancerRegister = lazy(() => import('../pages/auth/FreelancerRegister.jsx'))
const ClientLogin = lazy(() => import('../pages/auth/ClientLogin.jsx'))
const FreelancerLogin = lazy(() => import('../pages/auth/FreelancerLogin.jsx'))
const ForgotPassword = lazy(() => import('../pages/auth/ForgotPassword.jsx'))
const ResetPassword = lazy(() => import('../pages/auth/ResetPassword.jsx'))
const ClientDashboard = lazy(() => import('../pages/client/ClientDashboard.jsx'))
const ClientProfilePage = lazy(() => import('../pages/client/ClientProfilePage.jsx'))
const ClientPostProjectPage = lazy(() => import('../pages/client/ClientPostProjectPage.jsx'))
const ClientProjectsPage = lazy(() => import('../pages/client/ClientProjectsPage.jsx'))
const ClientFindFreelancersPage = lazy(() => import('../pages/client/ClientFindFreelancersPage.jsx'))
const ClientHiredFreelancersPage = lazy(() => import('../pages/client/ClientHiredFreelancersPage.jsx'))
const ClientPaymentsPage = lazy(() => import('../pages/client/ClientPaymentsPage.jsx'))
const ClientSettingsPage = lazy(() => import('../pages/client/ClientSettingsPage.jsx'))
const ClientReviewsComplaintsPage = lazy(() => import('../pages/client/ClientReviewsComplaintsPage.jsx'))
const FreelancerForgotPassword = lazy(() => import('../pages/auth/FreelancerForgotPassword.jsx'))
const FreelancerResetPassword = lazy(() => import('../pages/auth/FreelancerResetPassword.jsx'))
const FreelancerDashboard = lazy(() => import('../pages/freelancer/FreelancerDashboard.jsx'))
const FreelancerFindProjects = lazy(() => import('../pages/freelancer/FindProjects.jsx'))
const FreelancerApplications = lazy(() => import('../pages/freelancer/MyApplications.jsx'))
const FreelancerProjects = lazy(() => import('../pages/freelancer/MyProjects.jsx'))
const FreelancerEarnings = lazy(() => import('../pages/freelancer/EarningsPayments.jsx'))
const FreelancerReviewsComplaints = lazy(() => import('../pages/freelancer/ReviewsComplaints.jsx'))
const FreelancerProfile = lazy(() => import('../pages/freelancer/FreelancerProfile.jsx'))
const FreelancerPortfolio = lazy(() => import('../pages/freelancer/MyPortfolio.jsx'))
const FreelancerPaymentQR = lazy(() => import('../pages/freelancer/PaymentQR.jsx'))
const FreelancerSettings = lazy(() => import('../pages/freelancer/Settings.jsx'))
const FreelancerMessages = lazy(() => import('../components/portal/ChatWorkspace.jsx'))
const AdminLogin = lazy(() => import('../pages/auth/AdminLogin.jsx'))
const AdminLayout = lazy(() => import('../layouts/AdminLayout.jsx'))
const AdminDashboard = lazy(() => import('../pages/admin/AdminDashboard.jsx'))
const AdminAccountsPage = lazy(() => import('../pages/admin/AdminAccountsPage.jsx'))
const AdminApprovalsPage = lazy(() => import('../pages/admin/AdminApprovalsPage.jsx'))
const AdminAnalyticsPage = lazy(() => import('../pages/admin/AdminAnalyticsPage.jsx'))
const AdminSettingsPage = lazy(() => import('../pages/admin/AdminSettingsPage.jsx'))
const AdminOperationsPage = lazy(() => import('../pages/admin/AdminOperationsPage.jsx'))

function AppRoutes() {
  const location = useLocation()
  const prefersReducedMotion = useReducedMotion()

  useEffect(() => {
    if (!location.hash) return undefined

    const animationFrame = window.requestAnimationFrame(() => {
      document
        .getElementById(decodeURIComponent(location.hash.slice(1)))
        ?.scrollIntoView({
          behavior: prefersReducedMotion ? 'auto' : 'smooth',
        })
    })

    return () => window.cancelAnimationFrame(animationFrame)
  }, [location.hash, location.key, location.pathname, prefersReducedMotion])

  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/about" element={<About />} />
      <Route
        path="/client/register"
        element={(
          <Suspense
            fallback={(
              <AuthLayout>
                <p className="auth-placeholder-card" role="status">
                  Loading client registration...
                </p>
              </AuthLayout>
            )}
          >
            <ClientRegister />
          </Suspense>
        )}
      />
      <Route
        path="/freelancer/register"
        element={(
          <Suspense
            fallback={(
              <AuthLayout>
                <p className="auth-placeholder-card" role="status">
                  Loading freelancer registration...
                </p>
              </AuthLayout>
            )}
          >
            <FreelancerRegister />
          </Suspense>
        )}
      />
      <Route
        path="/client/login"
        element={(
          <Suspense
            fallback={(
              <ClientPageLayout role="client-login" formTitle="Loading client login...">
                <p role="status">Please wait...</p>
              </ClientPageLayout>
            )}
          >
            <ClientLogin />
          </Suspense>
        )}
      />
      <Route
        path="/freelancer/login"
        element={(
          <Suspense
            fallback={(
              <ClientPageLayout role="freelancer-login" formTitle="Loading freelancer login...">
                <p role="status">Please wait...</p>
              </ClientPageLayout>
            )}
          >
            <FreelancerLogin />
          </Suspense>
        )}
      />
      <Route
        path="/admin/login"
        element={(
          <Suspense
            fallback={(
              <ClientPageLayout role="admin-login" formTitle="Loading administrator login...">
                <p role="status">Please wait...</p>
              </ClientPageLayout>
            )}
          >
            <AdminLogin />
          </Suspense>
        )}
      />
      <Route
        path="/admin"
        element={(
          <ProtectedAdminRoute>
            <Suspense
              fallback={(
                <ClientPageLayout role="admin-session" formTitle="Loading admin panel...">
                  <p role="status">Please wait...</p>
                </ClientPageLayout>
              )}
            >
              <AdminLayout />
            </Suspense>
          </ProtectedAdminRoute>
        )}
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<AdminDashboard />} />
        <Route path="clients" element={<AdminAccountsPage type="clients" />} />
        <Route path="freelancers" element={<AdminAccountsPage type="freelancers" />} />
        <Route path="verification" element={<AdminApprovalsPage />} />
        <Route path="client-verification" element={<AdminApprovalsPage initialType="clients" />} />
        <Route path="approvals" element={<AdminApprovalsPage pendingOnly />} />
        <Route path="complaints" element={<AdminOperationsPage module="complaints" />} />
        <Route path="feedback" element={<AdminOperationsPage module="feedback" />} />
        <Route path="analytics" element={<AdminAnalyticsPage />} />
        <Route path="notifications" element={<AdminOperationsPage module="notifications" />} />
        <Route path="settings" element={<AdminSettingsPage />} />
        <Route path="blocked-accounts" element={<AdminOperationsPage module="blocked" />} />
      </Route>
      <Route
        path="/freelancer/forgot-password"
        element={(
          <Suspense
            fallback={(
              <ClientPageLayout role="freelancer-forgot-password" formTitle="Loading recovery...">
                <p role="status">Please wait...</p>
              </ClientPageLayout>
            )}
          >
            <FreelancerForgotPassword />
          </Suspense>
        )}
      />
      <Route
        path="/freelancer/reset-password"
        element={(
          <Suspense
            fallback={(
              <ClientPageLayout role="freelancer-reset-password" formTitle="Loading password reset...">
                <p role="status">Please wait...</p>
              </ClientPageLayout>
            )}
          >
            <FreelancerResetPassword />
          </Suspense>
        )}
      />
      <Route
        path="/freelancer"
        element={(
          <ProtectedFreelancerRoute>
            <Suspense fallback={<ClientPageLayout role="freelancer-session" formTitle="Loading your workspace..."><p role="status">Please wait...</p></ClientPageLayout>}>
              <FreelancerLayout />
            </Suspense>
          </ProtectedFreelancerRoute>
        )}
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<FreelancerDashboard />} />
        <Route path="find-projects" element={<FreelancerFindProjects />} />
        <Route path="projects" element={<FreelancerProjects />} />
        <Route path="applications" element={<FreelancerApplications />} />
        <Route path="earnings" element={<FreelancerEarnings />} />
        <Route path="messages" element={<FreelancerMessages role="freelancer" />} />
        <Route path="reviews-complaints" element={<FreelancerReviewsComplaints />} />
        <Route path="profile" element={<FreelancerProfile />} />
        <Route path="portfolio" element={<FreelancerPortfolio />} />
        <Route path="payment-qr" element={<FreelancerPaymentQR />} />
        <Route path="settings" element={<FreelancerSettings />} />
        <Route path="tasks" element={<Navigate to="/freelancer/earnings?tab=tasks" replace />} />
        <Route path="notifications" element={<Navigate to="/freelancer/dashboard" replace />} />
        <Route path="complaints" element={<Navigate to="/freelancer/reviews-complaints?tab=complaints" replace />} />
      </Route>
      <Route
        path="/client/forgot-password"
        element={(
          <Suspense
            fallback={(
              <ClientPageLayout role="client-forgot-password" formTitle="Loading recovery...">
                <p role="status">Please wait...</p>
              </ClientPageLayout>
            )}
          >
            <ForgotPassword />
          </Suspense>
        )}
      />
      <Route
        path="/client/reset-password"
        element={(
          <Suspense
            fallback={(
              <ClientPageLayout role="client-reset-password" formTitle="Loading password reset...">
                <p role="status">Please wait...</p>
              </ClientPageLayout>
            )}
          >
            <ResetPassword />
          </Suspense>
        )}
      />
      <Route
        path="/reset-password"
        element={(
          <Suspense
            fallback={(
              <ClientPageLayout role="client-reset-password" formTitle="Loading password reset...">
                <p role="status">Please wait...</p>
              </ClientPageLayout>
            )}
          >
            <ResetPassword />
          </Suspense>
        )}
      />
      <Route
        path="/client"
        element={(
          <ProtectedRoute requiredRole="client">
            <Suspense fallback={<ClientPageLayout role="client-session" formTitle="Loading your workspace..."><p role="status">Please wait...</p></ClientPageLayout>}>
              <PortalLayout role="client" />
            </Suspense>
          </ProtectedRoute>
        )}
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<ClientDashboard />} />
        <Route path="profile" element={<Suspense fallback={<p role="status">Loading profile...</p>}><ClientProfilePage /></Suspense>} />
        <Route path="post-project" element={<Suspense fallback={<p role="status">Loading project form...</p>}><ClientPostProjectPage /></Suspense>} />
        <Route path="projects" element={<Suspense fallback={<p role="status">Loading projects...</p>}><ClientProjectsPage /></Suspense>} />
        <Route path="find-freelancers" element={<Suspense fallback={<p role="status">Loading freelancers...</p>}><ClientFindFreelancersPage /></Suspense>} />
        <Route path="hired-freelancers" element={<Suspense fallback={<p role="status">Loading hired freelancers...</p>}><ClientHiredFreelancersPage /></Suspense>} />
        <Route path="messages" element={<Suspense fallback={<p role="status">Loading messages...</p>}><WorkspaceModulePage role="client" section="messages" /></Suspense>} />
        <Route path="payments" element={<Suspense fallback={<p role="status">Loading payments...</p>}><ClientPaymentsPage /></Suspense>} />
        <Route path="reviews-complaints" element={<Suspense fallback={<p role="status">Loading reviews and complaints...</p>}><ClientReviewsComplaintsPage /></Suspense>} />
        <Route path="reviews" element={<Navigate to="/client/reviews-complaints?tab=reviews" replace />} />
        <Route path="complaints" element={<Navigate to="/client/reviews-complaints?tab=complaints" replace />} />
        <Route path="settings" element={<Suspense fallback={<p role="status">Loading settings...</p>}><ClientSettingsPage /></Suspense>} />
        <Route path="applications" element={<Navigate to="/client/projects?tab=applications" replace />} />
        <Route path="freelancers" element={<Navigate to="/client/find-freelancers?tab=all" replace />} />
        <Route path="tasks" element={<Navigate to="/client/payments?tab=tasks" replace />} />
        <Route path="notifications" element={<Navigate to="/client/dashboard" replace />} />
      </Route>
      <Route
        path="/contact"
        element={(
          <Suspense
            fallback={(
              <main className="placeholder-page" id="main-content">
                <p role="status">Loading contact page...</p>
              </main>
            )}
          >
            <Contact />
          </Suspense>
        )}
      />
      <Route path="/services" element={<Services />} />
      <Route path="/services/:slug" element={<ServiceDetails />} />
      <Route path="/feedback" element={<Feedback />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}

export default AppRoutes