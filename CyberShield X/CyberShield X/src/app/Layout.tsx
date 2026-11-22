import { Suspense, useEffect, useState } from 'react'
import { NavLink, Outlet, Link, useLocation, useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeftRight,
  ArrowUpRight,
  Bell,
  ChevronRight,
  ChevronsLeft,
  CircleHelp,
  Command,
  FlaskConical,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  Clock3,
  Settings,
} from 'lucide-react'
import { navigation } from './navigation'
import { useSession } from '../stores/session'
import { useUI } from '../stores/ui'
import {
  Badge,
  Button,
  EmptyState,
  IconButton,
  Modal,
  SearchInput,
} from '../components/ui/Primitives'
import { formatTime } from '../utils/format'
import { ConnectionStatus, CyberSkeleton, Intro } from '../components/animations/Motion'
import { RouteTransition } from '../components/animations/RouteTransition'
import { useIncidents } from '../hooks/useData'
import { isActive } from '../features/incidents/business'
import { demoEngine } from '../mocks/engine'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { usePreferences } from '../stores/preferences'
import { ThemeToggle } from '../components/ui/ThemeToggle'

function UtcClock() {
  const [time, setTime] = useState(() => new Date())
  useEffect(() => {
    const tick = () => {
      if (!document.hidden) setTime(new Date())
    }
    const timer = setInterval(tick, 1000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])
  return (
    <time className="utc-clock" dateTime={time.toISOString()} aria-label="Current UTC clock">
      <Clock3 size={13} />
      {time.toISOString().slice(11, 19)}
      <span>UTC</span>
    </time>
  )
}

function CommandSearch() {
  const open = useUI((s) => s.commandOpen),
    setOpen = useUI((s) => s.setCommand),
    [search, setSearch] = useState(''),
    navigate = useNavigate()
  const incidents = useIncidents({ search, pageSize: 5 })
  const links = navigation
    .flatMap((g) => g.items)
    .filter((i) => `${i.label} ${i.hint}`.toLowerCase().includes(search.toLowerCase()))
  return (
    <Modal open={open} onClose={() => setOpen(false)} title="Command center">
      <div className="dialog-body">
        <SearchInput
          label="Command search"
          initialFocus
          placeholder="Find a page, rule or incident…"
          value={search}
          onChange={setSearch}
        />
        <div className="command-results">
          {links.map((item) => (
            <button
              key={item.path}
              onClick={() => {
                navigate(item.path)
                setOpen(false)
              }}
            >
              <item.icon size={18} />
              <span>
                {item.label}
                <small>{item.hint}</small>
              </span>
              <ChevronRight size={15} />
            </button>
          ))}
          {search &&
            incidents.data?.items.map((i) => (
              <button
                key={i.id}
                onClick={() => {
                  navigate(`/incidents/${i.id}`)
                  setOpen(false)
                }}
              >
                <ShieldCheck size={18} />
                <span>
                  {i.ruleId} · score {i.score}
                  <small>
                    {i.severity} · {i.status}
                  </small>
                </span>
                <ChevronRight size={15} />
              </button>
            ))}
        </div>
        <p className="fine-print">Navigate with Tab and Enter. Press Escape to close.</p>
      </div>
    </Modal>
  )
}
export function Layout() {
  const mobile = useMediaQuery('(max-width: 760px)')
  const { pathname } = useLocation(),
    navigate = useNavigate(),
    client = useQueryClient()
  const mode = useSession((s) => s.mode),
    user = useSession((s) => s.user)
  const ui = useUI(),
    [notificationOpen, setNotificationOpen] = useState(false),
    [modeOpen, setModeOpen] = useState(false),
    [helpOpen, setHelpOpen] = useState(false)
  const [userOpen, setUserOpen] = useState(false)
  const showClock = usePreferences((s) => s.showUtcClock)
  const incidents = useIncidents({ pageSize: 1000 })
  const count = incidents.data?.items.filter(isActive).length ?? 0
  const current =
    navigation.flatMap((g) => g.items).find((i) => i.path === pathname)?.label ??
    (pathname.startsWith('/incidents/') ? 'Investigation' : 'Command center')
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        useUI.getState().setCommand(!useUI.getState().commandOpen)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])
  useEffect(() => {
    useUI.getState().setMobileNav(false)
    document.title = `${current} · CyberShield X`
  }, [pathname, current])
  const switchMode = async () => {
    await client.cancelQueries()
    client.clear()
    if (mode === 'demo') {
      const active = demoEngine.state.simulations.find((s) =>
        ['RUNNING', 'PREPARING'].includes(s.status),
      )
      if (active) demoEngine.stop(active.id, user ?? undefined)
    }
    useSession.getState().setMode(mode === 'demo' ? 'live' : 'demo')
    setModeOpen(false)
    navigate(mode === 'demo' ? '/login' : '/')
  }
  return (
    <div
      className={`app-shell ${ui.collapsed ? 'sidebar-collapsed' : ''} ${ui.mobileNav ? 'mobile-nav-open' : ''}`}
    >
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      {ui.mobileNav && (
        <button
          className="sidebar-scrim"
          aria-label="Close navigation"
          onClick={() => ui.setMobileNav(false)}
        />
      )}
      <aside
        className="sidebar"
        inert={mobile && !ui.mobileNav}
        aria-hidden={mobile && !ui.mobileNav ? true : undefined}
      >
        <Link className="brand" to="/" aria-label="CyberShield X overview">
          <span className="brand-mark">
            <ShieldCheck size={26} />
          </span>
          <span className="brand-wordmark">
            CYBERSHIELD <b>X</b>
            <small>SECURITY OPERATIONS</small>
          </span>
        </Link>
        <div className="workspace-label">
          <span className="workspace-avatar">CX</span>
          <span>
            Security workspace<small>Academic SOA platform</small>
          </span>
          <ChevronRight size={14} />
        </div>
        <nav aria-label="Main navigation">
          {navigation.map((group) => (
            <div className="nav-group" key={group.section}>
              <span className="nav-section">{group.section}</span>
              {group.items.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === '/'}
                  title={ui.collapsed ? item.label : undefined}
                  className={({ isActive: active }) => `nav-item ${active ? 'active' : ''}`}
                >
                  <item.icon size={18} />
                  <span>{item.label}</span>
                  {item.path === '/incidents' && count > 0 && <b className="nav-count">{count}</b>}
                  {item.path === '/simulations' && <span className="nav-new">LAB</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-analyst">
            <span className="user-avatar">{user?.login.slice(0, 2).toUpperCase()}</span>
            <div>
              <strong>{user?.login}</strong>
              <small>{user?.role === 'ADMIN' ? 'Administrator' : 'SOC analyst'}</small>
            </div>
            <ConnectionStatus />
          </div>
          <div className="environment-card">
            <FlaskConical size={19} />
            <div>
              <strong>
                {mode === 'demo' ? 'A safe space to simulate.' : 'Live backend environment'}
              </strong>
              <p>
                {mode === 'demo'
                  ? 'Fictional data. Real workflows.'
                  : 'Authoritative API data only.'}
              </p>
              <button onClick={() => setModeOpen(true)}>
                Switch to {mode === 'demo' ? 'live' : 'demo'} mode <ArrowUpRight size={12} />
              </button>
            </div>
          </div>
          <button className="sidebar-help" onClick={() => setHelpOpen(true)}>
            <CircleHelp size={17} />
            <span>Platform guide</span>
            <ArrowUpRight size={14} />
          </button>
          <button
            className="sidebar-help mobile-signout"
            onClick={() => {
              useSession.getState().logout()
              client.clear()
              navigate('/login')
            }}
          >
            <LogOut size={17} />
            <span>Sign out</span>
          </button>
          <button
            className="collapse-button"
            onClick={ui.toggleSidebar}
            aria-label={ui.collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <ChevronsLeft size={17} />
            <span>Collapse sidebar</span>
          </button>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumbs">
            <IconButton
              label="Open navigation"
              className="mobile-menu"
              onClick={() => ui.setMobileNav(true)}
            >
              <Menu size={20} />
            </IconButton>
            <ShieldCheck size={15} />
            <span>Workspace</span>
            <ChevronRight size={13} />
            <strong>{current}</strong>
          </div>
          <div className="topbar-right">
            <button className="command-trigger" onClick={() => ui.setCommand(true)}>
              <Search size={15} />
              <span>Search command center</span>
              <kbd>
                <Command size={10} /> K
              </kbd>
            </button>
            <button className="mode-badge-button" onClick={() => setModeOpen(true)}>
              <Badge tone={mode === 'demo' ? 'amber' : 'accent'} dot>
                {mode.toUpperCase()} MODE
              </Badge>
            </button>
            <span className="topbar-divider" />
            <ThemeToggle />
            {showClock && <UtcClock />}
            <span className="topbar-connection">
              <ConnectionStatus />
            </span>
            <IconButton
              label={`Notifications (${ui.notifications.length} unread)`}
              onClick={() => setNotificationOpen(true)}
            >
              <Bell size={18} />
              {ui.notifications.length > 0 && <span className="notification-indicator" />}
            </IconButton>
            <button
              className="user-profile user-menu-trigger"
              aria-label="Open user menu"
              onClick={() => setUserOpen(true)}
            >
              <span className="user-avatar">
                {user?.login
                  .split(' ')
                  .map((s) => s[0])
                  .join('')
                  .slice(0, 2)}
              </span>
              <span>
                {user?.login}
                <small>{user?.role === 'ADMIN' ? 'Administrator' : 'Security analyst'}</small>
              </span>
            </button>
            <IconButton
              label="Sign out"
              onClick={() => {
                useSession.getState().logout()
                client.clear()
                navigate('/login')
              }}
            >
              <LogOut size={16} />
            </IconButton>
          </div>
        </header>
        <main id="main-content" className="main-content">
          <RouteTransition>
            <Suspense fallback={<CyberSkeleton rows={8} />}>
              <Outlet />
            </Suspense>
          </RouteTransition>
        </main>
        <footer className="app-footer">
          <span>
            <ShieldCheck size={12} />
            CYBERSHIELD X <span className="muted">/ v1.0</span>
          </span>
          <span className="footer-center">
            {mode === 'demo'
              ? 'Fictional environment · No real infrastructure affected'
              : 'REST + WebSocket · Backend-authoritative state'}
          </span>
          <ConnectionStatus />
        </footer>
      </div>
      <CommandSearch />
      <Modal open={userOpen} onClose={() => setUserOpen(false)} title="Analyst workspace">
        <div className="dialog-body">
          <Badge tone="accent">{user?.role}</Badge>
          <h3>{user?.login}</h3>
          <p className="muted">
            {mode === 'demo'
              ? 'Fictional demo identity. Permissions are enforced by the demo adapter.'
              : 'Authenticated backend session.'}
          </p>
          <Link to="/settings" className="button" onClick={() => setUserOpen(false)}>
            <Settings size={15} />
            Workspace settings
          </Link>
          <Button
            onClick={() => {
              useSession.getState().logout()
              client.clear()
              setUserOpen(false)
              navigate('/login')
            }}
          >
            <LogOut size={15} />
            End session
          </Button>
        </div>
      </Modal>
      <Modal
        open={notificationOpen}
        onClose={() => setNotificationOpen(false)}
        title="Notification center"
      >
        <div className="dialog-body">
          {ui.notifications.length ? (
            <>
              <div className="notification-list">
                {ui.notifications.map((n) => (
                  <Link
                    key={n.id}
                    to={`/incidents/${n.incidentId}`}
                    onClick={() => setNotificationOpen(false)}
                  >
                    <ShieldCheck size={19} />
                    <span>
                      {n.title}
                      <small>{formatTime(n.timestamp)} UTC</small>
                    </span>
                    <ChevronRight size={15} />
                  </Link>
                ))}
              </div>
              <Button variant="ghost" onClick={ui.clearNotifications}>
                Clear notifications
              </Button>
            </>
          ) : (
            <EmptyState
              title="You’re all caught up"
              description="New incident notifications will appear here. View the incident workspace for existing records."
            />
          )}
        </div>
      </Modal>
      <Modal
        open={modeOpen}
        onClose={() => setModeOpen(false)}
        title={`Switch to ${mode === 'demo' ? 'live' : 'demo'} mode`}
      >
        <div className="dialog-body">
          <div className="mode-dialog-icon">
            <ArrowLeftRight size={28} />
          </div>
          <p>
            {mode === 'demo'
              ? 'Live mode requires your backend and verified API contracts. You will be asked to authenticate. Any active demo simulation will stop.'
              : 'Demo mode uses deterministic fictional data stored in browser memory. Select a demo role on the sign-in screen to explore permissions.'}
          </p>
          <p className="fine-print">
            Switching clears the server cache and authentication state. Demo and live records stay
            separate.
          </p>
          <div className="dialog-actions">
            <Button onClick={() => setModeOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => void switchMode()}>
              Switch environment <ArrowUpRight size={15} />
            </Button>
          </div>
        </div>
      </Modal>
      <Modal open={helpOpen} onClose={() => setHelpOpen(false)} title="Platform guide">
        <div className="dialog-body guide">
          <Badge tone="accent">DEMONSTRATION JOURNEY</Badge>
          <ol>
            <li>Launch baseline traffic in Simulations.</li>
            <li>Run R1, R2 or R3 with a fixed seed.</li>
            <li>Inspect the rule, evidence and risk breakdown.</li>
            <li>Assign the incident and start analysis.</li>
            <li>Propose a response and confirm its exact target.</li>
            <li>Wait for a confirmed result, then reverse the action.</li>
            <li>Use the controlled failure options to demonstrate recovery.</li>
            <li>Close the incident with a comment and export a report.</li>
          </ol>
          <p>
            Demo role selection is on the sign-in screen. Analysts can read rules; administrators
            can update them for new simulations.
          </p>
          <p className="fine-print">
            All displayed timestamps use UTC. Scores prioritize review and do not measure attack
            probability.
          </p>
        </div>
      </Modal>
      <Intro />
    </div>
  )
}
