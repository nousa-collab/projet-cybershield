import { Bell, Clock3, Gauge, RotateCcw, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { usePreferences, type Preferences } from '../../stores/preferences'
import { useSession } from '../../stores/session'
import { useUI } from '../../stores/ui'
import { Badge, Button, Modal, PageHeader, Panel, Select } from '../../components/ui/Primitives'
import { useTheme, type ThemePreference } from '../../stores/theme'
import { useResolvedTheme } from '../../hooks/useTheme'
import { useMotionPreference } from '../../hooks/useMotionPreference'

const options: { key: keyof Preferences; title: string; description: string }[] = [
  {
    key: 'reducedMotion',
    title: 'Reduce interface motion',
    description:
      'Disable entrances, animated counters and decorative effects. System accessibility preferences always take priority.',
  },
  {
    key: 'networkAnimation',
    title: 'Animate topology connections',
    description: 'Show travelling light tracers and threat pulses while the tab is visible.',
  },
  {
    key: 'compactDensity',
    title: 'Compact table density',
    description: 'Reduce table row spacing across events, incidents, resources and audit records.',
  },
  {
    key: 'incidentToasts',
    title: 'Incident alert toasts',
    description:
      'Show an alert when a new demo incident is detected. All detected incidents still appear in the notification center.',
  },
  {
    key: 'showUtcClock',
    title: 'Display UTC clock',
    description:
      'Show the current wall clock in the top bar. Evidence retains its recorded scenario timestamps.',
  },
]
export default function SettingsPage() {
  const preference = useTheme((s) => s.preference),
    setPreference = useTheme((s) => s.setPreference),
    theme = useResolvedTheme()
  const preferences = usePreferences(),
    session = useSession(),
    reduced = useMotionPreference(),
    [resetOpen, setResetOpen] = useState(false)
  return (
    <div>
      <PageHeader
        title="Workspace settings"
        description="Tune your command center for focus, accessibility and presentation."
        actions={<Badge tone="accent">BROWSER PREFERENCES</Badge>}
      />
      <div className="settings-grid">
        <Panel
          title={
            <>
              <Sparkles size={16} />
              Interface & motion
            </>
          }
          subtitle="Changes apply immediately and persist on this browser."
        >
          <div className="settings-options">
            <div className="settings-option">
              <span>
                <strong>Workspace theme</strong>
                <small>
                  Follow your system or choose a theme. Your choice is remembered on this browser.
                  Currently {theme}.
                </small>
              </span>
              <Select
                label="Workspace theme"
                value={preference}
                onChange={(value) => setPreference(value as ThemePreference)}
                options={[
                  { value: 'system', label: 'System preference' },
                  { value: 'dark', label: 'Dark · Purple Cyber' },
                  { value: 'light', label: 'Light · Premium Cyber' },
                ]}
              />
            </div>
            {options.map((option) => (
              <label className="settings-option" key={option.key}>
                <span>
                  <strong>{option.title}</strong>
                  <small>{option.description}</small>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  checked={preferences[option.key]}
                  onChange={(e) => preferences.update(option.key, e.target.checked)}
                  aria-label={option.title}
                />
              </label>
            ))}
          </div>
          <div className="panel-table-footer">
            <span>
              <Gauge size={14} />
              {reduced ? 'Reduced motion is active' : 'Standard motion is active'}
            </span>
            <Button variant="ghost" onClick={() => setResetOpen(true)}>
              <RotateCcw size={14} />
              Restore display defaults
            </Button>
          </div>
        </Panel>
        <div className="settings-aside">
          <Panel title="Workspace identity">
            <div className="panel-body">
              <Badge tone={session.mode === 'demo' ? 'amber' : 'accent'}>
                {session.mode.toUpperCase()} MODE
              </Badge>
              <h3>{session.user?.login}</h3>
              <p className="muted">Role: {session.user?.role}</p>
              <p className="fine-print">
                Display settings grant no additional permissions. Backend authentication and
                business rules remain authoritative.
              </p>
              <Link className="text-link" to="/health">
                Inspect service connections
              </Link>
            </div>
          </Panel>
          <Panel
            title={
              <>
                <Bell size={16} />
                Notification center
              </>
            }
          >
            <div className="panel-body">
              <p>
                New incident alerts remain inspectable from the bell in the top bar, even when
                toasts are disabled.
              </p>
              <p className="fine-print">
                <Clock3 size={13} />
                All evidence timestamps are UTC. Demo playback runs on its own deterministic clock.
              </p>
            </div>
          </Panel>
        </div>
      </div>
      <Modal open={resetOpen} onClose={() => setResetOpen(false)} title="Restore display defaults">
        <div className="dialog-body">
          <p>
            Restore the system theme, motion, topology animation, density, incident toasts and the
            UTC clock to their defaults?
          </p>
          <div className="dialog-actions">
            <Button onClick={() => setResetOpen(false)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                preferences.reset()
                setPreference('system')
                setResetOpen(false)
                useUI.getState().toast('Display preferences restored.', 'success')
              }}
            >
              Restore preferences
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
