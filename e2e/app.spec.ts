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

test('easy read switches wording everywhere and persists', async ({ page }) => {
  await page.getByRole('button', { name: 'Easy read' }).click()
  await expect(page.getByText('This page gives general tips. Always do what your hospital tells you.')).toBeVisible()
  await expect(page.getByText(/Walk a bit more each day/)).toBeVisible()
  expect(await axe(page)).toEqual([])
  await page.reload()
  await expect(page.getByRole('button', { name: 'Standard wording' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Standard wording' }).click()
  await expect(page.getByText(/Fitter people recover faster/)).toBeVisible()
})

test('read aloud speaks the right text and can be stopped', async ({ page }) => {
  await page.addInitScript(() => {
    const said: string[] = []
    ;(window as unknown as { __said: string[] }).__said = said
    class U { text: string; lang = ''; rate = 1; voice = null; onend: (() => void) | null = null; onerror: (() => void) | null = null; constructor(t: string) { this.text = t } }
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: U })
    Object.defineProperty(window, 'speechSynthesis', { value: { speak: (u: U) => said.push(u.text), cancel: () => said.push('<cancel>'), getVoices: () => [] } })
  })
  await page.reload()
  await page.getByRole('button', { name: 'Listen: Read this first' }).click()
  await expect(page.getByRole('button', { name: 'Stop reading: Read this first' })).toBeVisible()
  const said = await page.evaluate(() => (window as unknown as { __said: string[] }).__said)
  expect(said.join(' ')).toContain('9 9 9')
  await page.getByRole('button', { name: 'Stop reading: Read this first' }).click()
  await expect(page.getByRole('button', { name: 'Listen: Read this first' })).toBeVisible()
  await page.getByRole('button', { name: 'Listen: Stop smoking' }).click()
  expect((await page.evaluate(() => (window as unknown as { __said: string[] }).__said)).at(-1)).toMatch(/^Stop smoking\. /)
})

test.describe('hospital setup', () => {
  test.use({ serviceWorkers: 'block' }) // let page.route() see /hospital.json

test('hospital setup adds contacts, prehab, leaflets and limits operations', async ({ page }) => {
  const example = readFileSync('public/hospital.example.json', 'utf8')
  await page.route('**/hospital.json', (r) => r.fulfill({ contentType: 'application/json', body: example }))
  await page.reload()
  await expect(page.getByText('Example Hospitals NHS Foundation Trust').first()).toBeVisible()
  await expect(page.getByRole('heading', { name: /From your hospital/ })).toBeVisible()
  await expect(page.getByRole('link', { name: '0191 000 0000' })).toHaveAttribute('href', 'tel:01910000000')
  await expect(page.getByText('Surgery School', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Your hip or knee replacement' })).toHaveCount(0)
  await page.getByRole('button', { name: /Hip or knee replacement/ }).click()
  await expect(page.getByRole('link', { name: 'Your hip or knee replacement' })).toBeVisible()
  await expect(page.locator('.procs button')).toHaveCount(6)
  expect(await axe(page)).toEqual([])
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Download my plan/ }).click()])
  expect(readFileSync((await dl.path())!).subarray(0, 5).toString()).toBe('%PDF-')
})

test('a broken hospital file is ignored', async ({ page }) => {
  await page.route('**/hospital.json', (r) => r.fulfill({ contentType: 'application/json', body: '{"name": ' }))
  await page.reload()
  await expect(page.getByRole('heading', { name: /From your hospital/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Cataract surgery/ })).toBeVisible()
})
})

const isoDaysAgo = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

test('waiting list: right to move after 18 weeks, and reminders before', async ({ page }) => {
  await page.getByLabel(/Date you were referred/).fill(isoDaysAgo(150))
  await expect(page.getByText('21 weeks')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'You can ask to move to a different hospital' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'www.pidmas.nhs.uk' })).toHaveAttribute('href', 'https://www.pidmas.nhs.uk/')
  expect(await axe(page)).toEqual([])
  await page.getByLabel(/Date you were referred/).fill(isoDaysAgo(30))
  await expect(page.getByText(/Your 18-week point is/)).toBeVisible()
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Add reminders to my calendar' }).click()])
  expect(readFileSync((await dl.path())!, 'utf8')).toContain('SUMMARY:ReadyForSurgery: 18 weeks since referral')
  await page.getByLabel(/I could come in at short notice/).check()
  await page.reload()
  await expect(page.getByLabel(/I could come in at short notice/)).toBeChecked()
})

test('hospital card: medicines, allergies and PDF', async ({ page }) => {
  await page.getByRole('button', { name: '+ Add a medicine' }).click()
  await page.getByLabel('Medicine 1', { exact: true }).fill('Ramipril')
  await page.getByLabel('Strength or dose 1').fill('5mg')
  await page.getByLabel('When I take medicine 1').fill('Every morning')
  await page.getByRole('button', { name: '+ Add a medicine' }).click()
  await page.getByLabel('Medicine 2', { exact: true }).fill('Paracetamol')
  await page.getByRole('button', { name: 'Remove medicine 2' }).click()
  await expect(page.getByLabel('Medicine 2', { exact: true })).toHaveCount(0)
  await page.getByLabel('No known allergies').check()
  await expect(page.getByLabel('Allergies and what happens')).toBeDisabled()
  await page.getByLabel('Interpreter needed (language)').fill('Polish')
  expect(await axe(page)).toEqual([])
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /hospital card \(PDF\)/ }).click()])
  expect(dl.suggestedFilename()).toMatch(/^my-hospital-card-\d{4}-\d{2}-\d{2}\.pdf$/)
  await page.reload()
  await expect(page.getByLabel('Medicine 1', { exact: true })).toHaveValue('Ramipril')
  await page.getByRole('button', { name: 'Easy read' }).click()
  await expect(page.getByRole('heading', { name: /My details for the hospital/ })).toBeVisible()
  expect(await axe(page)).toEqual([])
})
