import { Moon, Sun } from 'lucide-react'
import { useResolvedTheme } from '../../hooks/useTheme'
import { applyTheme, useTheme } from '../../stores/theme'

export function ThemeToggle({ className = '' }: { className?: string }) {
  const theme = useResolvedTheme(),
    setPreference = useTheme((s) => s.setPreference)
  const target = theme === 'dark' ? 'light' : 'dark'
  return (
    <button
      type="button"
      className={`theme-toggle ${className}`}
      aria-label={`Switch to ${target} mode`}
      title={`Switch to ${target} mode`}
      onClick={() => {
        applyTheme(target)
        setPreference(target)
      }}
    >
      <span className="theme-toggle-orbit" aria-hidden="true">
        <Sun className="theme-sun" size={17} />
        <Moon className="theme-moon" size={17} />
      </span>
      <span className="sr-only">Current theme: {theme}</span>
    </button>
  )
}
