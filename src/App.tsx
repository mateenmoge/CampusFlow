import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import AppLayout from './components/AppLayout'
import ProtectedRoute from './components/ProtectedRoute'
import ErrorBoundary from './components/ErrorBoundary'
import { ToastProvider } from './components/Toast'
import NotFound from './pages/NotFound'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import Security from './pages/Security'
import MfaVerify from './pages/MfaVerify'
import Landing from './pages/Landing'
import { Login, Register } from './pages/Auth'
import Explore from './pages/Explore'
import EventDetail from './pages/EventDetail'

// Heavy role pages (organizer scanner, admin tools) are split into separate chunks.
function lazyNamed<T extends Record<string, unknown>>(loader: () => Promise<T>, name: keyof T) {
  return lazy(async () => ({ default: (await loader())[name] as unknown as React.ComponentType }))
}

const Dashboard = lazyNamed(() => import('./pages/StudentPages'), 'Dashboard')
const MyRegistrations = lazyNamed(() => import('./pages/StudentPages'), 'MyRegistrations')
const MyTickets = lazyNamed(() => import('./pages/StudentPages'), 'MyTickets')
const NotificationsPage = lazyNamed(() => import('./pages/StudentPages'), 'NotificationsPage')
const ProfilePage = lazyNamed(() => import('./pages/StudentPages'), 'ProfilePage')
const OrganizerDashboard = lazyNamed(() => import('./pages/OrganizerPages'), 'OrganizerDashboard')
const CreateEvent = lazyNamed(() => import('./pages/OrganizerPages'), 'CreateEvent')
const ManageEvents = lazyNamed(() => import('./pages/OrganizerPages'), 'ManageEvents')
const EditEvent = lazyNamed(() => import('./pages/OrganizerPages'), 'EditEvent')
const Participants = lazyNamed(() => import('./pages/OrganizerPages'), 'Participants')
const Scanner = lazyNamed(() => import('./pages/OrganizerPages'), 'Scanner')
const Announcements = lazyNamed(() => import('./pages/OrganizerPages'), 'Announcements')
const AdminOverview = lazyNamed(() => import('./pages/AdminPages'), 'AdminOverview')
const UserManagement = lazyNamed(() => import('./pages/AdminPages'), 'UserManagement')
const Organizers = lazyNamed(() => import('./pages/AdminPages'), 'Organizers')
const EventManagement = lazyNamed(() => import('./pages/AdminPages'), 'EventManagement')
const AuditLogs = lazyNamed(() => import('./pages/AdminPages'), 'AuditLogs')

function Fallback() {
  return (
    <div className="space-y-4" role="status" aria-live="polite">
      <span className="sr-only">Loading page…</span>
      <div className="skeleton h-8 w-56" />
      <div className="skeleton h-4 w-80" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => <div key={i} className="skeleton h-40" />)}
      </div>
    </div>
  )
}

function Lazy({ children }: { children: ReactNode }) {
  // Each route gets its own boundary: a crash in one page keeps the nav usable.
  return (
    <ErrorBoundary>
      <Suspense fallback={<Fallback />}>{children}</Suspense>
    </ErrorBoundary>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/explore" element={<Explore />} />
            <Route path="/events/:id" element={<EventDetail />} />
            <Route path="/dashboard" element={<ProtectedRoute><Lazy><Dashboard /></Lazy></ProtectedRoute>} />
            <Route path="/my-registrations" element={<ProtectedRoute><Lazy><MyRegistrations /></Lazy></ProtectedRoute>} />
            <Route path="/my-tickets" element={<ProtectedRoute><Lazy><MyTickets /></Lazy></ProtectedRoute>} />
            <Route path="/notifications" element={<ProtectedRoute><Lazy><NotificationsPage /></Lazy></ProtectedRoute>} />
            <Route path="/profile" element={<ProtectedRoute><Lazy><ProfilePage /></Lazy></ProtectedRoute>} />
            <Route path="/security" element={<ProtectedRoute><Lazy><Security /></Lazy></ProtectedRoute>} />
            <Route path="/mfa" element={<MfaVerify />} />
            <Route path="/organizer" element={<ProtectedRoute roles={['organizer', 'admin']}><Lazy><OrganizerDashboard /></Lazy></ProtectedRoute>} />
            <Route path="/organizer/create" element={<ProtectedRoute roles={['organizer', 'admin']}><Lazy><CreateEvent /></Lazy></ProtectedRoute>} />
            <Route path="/organizer/events" element={<ProtectedRoute roles={['organizer', 'admin']}><Lazy><ManageEvents /></Lazy></ProtectedRoute>} />
            <Route path="/organizer/events/:id/edit" element={<ProtectedRoute roles={['organizer', 'admin']}><Lazy><EditEvent /></Lazy></ProtectedRoute>} />
            <Route path="/organizer/events/:id/participants" element={<ProtectedRoute roles={['organizer', 'admin']}><Lazy><Participants /></Lazy></ProtectedRoute>} />
            <Route path="/organizer/announcements" element={<ProtectedRoute roles={['organizer', 'admin']}><Lazy><Announcements /></Lazy></ProtectedRoute>} />
            <Route path="/organizer/scanner" element={<ProtectedRoute roles={['organizer', 'admin']}><Lazy><Scanner /></Lazy></ProtectedRoute>} />
            <Route path="/admin" element={<ProtectedRoute roles={['admin']}><Lazy><AdminOverview /></Lazy></ProtectedRoute>} />
            <Route path="/admin/users" element={<ProtectedRoute roles={['admin']}><Lazy><UserManagement /></Lazy></ProtectedRoute>} />
            <Route path="/admin/organizers" element={<ProtectedRoute roles={['admin']}><Lazy><Organizers /></Lazy></ProtectedRoute>} />
            <Route path="/admin/events" element={<ProtectedRoute roles={['admin']}><Lazy><EventManagement /></Lazy></ProtectedRoute>} />
            <Route path="/admin/audit" element={<ProtectedRoute roles={['admin']}><Lazy><AuditLogs /></Lazy></ProtectedRoute>} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  )
}
