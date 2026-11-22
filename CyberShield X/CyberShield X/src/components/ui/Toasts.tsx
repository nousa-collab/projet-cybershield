import { AnimatePresence, motion } from 'motion/react'
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'
import { useUI } from '../../stores/ui'
import { useMotionPreference } from '../../hooks/useMotionPreference'
export function Toasts() {
  const reduce = useMotionPreference()
  const toasts = useUI((s) => s.toasts),
    dismiss = useUI((s) => s.dismissToast)
  return (
    <div className="toast-stack" aria-live="polite" aria-atomic="false">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            role={t.kind === 'error' ? 'alert' : 'status'}
            key={t.id}
            className={`toast toast-${t.kind}`}
            initial={reduce ? false : { opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, x: 20 }}
            transition={{ duration: reduce ? 0 : 0.25 }}
          >
            {t.kind === 'error' ? (
              <AlertTriangle size={18} />
            ) : t.kind === 'success' ? (
              <CheckCircle2 size={18} />
            ) : (
              <Info size={18} />
            )}
            <span>{t.message}</span>
            <button aria-label="Dismiss notification" onClick={() => dismiss(t.id)}>
              <X size={14} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
