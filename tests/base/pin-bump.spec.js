const { test, expect } = require('@playwright/test')
const {
  overlayOf,
  givePassword,
  signInToOverlay,
  addExamples,
  startNotification,
  notificationWhereRealPageRenders,
  readFormOf,
  manifestPinOf,
  writeManifestPin,
  waitUntilRunning,
  copyLeafOf,
  runningOverlays
} = require('./support')
const { takePage, removeOwnPages } = require('./taken-pages')

const SET_ID = 'high-risk-plants'
const OLDER_PIN = '2f2b07fd84b5ba4cb83bf495aa4ae58fbd182c83'
const DELETE_PAGE = {
  featureFolder: 'delete-notification',
  key: 'confirmButton'
}
const COMMODITY_TYPE_TITLE = {
  featureFolder: 'commodity-type',
  key: 'title'
}
const DASHBOARD_RESUME_LINK = { featureFolder: 'dashboard', key: 'resume' }
const DESIGNER_HEADING = 'A heading the designer chose'

test.describe('moving an overlay to another commit while the prototype runs', () => {
  let startingPin
  let overlayId

  const moveTo = async (page, pin) => {
    writeManifestPin(overlayId, pin)
    return waitUntilRunning(page, overlayId, pin)
  }

  const reopenWithExamples = async (page) => {
    const overlay = overlayOf(SET_ID)
    await signInToOverlay(page, overlay)
    await addExamples(page, overlay)
    return overlay
  }

  test.beforeEach(async ({ page }) => {
    await givePassword(page)
    overlayId = overlayOf(SET_ID).id
    startingPin = manifestPinOf(overlayId)
  })

  test.afterEach(async ({ page }) => {
    if (startingPin === undefined) {
      return
    }
    removeOwnPages(SET_ID)
    await moveTo(page, startingPin)
  })

  test('runs the real frontend at the new pin and serves its copy', async ({
    page
  }) => {
    const before = copyLeafOf({ overlay: overlayOf(SET_ID), ...DELETE_PAGE })

    const status = await moveTo(page, OLDER_PIN)

    const overlay = await reopenWithExamples(page)
    const notificationPath = await notificationWhereRealPageRenders(
      page,
      overlay,
      'delete'
    )
    await page.goto(`${notificationPath}/delete`)
    const after = copyLeafOf({ overlay, ...DELETE_PAGE })
    expect(status.pin).toBe(OLDER_PIN)
    expect(after).not.toBe(before)
    await expect(page.getByRole('button', { name: after })).toBeVisible()
  })

  test('routes the set to the frontend that runs the new pin', async ({
    page
  }) => {
    const portBefore = overlayOf(SET_ID).port

    await moveTo(page, OLDER_PIN)

    const overlay = overlayOf(SET_ID)
    expect(overlay.port).not.toBe(portBefore)
    expect(overlay.pin).toBe(OLDER_PIN)
    expect(runningOverlays().map(({ set }) => set)).toContain(SET_ID)
    await signInToOverlay(page, overlay)
    const notification = await startNotification(page, overlay)
    await page.goto(`${notification}/commodity-type`)
    await expect(page.locator('h1').first()).toHaveText(
      copyLeafOf({ overlay, ...COMMODITY_TYPE_TITLE })
    )
  })

  test('shows the delete page words and the dashboard resume link of the committed pin after moving away and back', async ({
    page
  }) => {
    await moveTo(page, OLDER_PIN)

    await moveTo(page, startingPin)

    const overlay = await reopenWithExamples(page)
    const notificationPath = await notificationWhereRealPageRenders(
      page,
      overlay,
      'delete'
    )
    await page.goto(`${notificationPath}/delete`)
    await expect(
      page.getByRole('button', {
        name: copyLeafOf({ overlay, ...DELETE_PAGE })
      })
    ).toBeVisible()
    await page.goto(overlay.setBase)
    await expect(
      page
        .getByRole('link', {
          name: copyLeafOf({ overlay, ...DASHBOARD_RESUME_LINK })
        })
        .first()
    ).toBeVisible()
  })

  test.describe('a taken page', () => {
    test.afterEach(() => removeOwnPages(SET_ID))

    test('keeps the designer heading after moving to another pin and back', async ({
      page
    }) => {
      const overlay = await reopenWithExamples(page)
      const { form, page: row } = await readFormOf(
        page,
        overlay,
        'arrival-status'
      )
      takePage({
        setId: SET_ID,
        form,
        page: row,
        heading: DESIGNER_HEADING
      })

      for (const pin of [OLDER_PIN, startingPin]) {
        await moveTo(page, pin)
        const moved = await reopenWithExamples(page)
        const notificationPath = await notificationWhereRealPageRenders(
          page,
          moved,
          row.slug
        )
        await page.goto(`${notificationPath}/${row.slug}`)
        await expect(page.locator('h1').first()).toHaveText(DESIGNER_HEADING)
      }
    })
  })
})
