import { chromium } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import fs from 'node:fs'

const baseURL = process.env.CYBERSHIELD_PREVIEW_URL || 'http://127.0.0.1:5173'
const theme = process.env.CYBERSHIELD_THEME
if (theme && !['light', 'dark'].includes(theme))
  throw new Error('CYBERSHIELD_THEME must be light or dark')
const suffix = theme ? `-${theme}` : ''
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL })
const context = await browser.newContext({
  reducedMotion: 'reduce',
  viewport: { width: 1440, height: 1000 },
})
const page = await context.newPage()
await page.addInitScript((theme) => {
  sessionStorage.setItem('cybershield-intro', 'seen')
  if (theme)
    localStorage.setItem(
      'cybershield-theme',
      JSON.stringify({ state: { preference: theme }, version: 1 }),
    )
}, theme)
const checks = []
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
for (const path of [
  '/',
  '/threat-map',
  '/simulations',
  '/events',
  '/incidents',
  '/investigation-sample',
  '/network',
  '/responses',
  '/resources',
  '/rules',
  '/audit',
  '/health',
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
  await page.getByRole('status', { name: 'Loading data' }).waitFor({ state: 'detached' })
  await page.evaluate(() => document.fonts.ready)
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze()
  const violations = results.violations.map((violation) => ({
    id: violation.id,
    nodes: violation.nodes.map((node) => ({ target: node.target, summary: node.failureSummary })),
  }))
  checks.push({ path, violations, passed: violations.length === 0 })
}
await browser.close()
const result = {
  baseURL,
  theme: theme || 'system',
  checks,
  errors,
  passed: checks.every((check) => check.passed) && !errors.length,
}
fs.mkdirSync('artifacts', { recursive: true })
fs.writeFileSync(`artifacts/accessibility-result${suffix}.json`, JSON.stringify(result, null, 2))
console.log(
  JSON.stringify({
    checked: checks.length,
    failures: checks.filter((check) => !check.passed),
    errors,
    passed: result.passed,
  }),
)
if (!result.passed) process.exitCode = 1
