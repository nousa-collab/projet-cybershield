import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('cybershield-intro', 'seen'))
})

test('the SOC uses the requested panel order and all twelve navigation destinations', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'SOC Dashboard.' })).toBeVisible()
  const panelTitles = await page
    .locator(
      '.soc-live-grid .panel-heading h2, .soc-analytics-grid .panel-heading h2, .recent-incidents-panel .panel-heading h2',
    )
    .allTextContents()
  expect(panelTitles).toEqual([
    'Live Security Event Stream',
    'Network Topology',
    'Threat Severity Timeline',
    'System Status',
    'Recent Incidents',
  ])
  await expect(page.getByRole('link', { name: 'Inspect measured system health' })).toContainText(
    'Unknown',
  )
  for (const [label, path] of [
    ['SOC Dashboard', '/'],
    ['Threat Map', '/threat-map'],
    ['Simulations', '/simulations'],
    ['Security Events', '/events'],
    ['Incidents', '/incidents'],
    ['Network Monitor', '/network'],
    ['Response Center', '/responses'],
    ['Security Resources', '/resources'],
    ['Detection Rules', '/rules'],
    ['Audit & Reports', '/audit'],
    ['System Health', '/health'],
    ['Settings', '/settings'],
  ]) {
    const link = page
      .getByRole('navigation', { name: 'Main navigation' })
      .locator(`a[href="${path}"]`)
    await expect(link).toContainText(label)
    await link.click()
    await expect(page).toHaveURL(new URL(path, 'http://127.0.0.1:5173').href)
    await expect(page.getByRole('heading').first()).toBeVisible()
  }
})

test('threat map filters real relationships and exposes node evidence', async ({ page }) => {
  await page.goto('/threat-map')
  await page.getByRole('combobox', { name: 'Threat map lens' }).selectOption('incidents')
  const firstNode = page.getByRole('button', { name: /Inspect 192\.0\.2\./ }).first()
  const source = (await firstNode.getAttribute('aria-label'))!.match(/Inspect ([^,]+)/)![1]
  await page.getByRole('textbox', { name: 'Search threat relationships' }).fill(source)
  const node = page.getByRole('button', { name: `Inspect ${source}`, exact: false })
  await node.click()
  await expect(page.getByRole('dialog')).toContainText('Related incidents')
  await page.getByRole('dialog').getByRole('link').first().click()
  await expect(page).toHaveURL(/\/incidents\//)
  await expect(page.getByRole('img', { name: /Priority risk score/ })).toBeVisible()
})

test('network source drill-down preserves the source filter', async ({ page }) => {
  await page.goto('/network')
  const link = page.getByRole('link', { name: /Inspect events from/ }).first()
  const href = await link.getAttribute('href')
  const ip = new URL(href!, 'http://localhost').searchParams.get('search')!
  await page.getByRole('textbox', { name: 'Search network sources' }).fill(ip)
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await page.getByRole('link', { name: `Inspect events from ${ip}` }).click()
  await expect(page.getByRole('textbox', { name: 'Search events' })).toHaveValue(ip)
  const sources = await page.locator('tbody tr td:nth-child(2)').allTextContents()
  expect(sources.length).toBeGreaterThan(0)
  expect(sources.every((source) => source === ip)).toBe(true)
})

test('settings apply, persist after reload and reset with confirmation', async ({ page }) => {
  await page.goto('/settings')
  await page.getByRole('switch', { name: 'Reduce interface motion' }).check()
  await page.getByRole('switch', { name: 'Compact table density' }).check()
  await page.getByRole('switch', { name: 'Display UTC clock' }).uncheck()
  await expect(page.locator('html')).toHaveAttribute('data-reduce-motion', 'true')
  await expect(page.locator('html')).toHaveAttribute('data-density', 'compact')
  await expect(page.getByLabel('Current UTC clock')).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('switch', { name: 'Reduce interface motion' })).toBeChecked()
  await expect(page.getByRole('switch', { name: 'Compact table density' })).toBeChecked()
  await page.getByRole('button', { name: 'Restore display defaults' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('switch', { name: 'Compact table density' })).toBeChecked()
  await page.getByRole('button', { name: 'Restore display defaults' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Restore preferences' }).click()
  await expect(page.getByRole('switch', { name: 'Compact table density' })).not.toBeChecked()
  await expect(page.getByLabel('Current UTC clock')).toBeVisible()
  await page.getByRole('button', { name: 'Open user menu' }).click()
  await expect(page.getByRole('dialog', { name: 'Analyst workspace' })).toBeVisible()
})

test('severity timeline reveals recorded bucket values on pointer inspection', async ({ page }) => {
  await page.goto('/')
  const chart = page.locator('.severity-timeline .recharts-wrapper')
  await expect(chart).toBeVisible()
  const bounds = await chart.boundingBox()
  await chart.hover({ position: { x: bounds!.width * 0.6, y: bounds!.height * 0.4 } })
  await expect(page.locator('.recharts-default-tooltip')).toBeVisible()
  await expect(page.locator('.recharts-default-tooltip')).toContainText('Unclassified')
  await expect(page.locator('.recharts-default-tooltip')).toContainText('Critical')
})
