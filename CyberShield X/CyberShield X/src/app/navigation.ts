import {
  Activity,
  Boxes,
  FileClock,
  FlaskConical,
  LayoutDashboard,
  ListFilter,
  Radar,
  ServerCog,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Settings,
  Network,
  Globe2,
} from 'lucide-react'
export const navigation = [
  {
    section: 'OPERATIONS',
    items: [
      { path: '/', label: 'SOC Dashboard', icon: LayoutDashboard, hint: 'Security dashboard' },
      {
        path: '/threat-map',
        label: 'Threat Map',
        icon: Globe2,
        hint: 'Explore recorded threat relationships',
      },
      {
        path: '/simulations',
        label: 'Simulations',
        icon: FlaskConical,
        hint: 'Launch deterministic scenarios',
      },
      {
        path: '/events',
        label: 'Security Events',
        icon: ListFilter,
        hint: 'Inspect security evidence',
      },
      { path: '/incidents', label: 'Incidents', icon: ShieldAlert, hint: 'Investigate and triage' },
      {
        path: '/network',
        label: 'Network Monitor',
        icon: Network,
        hint: 'Inspect application event sources',
      },
      {
        path: '/responses',
        label: 'Response Center',
        icon: ShieldCheck,
        hint: 'Approve and reverse actions',
      },
    ],
  },
  {
    section: 'MANAGEMENT',
    items: [
      {
        path: '/resources',
        label: 'Security Resources',
        icon: Boxes,
        hint: 'Fictional accounts and assets',
      },
      {
        path: '/rules',
        label: 'Detection Rules',
        icon: SlidersHorizontal,
        hint: 'Explainable detection parameters',
      },
    ],
  },
  {
    section: 'SYSTEM',
    items: [
      {
        path: '/audit',
        label: 'Audit & Reports',
        icon: FileClock,
        hint: 'Trace actions and export incidents',
      },
      {
        path: '/health',
        label: 'System Health',
        icon: ServerCog,
        hint: 'Service availability and recovery',
      },
      {
        path: '/settings',
        label: 'Settings',
        icon: Settings,
        hint: 'Personalize motion, density and notifications',
      },
    ],
  },
]
export const routeIcon = Radar
export const activityIcon = Activity
