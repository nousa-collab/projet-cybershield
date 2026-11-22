import { chromium } from '@playwright/test'
import fs from 'node:fs'

const baseURL = process.env.CYBERSHIELD_PREVIEW_URL || 'http://127.0.0.1:5173'
const theme = process.env.CYBERSHIELD_THEME
if (theme && !['light', 'dark'].includes(theme))
  throw new Error('CYBERSHIELD_THEME must be light or dark')
const suffix = theme ? `-${theme}` : ''
const screenshotDirectory = `artifacts/screenshots${theme ? '/' + theme : ''}`
fs.mkdirSync(screenshotDirectory, { recursive: true })
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL })
const page = await browser.newPage({
  viewport: { width: 1440, height: 1080 },
  deviceScaleFactor: 1,
})
await page.addInitScript((theme) => {
  sessionStorage.setItem('cybershield-intro', 'seen')
  if (theme)
    localStorage.setItem(
      'cybershield-theme',
      JSON.stringify({ state: { preference: theme }, version: 1 }),
    )
}, theme)
const errors = [],
  consoleErrors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text())
})
await page.goto(new URL('/', baseURL).href)
await page.getByRole('heading', { name: 'SOC Dashboard.' }).waitFor()
await page.evaluate(() => document.fonts.ready)
await page.waitForTimeout(1800)
await page.screenshot({
  path: `${screenshotDirectory}/dashboard.png`,
  fullPage: true,
  animations: 'disabled',
})
for (const [path, name] of [
  ['/threat-map', 'threat-map'],
  ['/network', 'network-monitor'],
  ['/settings', 'settings'],
]) {
  await page.goto(new URL(path, baseURL).href)
  await page.getByRole('heading').first().waitFor()
  await page.getByRole('status', { name: 'Loading data' }).waitFor({ state: 'detached' })
  await page.waitForTimeout(450)
  await page.screenshot({
    path: `${screenshotDirectory}/${name}.png`,
    fullPage: true,
    animations: 'disabled',
  })
}
await page.goto(new URL('/incidents', baseURL).href)
await page
  .getByRole('link', { name: /Open incident/ })
  .first()
  .click()
await page.getByRole('heading', { name: 'Brute-force suspicion.' }).waitFor()
await page.waitForTimeout(1200)
await page.screenshot({
  path: `${screenshotDirectory}/investigation.png`,
  fullPage: true,
  animations: 'disabled',
})
await page.goto(new URL('/login', baseURL).href)
await page.getByRole('heading', { name: 'Welcome to command.' }).waitFor()
await page.screenshot({
  path: `${screenshotDirectory}/login.png`,
  fullPage: true,
  animations: 'disabled',
})
await page.setViewportSize({ width: 390, height: 844 })
await page.goto(new URL('/', baseURL).href)
await page.getByRole('heading', { name: 'SOC Dashboard.' }).waitFor()
await page.waitForTimeout(1800)
await page.screenshot({
  path: `${screenshotDirectory}/mobile.png`,
  fullPage: true,
  animations: 'disabled',
})
const result = {
  baseURL,
  theme: theme || 'system',
  browser: browser.version(),
  screenshots: [
    'dashboard',
    'threat-map',
    'network-monitor',
    'settings',
    'investigation',
    'login',
    'mobile',
  ],
  pageErrors: errors,
  consoleErrors,
}
fs.writeFileSync(`artifacts/preview-result${suffix}.json`, JSON.stringify(result, null, 2))
console.log(JSON.stringify(result))
if (errors.length || consoleErrors.length) process.exitCode = 1
await browser.close()
