import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import { ApiError } from '../../services/api/client'
import type { Severity } from '../../types/domain'

export function Button({
  children,
  variant = 'default',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'default' | 'primary' | 'danger' | 'ghost'
}) {
  return (
    <button className={`button button-${variant} ${className}`} {...props}>
      {children}
    </button>
  )
}
export function IconButton({
  label,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button className="icon-button" aria-label={label} title={label} {...props}>
      {children}
    </button>
  )
}
export function Panel({
  title,
  subtitle,
  action,
  children,
  className = '',
  id,
}: {
  title?: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
  id?: string
}) {
  return (
    <section className={`panel ${className}`} id={id}>
      {title && (
        <div className="panel-heading">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}
export function PageHeader({
  eyebrow = 'CYBER DEFENSE COMMAND CENTER',
  title,
  description,
  actions,
}: {
  eyebrow?: string
  title: string
  description: string
  actions?: ReactNode
}) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>
          {title}
          <span className="heading-dot">.</span>
        </h1>
        <p>{description}</p>
      </div>
      <div className="page-actions">{actions}</div>
    </div>
  )
}
export function Badge({
  children,
  tone = 'muted',
  dot = false,
}: {
  children: ReactNode
  tone?: string
  dot?: boolean
}) {
  return (
    <span className={`badge badge-${tone}`}>
      {dot && <span className="status-dot" />}
      {children}
    </span>
  )
}
export function SeverityBadge({ severity }: { severity: Severity }) {
  return (
    <Badge tone={severity.toLowerCase()} dot>
      {severity}
    </Badge>
  )
}
const statusNames: Record<string, string> = {
  NOUVEAU: 'New',
  EN_ANALYSE: 'In analysis',
  RESOLU: 'Resolved',
  FAUX_POSITIF: 'False positive',
  PROPOSEE: 'Proposed',
  VALIDEE: 'Approved',
  EN_COURS: 'Executing',
  REUSSIE: 'Confirmed success',
  ECHEC: 'Failed',
  A_VERIFIER: 'A_VERIFIER',
  ANNULEE: 'Reverted',
}
export function StatusBadge({ status }: { status: string }) {
  const tone = ['REUSSIE', 'RESOLU', 'COMPLETED', 'ANNULEE'].includes(status)
    ? 'green'
    : ['ECHEC', 'FAILED'].includes(status)
      ? 'critical'
      : ['A_VERIFIER', 'PREPARING'].includes(status)
        ? 'high'
        : ['EN_COURS', 'RUNNING', 'EN_ANALYSE'].includes(status)
          ? 'accent'
          : 'muted'
  return (
    <Badge tone={tone} dot>
      {statusNames[status] ?? status}
    </Badge>
  )
}
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <Search size={25} />
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  )
}
export function ErrorState({ error, retry }: { error: Error | null; retry?: () => void }) {
  return (
    <div className="error-state" role="alert">
      <AlertTriangle size={21} />
      <div>
        <h3>
          {error instanceof ApiError && error.code === 'CONTRACT_UNVERIFIED'
            ? 'Backend contract required'
            : 'Unable to load this data'}
        </h3>
        <p>{error?.message ?? 'An unexpected error occurred.'}</p>
        {error instanceof ApiError && error.correlationId && (
          <code>Correlation: {error.correlationId}</code>
        )}
      </div>
      {retry && (
        <Button onClick={retry}>
          <RefreshCw size={14} />
          Retry
        </Button>
      )}
    </div>
  )
}
export function SearchInput({
  value,
  onChange,
  placeholder = 'Search…',
  label = 'Search',
  initialFocus = false,
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  label?: string
  initialFocus?: boolean
}) {
  return (
    <label className="search-field">
      <Search size={16} />
      <input
        data-initial-focus={initialFocus ? true : undefined}
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button type="button" aria-label={`Clear ${label}`} onClick={() => onChange('')}>
          <X size={14} />
        </button>
      )}
    </label>
  )
}
export function Select({
  label,
  value,
  onChange,
  options,
  disabled = false,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
  disabled?: boolean
}) {
  return (
    <label className="select-field">
      <span className="sr-only">{label}</span>
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown size={14} />
    </label>
  )
}
export function Pagination({
  page,
  pageSize,
  total,
  setPage,
}: {
  page: number
  pageSize: number
  total: number
  setPage: (page: number) => void
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  return (
    <div className="pagination">
      <span>
        Showing{' '}
        <strong>
          {total ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, total)}
        </strong>{' '}
        of {total} records
      </span>
      <div>
        <IconButton label="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)}>
          <ArrowLeft size={16} />
        </IconButton>
        <span className="mono">
          {page} / {pages}
        </span>
        <IconButton label="Next page" disabled={page >= pages} onClick={() => setPage(page + 1)}>
          <ArrowRight size={16} />
        </IconButton>
      </div>
    </div>
  )
}
export function Modal({
  open,
  onClose,
  title,
  children,
  wide = false,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  wide?: boolean
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current
    if (!el) return
    if (open && !el.open) {
      el.showModal()
      el.querySelector<HTMLInputElement>('[data-initial-focus]')?.focus()
    }
    if (!open && el.open) el.close()
    return () => {
      if (el.open) el.close()
    }
  }, [open])
  return (
    <dialog
      ref={dialog}
      className={`dialog ${wide ? 'dialog-wide' : ''}`}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          const r = event.currentTarget.getBoundingClientRect()
          if (
            event.clientX < r.left ||
            event.clientX > r.right ||
            event.clientY < r.top ||
            event.clientY > r.bottom
          )
            onClose()
        }
      }}
    >
      <div className="dialog-heading">
        <h2>{title}</h2>
        <IconButton label="Close dialog" onClick={onClose}>
          <X size={18} />
        </IconButton>
      </div>
      {children}
    </dialog>
  )
}
export function Field({
  label,
  error,
  children,
  hint,
}: {
  label: string
  error?: string
  children: ReactNode
  hint?: string
}) {
  return (
    <label className="form-field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
      {error && (
        <small role="alert" className="field-error">
          {error}
        </small>
      )}
    </label>
  )
}
export function DetailItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="detail-item">
      <span>{label}</span>
      <div>{children}</div>
    </div>
  )
}
export function CheckItem({ children }: { children: ReactNode }) {
  return (
    <span className="check-item">
      <Check size={14} />
      {children}
    </span>
  )
}
