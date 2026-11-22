import { Component, lazy, Suspense, type ErrorInfo, type ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { useSession } from '../stores/session'
import { Layout } from './Layout'
import { CyberSkeleton } from '../components/animations/Motion'
import { Button, EmptyState } from '../components/ui/Primitives'

const Dashboard = lazy(() => import('../features/dashboard/DashboardPage'))
const Login = lazy(() => import('../features/auth/LoginPage'))
const Simulations = lazy(() => import('../features/simulations/SimulationsPage'))
const Events = lazy(() => import('../features/events/EventsPage'))
const Incidents = lazy(() => import('../features/incidents/IncidentsPage'))
const IncidentDetail = lazy(() => import('../features/incidents/IncidentDetailPage'))
const Responses = lazy(() => import('../features/responses/ResponsesPage'))
const Resources = lazy(() => import('../features/resources/ResourcesPage'))
const Rules = lazy(() => import('../features/rules/RulesPage'))
const Audit = lazy(() => import('../features/audit/AuditPage'))
const Health = lazy(() => import('../features/system-health/HealthPage'))
const ThreatMap = lazy(() => import('../features/threat-map/ThreatMapPage'))
const NetworkMonitor = lazy(() => import('../features/network/NetworkMonitorPage'))
const Settings = lazy(() => import('../features/settings/SettingsPage'))
function ProtectedLayout() {
  const user = useSession((s) => s.user)
  return user ? <Layout /> : <Navigate to="/login" replace />
}
export class AppErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application render error', error.message, info.componentStack)
  }
  render() {
    return this.state.failed ? (
      <div className="fatal-error">
        <EmptyState
          title="The workspace needs a reload"
          description="An unexpected interface error occurred. Reload to restore the application."
          action={<Button onClick={() => window.location.reload()}>Reload workspace</Button>}
        />
      </div>
    ) : (
      this.props.children
    )
  }
}
export default function App() {
  return (
    <Suspense
      fallback={
        <div className="route-loading">
          <CyberSkeleton rows={8} />
        </div>
      }
    >
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<ProtectedLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="simulations" element={<Simulations />} />
          <Route path="events" element={<Events />} />
          <Route path="incidents" element={<Incidents />} />
          <Route path="incidents/:id" element={<IncidentDetail />} />
          <Route path="responses" element={<Responses />} />
          <Route path="resources" element={<Resources />} />
          <Route path="rules" element={<Rules />} />
          <Route path="audit" element={<Audit />} />
          <Route path="health" element={<Health />} />
          <Route path="threat-map" element={<ThreatMap />} />
          <Route path="network" element={<NetworkMonitor />} />
          <Route path="settings" element={<Settings />} />
          <Route
            path="*"
            element={
              <EmptyState
                title="This route is outside the workspace"
                description="Use the sidebar to return to a CyberShield X module."
                action={
                  <a href="/" className="button button-primary">
                    Back to overview
                  </a>
                }
              />
            }
          />
        </Route>
      </Routes>
    </Suspense>
  )
}
