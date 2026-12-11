const fs = require('fs')
const path = require('path')
const { test, expect } = require('@playwright/test')
const { overlayOf, signInToOverlay } = require('./support')

const HAPPY_PATH =
  'src/server/app/sets/high-risk-plants/journeys/linear/flow/fixtures/happy-path.json'

const crumbIn = (html) => /name="csrf-token" content="([^"]+)"/.exec(html)?.[1]

const firstStepOfHappyPath = (overlay) => {
  const [firstShape] = Object.values(
    JSON.parse(fs.readFileSync(path.join(overlay.checkoutDir, HAPPY_PATH)))
  )
  return firstShape.steps[0]
}

const startNotification = async (page, overlay) => {
  const dashboard = await (await page.request.get(overlay.setBase)).text()
  const created = await page.request.post(`${overlay.setBase}/notifications`, {
    form: { crumb: crumbIn(dashboard) },
    maxRedirects: 0
  })
  return created.headers().location
}

const postFirstStep = async (page, overlay, fields) => {
  const notification = await startNotification(page, overlay)
  const step = firstStepOfHappyPath(overlay)
  const stepPath = `${notification.replace(/\/$/, '')}/${step.slug}`
  const stepPage = await (await page.request.get(stepPath)).text()
  return page.request.post(stepPath, {
    form: { crumb: crumbIn(stepPage), ...fields(step) },
    maxRedirects: 0
  })
}

test.describe('pass-through to the real plants frontend', () => {
  test.beforeEach(async ({ page }) => {
    await signInToOverlay(page, overlayOf('high-risk-plants'))
  })

  test('answers the real health check at the root', async ({ page }) => {
    const response = await page.request.get('/health')

    expect(response.status()).toBe(200)
    expect(await response.json()).toEqual({ message: 'success' })
  })

  test('serves every asset the real dashboard names, the Kit assets included', async ({
    page
  }) => {
    const overlay = overlayOf('high-risk-plants')
    const dashboard = await (await page.request.get(overlay.setBase)).text()
    const assets = [
      ...dashboard.matchAll(/(?:href|src)="(\/public\/[^"]+)"/g)
    ].map((match) => match[1])

    expect(assets.length).toBeGreaterThan(0)
    for (const asset of assets) {
      expect((await page.request.get(asset)).status(), asset).toBe(200)
    }
  })

  test('still serves a prototype asset under /public from the Kit', async ({
    page
  }) => {
    const response = await page.request.get(
      '/public/javascripts/tools/flow-diagram.js'
    )

    expect(response.status()).toBe(200)
    expect(await response.text()).toContain('Journey flow diagram')
  })

  test('comes back as the real 400 page when a real form post is refused', async ({
    page
  }) => {
    const refused = await postFirstStep(
      page,
      overlayOf('high-risk-plants'),
      () => ({})
    )

    expect(refused.status()).toBe(400)
  })

  test('comes back as a redirect to the next real page carrying from when the answer is good', async ({
    page
  }) => {
    const accepted = await postFirstStep(
      page,
      overlayOf('high-risk-plants'),
      (step) => step.fields
    )

    expect(accepted.status()).toBe(302)
    expect(accepted.headers().location).toContain('from=')
  })
})
