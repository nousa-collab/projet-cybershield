import { expect, test, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { readFile } from 'node:fs/promises'

test.use({ reducedMotion: 'reduce' })
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('cybershield-intro', 'seen'))
})
async function openIncident(page: Page) {
  await page.goto('/incidents')
  await page
    .getByRole('link', { name: /Open incident/ })
    .first()
    .click()
  await expect(page.getByRole('heading', { name: 'Brute-force suspicion.' })).toBeVisible()
}
async function proposeAndApprove(page: Page) {
  await page.getByRole('button', { name: 'Propose response', exact: true }).click()
  await page.getByRole('button', { name: 'Approve response', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Confirm response approval' })
  await expect(dialog.getByRole('button', { name: 'Approve & execute' })).toBeDisabled()
  await expect(dialog.getByText('svc.admin', { exact: true })).toBeVisible()
  await dialog.getByRole('checkbox').check()
  await dialog.getByRole('button', { name: 'Approve & execute' }).click()
  await expect(page.getByText('Confirmed success', { exact: true })).toBeVisible()
}

test('dashboard, global commands, network nodes and notifications', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'SOC Dashboard.' })).toBeVisible()
  await expect(page.getByText('DEMO MODE', { exact: true })).toBeVisible()
  await page.keyboard.press('Control+k')
  await page.getByRole('textbox', { name: 'Command search' }).fill('resources')
  await page.getByRole('button', { name: /Security Resources/ }).click()
  await expect(page.getByRole('heading', { name: 'Security resources.' })).toBeVisible()
  await page.getByRole('link', { name: 'SOC Dashboard', exact: true }).click()
  await page
    .getByRole('button', { name: /Inspect 192.0.2/ })
    .first()
    .click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: /Notifications/ }).click()
  await expect(page.getByText('You’re all caught up')).toBeVisible()
  expect(errors).toEqual([])
})

test('analyst sees read-only rules; administrator can version rules', async ({ page }) => {
  await page.goto('/rules')
  await expect(page.getByRole('button', { name: 'Administrator required' })).toHaveCount(3)
  await expect(page.getByRole('button', { name: 'Administrator required' }).first()).toBeDisabled()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await page.getByRole('button', { name: /Administrator Analyst tools/ }).click()
  await page.getByRole('link', { name: 'Detection Rules' }).click()
  await page.getByRole('button', { name: 'Edit rule parameters' }).first().click()
  const dialog = page.getByRole('dialog', { name: 'Edit detection rule' })
  await dialog.getByLabel('Event threshold').fill('21')
  await dialog.getByRole('button', { name: 'Save new rule version' }).click()
  await expect(page.getByText('v2', { exact: true })).toBeVisible()
  await expect(page.getByText('21', { exact: true })).toBeVisible()
})

for (const scenario of ['R1', 'R2', 'R3']) {
  test(`launches ${scenario}, records an incident and stops generation`, async ({ page }) => {
    await page.goto('/simulations')
    await page.locator(`input[type=radio][value="${scenario}"]`).check()
    await page.getByLabel('Duration (seconds)', { exact: false }).fill('10')
    await page.getByRole('button', { name: 'Launch simulation', exact: true }).click()
    await expect(page.getByText('RUNNING', { exact: true }).first()).toBeVisible()
    await expect(
      page.getByText(`Demo incident detected: ${scenario}`, { exact: false }),
    ).toBeVisible({ timeout: 15000 })
    await page.getByRole('button', { name: 'Stop simulation' }).click()
    await expect(page.getByText('Generation stopped · queue drained')).toBeVisible()
    await page.getByRole('link', { name: 'Inspect events' }).click()
    await expect(page.getByRole('row').nth(1)).toBeVisible()
    expect(await page.getByRole('row').count()).toBeLessThanOrEqual(16)
  })
}

test('event filters, pagination and evidence inspection', async ({ page }) => {
  await page.goto('/events')
  await page.getByLabel('Event type', { exact: true }).selectOption('AUTH_FAILURE')
  await expect(page.getByRole('cell', { name: /AUTH_FAILURE/ })).toHaveCount(15)
  await page.getByRole('button', { name: 'Next page' }).click()
  await expect(page.getByText('2 / 4', { exact: true })).toBeVisible()
  await page
    .getByRole('button', { name: /Inspect event/ })
    .first()
    .click()
  await expect(page.getByRole('heading', { name: 'Recorded event payload' })).toBeVisible()
  await expect(page.getByRole('dialog').getByText('AUTH_FAILURE', { exact: true })).toBeVisible()
})

test('incident severity and status filters show only matching rows', async ({ page }) => {
  await page.goto('/incidents')
  await page.getByLabel('Incident severity', { exact: true }).selectOption('CRITICAL')
  await expect(page.getByRole('row')).toHaveCount(2)
  await page.getByLabel('Incident status', { exact: true }).selectOption('NOUVEAU')
  await expect(page.getByText('No incidents match your filters')).toBeVisible()
})

test('approval waits for confirmation; reversal restores state; closure requires a comment', async ({
  page,
}) => {
  await openIncident(page)
  await proposeAndApprove(page)
  await page.getByRole('button', { name: 'Revert action' }).click()
  const dialog = page.getByRole('dialog', { name: 'Confirm response reversal' })
  await dialog.getByRole('checkbox').check()
  await dialog.getByRole('button', { name: 'Request reversal' }).click()
  await expect(page.getByText('Reverted', { exact: true }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Close investigation' }).click()
  const closing = page.getByRole('dialog', { name: 'Close investigation' })
  await closing.getByRole('button', { name: 'Confirm closure' }).click()
  await expect(closing.getByText('A closing comment is required.')).toBeVisible()
  await closing
    .getByRole('textbox', { name: 'Closing comment' })
    .fill('Reviewed deterministic fixture, confirmed suspension and reversal. Training complete.')
  await closing.getByRole('button', { name: 'Confirm closure' }).click()
  await expect(page.getByText('Resolved', { exact: true }).first()).toBeVisible()
})

test('SOAP failure and lost-result recovery never claim premature success', async ({ page }) => {
  await page.goto('/responses')
  await page.getByLabel('Demo response outcome').selectOption('failure')
  await page.getByRole('link', { name: 'Incidents', exact: false }).first().click()
  await page
    .getByRole('link', { name: /Open incident/ })
    .first()
    .click()
  await page.getByRole('button', { name: 'Propose response', exact: true }).click()
  await page.getByRole('button', { name: 'Approve response', exact: true }).click()
  let dialog = page.getByRole('dialog', { name: 'Confirm response approval' })
  await dialog.getByRole('checkbox').check()
  await dialog.getByRole('button', { name: 'Approve & execute' }).click()
  await expect(page.getByText('Failed', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('Confirmed success', { exact: true })).toHaveCount(0)
  await page.getByRole('link', { name: 'Response Center', exact: true }).click()
  await page.getByLabel('Demo response outcome').selectOption('unknown')
  await page.getByRole('link', { name: 'Open incident', exact: true }).click()
  await page.getByRole('button', { name: 'Propose response', exact: true }).click()
  await page.getByRole('button', { name: 'Approve response', exact: true }).click()
  dialog = page.getByRole('dialog', { name: 'Confirm response approval' })
  await dialog.getByRole('checkbox').check()
  await dialog.getByRole('button', { name: 'Approve & execute' }).click()
  await expect(page.getByText('A_VERIFIER', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Close investigation' })).toBeDisabled()
  await page.getByRole('button', { name: 'Recover demo operation' }).click()
  await expect(page.getByText('Confirmed success', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Close investigation' })).toBeEnabled()
})

test('missing context is explicit and recovery recalculates the score', async ({ page }) => {
  await page.goto('/incidents')
  await page.getByLabel('Incident severity').selectOption('HIGH')
  const row = page.getByRole('row').filter({ has: page.getByText('Incomplete', { exact: true }) })
  await row.getByRole('link', { name: /Open incident/ }).click()
  await expect(page.getByText('CONTEXTE INCOMPLET', { exact: true })).toBeVisible()
  await expect(page.getByText('Not evaluated', { exact: true })).toHaveCount(2)
  const incidentPath = new URL(page.url()).pathname
  await page.getByRole('link', { name: 'System Health', exact: true }).click()
  await page.getByRole('button', { name: 'Simulate context outage' }).click()
  await page.getByRole('button', { name: 'Restore demo context' }).click()
  await page.goBack()
  await expect(page).toHaveURL(new RegExp(incidentPath))
  await expect(page.getByText('SOAP CONTEXT COMPLETE', { exact: true })).toBeVisible()
  await expect(page.getByText('Not evaluated', { exact: true })).toHaveCount(0)
})

test('CSV download respects the incident severity filter', async ({ page }) => {
  await page.goto('/incidents')
  await page.getByLabel('Incident severity').selectOption('CRITICAL')
  const downloadEvent = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export filtered CSV' }).click()
  const download = await downloadEvent
  expect(download.suggestedFilename()).toBe('cybershield-demo-incidents.csv')
  expect(await download.failure()).toBeNull()
  const filePath = await download.path()
  expect(filePath).not.toBeNull()
  const csv = await readFile(filePath!, 'utf8')
  expect(csv).toContain('CRITICAL')
  expect(csv).not.toMatch(/"HIGH"|"MEDIUM"|"LOW"/)
})

test('switching to live clears demo authentication and requires verified contracts', async ({
  page,
}) => {
  let apiCalls = 0
  page.on('request', (request) => {
    if (request.url().includes('/api/v1')) apiCalls++
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'DEMO MODE', exact: true }).click()
  await page.getByRole('button', { name: 'Switch environment' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await expect(
    page.getByText('Live payloads are awaiting OpenAPI verification.', { exact: false }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Enter command center' })).toBeDisabled()
  expect(apiCalls).toBe(0)
})

test('desktop dashboard passes automated accessibility checks', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'SOC Dashboard.' })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze()
  expect(results.violations).toEqual([])
})

test('all modules render on mobile without page overflow or console errors', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  for (const path of [
    '/',
    '/simulations',
    '/events',
    '/incidents',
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
    await page.goto(path)
    await expect(page.getByRole('heading').first()).toBeVisible()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
      `overflow on ${path}`,
    ).toBe(true)
  }
  await openIncident(page)
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    'overflow on investigation',
  ).toBe(true)
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Welcome to command.' })).toBeVisible()
  expect(errors).toEqual([])
})

test('remaining page modules pass automated accessibility checks', async ({ page }) => {
  test.setTimeout(90000)
  for (const path of [
    '/simulations',
    '/events',
    '/incidents',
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
    await page.goto(path)
    await expect(page.getByRole('heading').first()).toBeVisible()
    await expect(page.getByRole('status', { name: 'Loading data' })).toHaveCount(0)
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze()
    expect
      .soft(
        results.violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })),
        })),
        `accessibility on ${path}`,
      )
      .toEqual([])
  }
  await openIncident(page)
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze()
  expect(results.violations, 'accessibility on investigation').toEqual([])
})

for (const [scenario, threshold] of [
  ['R1', 20],
  ['R2', 100],
  ['R3', 10],
] as const) {
  test(`jury replay ${scenario}: threshold checkpoint, scoped SOC and deterministic reset`, async ({
    page,
  }) => {
    await page.goto('/simulations')
    await page.locator(`input[type=radio][value="${scenario}"]`).check()
    await page.getByRole('button', { name: 'Launch simulation', exact: true }).click()
    await page.getByRole('button', { name: 'Pause replay', exact: true }).click()
    await page.getByRole('button', { name: `Reach ${threshold - 1}`, exact: true }).click()
    await expect(page.getByText('Below the detection threshold', { exact: true })).toBeVisible()
    await page.getByRole('link', { name: 'Follow in SOC' }).click()
    await expect(
      page.getByRole('heading', { name: 'No active incidents in this scope' }),
    ).toBeVisible()
    await expect(
      page.getByRole('combobox', { name: 'Dashboard simulation scope' }),
    ).not.toHaveValue('')
    await page.getByRole('link', { name: 'Open execution controls' }).click()
    await page.getByRole('button', { name: `Send event ${threshold}`, exact: true }).click()
    await expect(page.getByText('Rule threshold reached', { exact: true })).toBeVisible()
    await page.getByRole('link', { name: 'Follow in SOC' }).click()
    await expect(page.getByRole('link', { name: 'Open investigation', exact: true })).toBeVisible()
    await page.getByRole('link', { name: 'Open investigation', exact: true }).click()
    await expect(page.getByText(`${threshold} events`, { exact: true })).toBeVisible()
    await page.getByRole('link', { name: 'Simulations', exact: false }).first().click()
    await page.getByRole('button', { name: 'Reset demo', exact: true }).click()
    await page
      .getByRole('dialog', { name: 'Reset the demo workspace' })
      .getByRole('button', { name: 'Restore demo fixtures' })
      .click()
    await expect(page).toHaveURL('http://127.0.0.1:5173/')
    await expect(page.getByRole('heading', { name: 'SOC Dashboard.' })).toBeVisible()
    await expect(page.getByRole('combobox', { name: 'Dashboard simulation scope' })).toHaveValue('')
    await expect(page.locator('.stat-value').first()).toHaveText(/348/)
  })
}

test('severity chart links open matching incident investigations', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Inspect 1 critical incidents' }).click()
  await expect(page).toHaveURL(/severity=CRITICAL/)
  await expect(page.getByRole('combobox', { name: 'Incident severity' })).toHaveValue('CRITICAL')
  await expect(page.getByRole('row')).toHaveCount(2)
})

test('failed reversal shows its own failed operation and preserves confirmed protection', async ({
  page,
}) => {
  await openIncident(page)
  await proposeAndApprove(page)
  const incidentPath = new URL(page.url()).pathname
  await page.getByRole('link', { name: 'Response Center', exact: true }).click()
  await page.getByRole('combobox', { name: 'Demo response outcome' }).selectOption('failure')
  await page.getByRole('link', { name: 'Open incident', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(incidentPath))
  await page.getByRole('button', { name: 'Revert action', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Confirm response reversal' })
  await dialog.getByRole('checkbox').check()
  await dialog.getByRole('button', { name: 'Request reversal' }).click()
  await expect(
    page.locator('.response-revert-meta').getByText('Failed', { exact: true }),
  ).toBeVisible()
  await expect(page.locator('.response-error')).toContainText('unavailable')
  await expect(page.getByText('Confirmed suspended', { exact: true })).toBeVisible()
  await expect(page.getByText('Reverted', { exact: true })).toHaveCount(0)
})
