import { useMotionPreference } from '../../hooks/useMotionPreference'
import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { useLocation } from 'react-router'
export function RouteTransition({ children }: { children: ReactNode }) {
  const { pathname } = useLocation(),
    reduce = useMotionPreference()
  return (
    <motion.div
      key={pathname}
      className="route-surface"
      initial={reduce ? false : { opacity: 0, y: 7 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduce ? 0 : 0.24, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  )
}
