import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test.use({ colorScheme: 'dark', reducedMotion: 'reduce' })
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('cybershield-intro', 'seen'))
})

test('follows system changes until the user explicitly selects a theme', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.goto('/settings')
  await page.getByRole('combobox', { name: 'Workspace theme' }).selectOption('system')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
})

test('theme choice survives navigation, login and reload', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Switch to light mode' }).click()
  await page.getByRole('navigation').getByRole('link', { name: 'Security Resources' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.goto('/login')
  await expect(page.getByRole('button', { name: 'Switch to dark mode' })).toBeVisible()
  await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test('restoring display defaults resets theme only after confirmation', async ({ page }) => {
  await page.goto('/settings')
  await page.getByRole('combobox', { name: 'Workspace theme' }).selectOption('light')
  await page.getByRole('button', { name: 'Restore display defaults' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.getByRole('button', { name: 'Restore display defaults' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Restore preferences' }).click()
  await expect(page.getByRole('combobox', { name: 'Workspace theme' })).toHaveValue('system')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test('synchronizes theme preferences between tabs', async ({ page, context }) => {
  await page.goto('/')
  const second = await context.newPage()
  await second.goto('/settings')
  await page.getByRole('button', { name: 'Switch to light mode' }).click()
  await expect(second.locator('html')).toHaveAttribute('data-theme', 'light')
  await second.getByRole('combobox', { name: 'Workspace theme' }).selectOption('system')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await second.close()
})

for (const theme of ['dark', 'light'] as const) {
  test(`${theme} palette is applied before application scripts load`, async ({ page }) => {
    await page.addInitScript(
      (theme) =>
        localStorage.setItem(
          'cybershield-theme',
          JSON.stringify({ state: { preference: theme }, version: 1 }),
        ),
      theme,
    )
    await page.route('**/*', (route) =>
      route.request().resourceType() === 'script' ? route.abort() : route.continue(),
    )
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await expect(page.locator('html')).toHaveCSS(
      'background-color',
      theme === 'dark' ? 'rgb(6, 4, 15)' : 'rgb(247, 245, 255)',
    )
  })

  test(`${theme} network, chart tooltip and response confirmation have accessible contrast`, async ({
    page,
  }) => {
    await page.addInitScript(
      (theme) =>
        localStorage.setItem(
          'cybershield-theme',
          JSON.stringify({ state: { preference: theme }, version: 1 }),
        ),
      theme,
    )
    await page.goto('/')
    const chart = page.locator('.severity-timeline .recharts-wrapper')
    await expect(chart).toBeVisible()
    const bounds = await chart.boundingBox()
    await chart.hover({ position: { x: bounds!.width * 0.6, y: bounds!.height * 0.4 } })
    await expect(page.locator('.recharts-default-tooltip')).toBeVisible()
    expect(
      (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
        .violations,
    ).toEqual([])
    await page
      .getByRole('button', { name: /Inspect 192\.0\.2\./ })
      .first()
      .click()
    await expect(page.getByRole('dialog')).toBeVisible()
    expect(
      (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
        .violations,
    ).toEqual([])
    await page.keyboard.press('Escape')
    await page.goto('/incidents')
    await page
      .getByRole('link', { name: /Open incident/ })
      .first()
      .click()
    await page.getByRole('button', { name: 'Propose response', exact: true }).click()
    await page.getByRole('button', { name: 'Approve response', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Confirm response approval' })
    await expect(dialog.getByRole('button', { name: 'Approve & execute' })).toBeDisabled()
    expect(
      (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
        .violations,
    ).toEqual([])
  })
}

test('corrupted theme storage falls back to system and remains usable', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(() => localStorage.setItem('cybershield-theme', '{invalid'))
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('button', { name: 'Switch to light mode' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  expect(errors).toEqual([])
})

test('storage restrictions do not break the toggle', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(() => {
    const originalGet = Storage.prototype.getItem,
      originalSet = Storage.prototype.setItem
    Storage.prototype.getItem = function (key) {
      if (key === 'cybershield-theme') throw new Error('Storage blocked')
      return originalGet.call(this, key)
    }
    Storage.prototype.setItem = function (key, value) {
      if (key === 'cybershield-theme') throw new Error('Storage blocked')
      return originalSet.call(this, key, value)
    }
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Switch to light mode' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  expect(errors).toEqual([])
})
