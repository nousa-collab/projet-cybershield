import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { PreferencesProvider } from '../app/PreferencesProvider'
import { ThemeToggle } from '../components/ui/ThemeToggle'
import { applyTheme, resolveTheme, themeStorageKey, useTheme } from '../stores/theme'

beforeEach(() => {
  useTheme.getState().setPreference('system')
  localStorage.removeItem(themeStorageKey)
})
afterEach(() => vi.restoreAllMocks())

it.each([
  ['system', true, 'dark'],
  ['system', false, 'light'],
  ['dark', false, 'dark'],
  ['light', true, 'light'],
] as const)('resolves %s with system dark=%s as %s', (preference, systemDark, expected) => {
  expect(resolveTheme(preference, systemDark)).toBe(expected)
})
it('toggles the rendered theme and persists the explicit choice', async () => {
  render(
    <PreferencesProvider>
      <ThemeToggle />
    </PreferencesProvider>,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Switch to dark mode' }))
  expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
  expect(JSON.parse(localStorage.getItem(themeStorageKey)!).state.preference).toBe('dark')
  fireEvent.click(screen.getByRole('button', { name: 'Switch to light mode' }))
  await waitFor(() => expect(document.documentElement).toHaveAttribute('data-theme', 'light'))
})
it('rejects invalid stored selections when rehydrating', async () => {
  localStorage.setItem(
    themeStorageKey,
    JSON.stringify({ version: 1, state: { preference: 'invalid' } }),
  )
  await useTheme.persist.rehydrate()
  expect(useTheme.getState().preference).toBe('system')
})
it('keeps the theme usable when browser storage is blocked', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('Storage disabled')
  })
  expect(() => useTheme.getState().setPreference('dark')).not.toThrow()
  expect(useTheme.getState().preference).toBe('dark')
})
it('updates the browser chrome and pre-paint root background together', () => {
  const meta = document.createElement('meta')
  meta.name = 'theme-color'
  document.head.append(meta)
  try {
    applyTheme('dark')
    expect(meta.content).toBe('#06040f')
    expect(document.documentElement.style.backgroundColor).toBe('rgb(6, 4, 15)')
    applyTheme('light')
    expect(meta.content).toBe('#f7f5ff')
    expect(document.documentElement.style.colorScheme).toBe('light')
  } finally {
    meta.remove()
  }
})
