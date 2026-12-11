import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

const axe = async (page: Page) => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes.length}`)

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
})

test('home page is accessible in normal and large text', async ({ page }) => {
  expect(await axe(page)).toEqual([])
  await page.getByRole('button', { name: /Larger text/ }).click()
  await expect(page.locator('html')).toHaveAttribute('data-size', 'large')
  expect(await axe(page)).toEqual([])
})

test('choosing an operation shows its advice and checklist, and persists', async ({ page }) => {
  await page.getByRole('button', { name: /Hip or knee replacement/ }).click()
  await expect(page.getByRole('tab', { name: /For hip or knee replacement/ })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByText('Strengthen the muscles around the joint')).toBeVisible()
  await page.getByLabel(/Remove rugs and trip hazards/).check()
  await expect(page.getByText('1 of 15 done')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: /Hip or knee replacement/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel(/Remove rugs and trip hazards/)).toBeChecked()
  expect(await axe(page)).toEqual([])
})

test('tabs work with the keyboard', async ({ page }) => {
  await page.getByRole('tab', { name: 'For everyone' }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('tab', { name: /For your operation/ })).toBeFocused()
  await expect(page.getByText('Choose your operation in step 1.')).toBeVisible()
})

test('add and remove own checklist items and questions', async ({ page }) => {
  await page.getByLabel('Add your own checklist item').fill('Ask neighbour to feed the cat')
  await page.getByLabel('Add your own checklist item').press('Enter')
  await expect(page.getByRole('checkbox', { name: /Ask neighbour to feed the cat/ })).toBeVisible()
  await page.getByLabel('Add your own question').fill('Can I have a spinal anaesthetic?')
  await page.getByLabel('Add your own question').press('Enter')
  await expect(page.getByRole('checkbox', { name: 'Can I have a spinal anaesthetic?' })).toBeChecked()
  await page.getByRole('button', { name: 'Remove: Ask neighbour to feed the cat' }).click()
  await expect(page.getByRole('checkbox', { name: /Ask neighbour to feed the cat/ })).toHaveCount(0)
  await page.getByLabel('Add your own question').fill('Will I need stitches out?')
  await page.locator('form', { has: page.getByLabel('Add your own question') }).getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByRole('checkbox', { name: 'Will I need stitches out?' })).toBeChecked()
})

test('calendar reminders use the operation date', async ({ page }) => {
  const d = new Date(); d.setDate(d.getDate() + 40)
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  await page.getByLabel(/Operation date/).fill(iso)
  await expect(page.getByText('40 days to go')).toBeVisible()
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Add reminders to my calendar' }).click()])
  expect(dl.suggestedFilename()).toBe('surgery-preparation-reminders.ics')
  const ics = readFileSync((await dl.path())!, 'utf8')
  expect(ics).toContain(`DTSTART;VALUE=DATE:${iso.replace(/-/g, '')}`)
  expect(ics).toContain('SUMMARY:Operation day')
})

test('downloads the PDF plan', async ({ page }) => {
  await page.getByRole('button', { name: /Cataract surgery/ }).click()
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Download my plan/ }).click()])
  expect(dl.suggestedFilename()).toMatch(/^my-surgery-preparation-\d{4}-\d{2}-\d{2}\.pdf$/)
  expect(readFileSync((await dl.path())!).subarray(0, 5).toString()).toBe('%PDF-')
})

test('clear everything asks first, then clears', async ({ page }) => {
  await page.getByRole('button', { name: /Hernia repair/ }).click()
  await page.getByRole('button', { name: 'Clear everything' }).click()
  await expect(page.getByRole('dialog', { name: 'Clear everything?' })).toBeVisible()
  expect(await axe(page)).toEqual([])
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('button', { name: /Hernia repair/ })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Clear everything' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Clear everything' }).click()
  await expect(page.getByRole('button', { name: /Hernia repair/ })).toHaveAttribute('aria-pressed', 'false')
})

for (const [hash, heading] of [['#privacy', 'Privacy notice'], ['#accessibility', 'Accessibility statement']]) {
  test(`${heading} page is accessible`, async ({ page }) => {
    await page.goto('/' + hash)
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
    expect(await axe(page)).toEqual([])
  })
}
