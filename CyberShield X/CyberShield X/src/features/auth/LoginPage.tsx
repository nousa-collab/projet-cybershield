import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import {
  ArrowRight,
  Eye,
  EyeOff,
  FlaskConical,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { demoAdmin, demoAnalyst } from '../../mocks/fixtures'
import { liveAdapter } from '../../services/adapters/live'
import { contractVerified } from '../../services/api/client'
import { useSession } from '../../stores/session'
import { Badge, Button, ErrorState, Field } from '../../components/ui/Primitives'
import { Reveal } from '../../components/animations/Motion'
import { ThemeToggle } from '../../components/ui/ThemeToggle'

const schema = z.object({
  login: z.string().trim().min(1, 'Enter your platform login.'),
  password: z.string().min(1, 'Enter your password.'),
})
type LoginForm = z.infer<typeof schema>
export default function LoginPage() {
  const [tab, setTab] = useState<'demo' | 'live'>(useSession.getState().mode),
    [show, setShow] = useState(false),
    [error, setError] = useState<Error | null>(null)
  const client = useQueryClient(),
    navigate = useNavigate()
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(schema) })
  const login = async (data: LoginForm) => {
    setError(null)
    try {
      await client.cancelQueries()
      client.clear()
      useSession.getState().setMode('live')
      const result = await liveAdapter.login(data.login, data.password)
      useSession.getState().authenticate(result.user, result.token, result.expiresAt)
      navigate('/')
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Unable to authenticate.'))
    }
  }
  const enterDemo = async (admin: boolean) => {
    await client.cancelQueries()
    client.clear()
    useSession.getState().enterDemo(admin ? demoAdmin : demoAnalyst)
    navigate('/')
  }
  return (
    <div className="login-page">
      <ThemeToggle className="login-theme-toggle" />
      <section className="login-story">
        <div className="brand">
          <span className="brand-mark">
            <ShieldCheck size={27} />
          </span>
          <span className="brand-wordmark">
            CYBERSHIELD <b>X</b>
            <small>DEFENSE COMMAND CENTER</small>
          </span>
        </div>
        <div className="login-art" aria-hidden="true">
          <div className="login-orbit orbit-one" />
          <div className="login-orbit orbit-two" />
          <div className="login-orbit orbit-three" />
          <div className="login-shield">
            <ShieldCheck size={100} strokeWidth={1} />
          </div>
          <span className="orbit-node node-one">
            <UserRound size={18} />
          </span>
          <span className="orbit-node node-two">
            <KeyRound size={18} />
          </span>
          <span className="orbit-node node-three">
            <LockKeyhole size={18} />
          </span>
          <div className="art-cross cross-one">+</div>
          <div className="art-cross cross-two">+</div>
        </div>
        <div className="login-story-copy">
          <Badge tone="accent">EXPLAINABLE. OBSERVABLE. TRACEABLE.</Badge>
          <h1>
            Clarity at the center
            <br />
            of every response<span>.</span>
          </h1>
          <p>
            A unified command center for security simulation, investigation and coordinated incident
            response.
          </p>
          <div className="login-protocols">
            <span>REST</span>
            <i />
            <span>gRPC</span>
            <i />
            <span>SOAP</span>
            <i />
            <span>WEBSOCKET</span>
          </div>
        </div>
        <p className="login-story-footer">
          ACADEMIC SOA PLATFORM <span>CYBERSHIELD X / 2026</span>
        </p>
      </section>
      <section className="login-form-section">
        <Reveal>
          <div className="login-form-container">
            <span className="login-lock">
              <LockKeyhole size={22} />
            </span>
            <h2>Welcome to command.</h2>
            <p className="muted">Choose your environment to get started.</p>
            <div
              className="segmented-control"
              role="tablist"
              aria-label="Authentication environment"
            >
              <button role="tab" aria-selected={tab === 'demo'} onClick={() => setTab('demo')}>
                <FlaskConical size={15} />
                Demo workspace
              </button>
              <button role="tab" aria-selected={tab === 'live'} onClick={() => setTab('live')}>
                <LockKeyhole size={15} />
                Live sign in
              </button>
            </div>
            {tab === 'demo' ? (
              <div className="demo-login">
                <Badge tone="amber" dot>
                  DEMO MODE · FICTIONAL DATA
                </Badge>
                <p>
                  Explore the complete workflow without a backend. These roles apply only to the
                  local demo.
                </p>
                <button className="demo-role-card" onClick={() => void enterDemo(false)}>
                  <span className="demo-role-icon">
                    <ShieldCheck size={23} />
                  </span>
                  <span>
                    <strong>Security analyst</strong>
                    <small>Investigate incidents and coordinate responses</small>
                  </span>
                  <ArrowRight size={17} />
                </button>
                <button className="demo-role-card" onClick={() => void enterDemo(true)}>
                  <span className="demo-role-icon purple">
                    <KeyRound size={23} />
                  </span>
                  <span>
                    <strong>Administrator</strong>
                    <small>Analyst tools plus versioned rule management</small>
                  </span>
                  <ArrowRight size={17} />
                </button>
                <p className="fine-print">
                  Demo data stays in browser memory and resets on a full reload. No production
                  credentials are provided.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit(login)} className="login-form">
                {!contractVerified && (
                  <div className="notice">
                    Live payloads are awaiting OpenAPI verification. See the backend integration
                    guide. Demo mode is ready to explore.
                  </div>
                )}
                <Field label="Platform login" error={errors.login?.message}>
                  <input
                    autoComplete="username"
                    placeholder="Your platform account"
                    {...register('login')}
                  />
                </Field>
                <Field label="Password" error={errors.password?.message}>
                  <span className="password-input">
                    <input
                      type={show ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      {...register('password')}
                    />
                    <button
                      type="button"
                      onClick={() => setShow(!show)}
                      aria-label={show ? 'Hide password' : 'Show password'}
                    >
                      {show ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </span>
                </Field>
                {error && <ErrorState error={error} />}
                <Button
                  variant="primary"
                  type="submit"
                  disabled={isSubmitting || !contractVerified}
                >
                  {isSubmitting ? 'Authenticating…' : 'Enter command center'}
                  <ArrowRight size={16} />
                </Button>
                <p className="fine-print">
                  <LockKeyhole size={12} />
                  Platform users are separate from fictional monitored accounts.
                </p>
              </form>
            )}
            <div className="login-bottom">
              <ShieldCheck size={14} />
              Analyst-approved actions. Accountable by design.
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  )
}
