import { chromium, expect } from '@playwright/test'
import fs from 'node:fs'
const baseURL = process.env.CYBERSHIELD_PREVIEW_URL || 'http://127.0.0.1:5173'
const theme = process.env.CYBERSHIELD_THEME
if (theme && !['light', 'dark'].includes(theme))
  throw new Error('CYBERSHIELD_THEME must be light or dark')
const suffix = theme ? `-${theme}` : ''
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL })
const page = await browser.newPage({ reducedMotion: 'reduce' })
await page.addInitScript((theme) => {
  sessionStorage.setItem('cybershield-intro', 'seen')
  if (theme)
    localStorage.setItem(
      'cybershield-theme',
      JSON.stringify({ state: { preference: theme }, version: 1 }),
    )
}, theme)
const errors = [],
  checks = []
page.on('pageerror', (error) => errors.push(error.message))
for (const width of [360, 768, 1024, 1440]) {
  await page.setViewportSize({ width, height: 900 })
  for (const path of [
    '/',
    '/simulations',
    '/events',
    '/incidents',
    '/investigation-sample',
    '/responses',
    '/resources',
    '/rules',
    '/audit',
    '/health',
    '/threat-map',
    '/network',
    '/settings',
    '/login',
  ]) {
    await page.goto(new URL(path === '/investigation-sample' ? '/incidents' : path, baseURL).href)
    if (path === '/investigation-sample')
      await page
        .getByRole('link', { name: /Open incident/ })
        .first()
        .click()
    await page.getByRole('heading').first().waitFor()
    await expect(page.getByRole('status', { name: 'Loading data' })).toHaveCount(0)
    const size = await page.evaluate(() => ({
      content: document.documentElement.scrollWidth,
      viewport: window.innerWidth,
    }))
    checks.push({ path, width, ...size, passed: size.content <= size.viewport + 1 })
  }
}
await browser.close()
fs.mkdirSync('artifacts', { recursive: true })
const result = {
  baseURL,
  theme: theme || 'system',
  checks,
  errors,
  passed: checks.every((check) => check.passed) && errors.length === 0,
}
fs.writeFileSync(`artifacts/responsive-result${suffix}.json`, JSON.stringify(result, null, 2))
console.log(
  JSON.stringify({
    checked: checks.length,
    failures: checks.filter((check) => !check.passed),
    errors,
    passed: result.passed,
  }),
)
if (!result.passed) process.exitCode = 1
