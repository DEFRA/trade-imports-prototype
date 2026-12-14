const { test, expect } = require('@playwright/test')
const {
  overlayOf,
  signInToOverlay,
  addExamples,
  openLedger,
  servedInventoryOf,
  overlaySetIds,
  startNotification,
  readFormOf,
  continueButton,
  copyLeafOf
} = require('./support')
const { takePage, removeOwnPages, writeRequirements } = require('./taken-pages')
const {
  readRegistry,
  frontendKeyOfSet,
  normalGetBranchesOf
} = require('../../app/lib/real-journeys/registry')

const SET_ID = 'high-risk-plants'
const PLACEHOLDER = 'PLACEHOLDER-VALUE'
const ARRIVAL_STATUS_REQUIREMENTS = [
  { id: 'req-arrival-1', title: 'First arrival requirement' },
  { id: 'req-arrival-2', title: 'Second arrival requirement' }
]

const normalBranchesOf = (setId) => {
  const registry = readRegistry()
  return normalGetBranchesOf(registry, frontendKeyOfSet(registry, setId), setId)
}

const mandatory = ({ name, controls }) => ({
  name,
  mandatory: true,
  gateRead: false,
  controls
})

test.describe('the normal GET branches of each set', () => {
  for (const setId of overlaySetIds()) {
    test(`${setId} names only pages the real journey serves`, async ({
      page
    }) => {
      const overlay = overlayOf(setId)
      await signInToOverlay(page, overlay)
      const ids = (await servedInventoryOf(page, overlay)).map(({ id }) => id)

      for (const { from, to } of normalBranchesOf(setId)) {
        expect(ids).toContain(from)
        expect(ids).toContain(to)
      }
    })
  }
})

test.describe('the ledger page', () => {
  let overlay

  test.beforeEach(async ({ page }) => {
    overlay = overlayOf(SET_ID)
    removeOwnPages(SET_ID)
    await signInToOverlay(page, overlay)
  })

  test.afterEach(() => removeOwnPages(SET_ID))

  test('adds nothing under refused by the real service when the commodities list is opened with no commodities', async ({
    page
  }) => {
    const notification = await startNotification(page, overlay)
    await page.goto(`${notification}/commodity-type`)
    await page.locator('input[name="commodityType"]').first().check()
    await continueButton(page).click()

    await page.goto(`${notification}/commodities`)
    await openLedger(page, overlay)

    await expect(
      page.locator('#refused-by-the-real-service-heading')
    ).toBeVisible()
    await expect(page.locator('#refused-by-the-real-service')).toHaveCount(0)
    await expect(page.getByText('Nothing refused yet.')).toBeVisible()
  })

  test('lists one guard entry to commodity type, seen 3 times, after arrival status is opened 3 times before commodity type is answered', async ({
    page
  }) => {
    const notification = await startNotification(page, overlay)

    for (let opened = 0; opened < 3; opened++) {
      await page.goto(`${notification}/arrival-status`)
    }
    await openLedger(page, overlay)

    await expect(page.locator('#refused-by-the-real-service li')).toHaveCount(1)
    await expect(page.locator('#refused-by-the-real-service')).toContainText(
      'arrival-status: Sent back to commodity-type. Seen 3 times.'
    )
  })

  test('lists a refused answer with the real error message when commodity type is submitted empty', async ({
    page
  }) => {
    await addExamples(page, overlay)
    const { form, page: row } = await readFormOf(
      page,
      overlay,
      'commodity-type'
    )
    takePage({ setId: SET_ID, form, page: row, heading: 'Taken page' })
    const notification = await startNotification(page, overlay)
    await page.goto(`${notification}/commodity-type`)

    await continueButton(page).click()
    await openLedger(page, overlay)

    const message = copyLeafOf({
      overlay,
      featureFolder: 'commodity-type',
      key: 'commodityType'
    })
    await expect(page.locator('#refused-by-the-real-service')).toContainText(
      `commodity-type: Answer refused: commodityType: ${message}. Seen 1 time.`
    )
  })

  test('lists a posted placeholder under answered by the prototype', async ({
    page
  }) => {
    await addExamples(page, overlay)
    const {
      form,
      page: row,
      notificationPath
    } = await readFormOf(page, overlay, 'identification-numbers', {
      minimumFields: 2
    })
    const [droppedField, ...rest] = form.fields
    const kept = rest.at(-1)
    takePage({
      setId: SET_ID,
      form: { fields: [kept] },
      page: row,
      heading: 'Taken page',
      fields: form.fields.map(mandatory),
      placeholders: { [droppedField.name]: PLACEHOLDER }
    })
    await page.goto(`${notificationPath}/${row.slug}`)
    await page.locator(`[name="${kept.name}"]`).fill('KEPT54321')
    await continueButton(page).click()

    await openLedger(page, overlay)

    await expect(page.locator('#answered-by-the-prototype')).toContainText(
      `${row.id}: a placeholder was posted for ${droppedField.name}. Seen 1 time.`
    )
  })

  test('lists a taken page extra question under not built yet with the needs engineering check and the requirement ids', async ({
    page
  }) => {
    await addExamples(page, overlay)
    const { form, page: row } = await readFormOf(
      page,
      overlay,
      'arrival-status'
    )
    takePage({
      setId: SET_ID,
      form: {
        fields: [
          ...form.fields,
          {
            name: 'extraNote',
            label: 'Extra note',
            kind: 'text',
            controls: ['extraNote']
          }
        ]
      },
      page: row,
      heading: 'Taken page',
      fields: form.fields.map(mandatory)
    })
    writeRequirements(SET_ID, { [row.id]: ARRIVAL_STATUS_REQUIREMENTS })

    await openLedger(page, overlay)

    const item = page.locator('#not-built-yet li')
    await expect(item).toContainText(`${row.id}: extraNote. Needs engineering:`)
    await expect(item).toContainText(
      `Requirements: ${ARRIVAL_STATUS_REQUIREMENTS.map(({ id }) => id).join(', ')}.`
    )
  })

  test('says it cannot see what the backend, PIMS or IPAFFS would refuse', async ({
    page
  }) => {
    await openLedger(page, overlay)

    await expect(page.locator('#ledger-blind-spot')).toContainText(
      'backend, PIMS or IPAFFS'
    )
  })
})
