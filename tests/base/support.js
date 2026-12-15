const { execFileSync } = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { runCheckoutSpec } = require('../../test-support/checkout-playwright')
const { CACHE_ROOT } = require('../../app/lib/real-journeys/checkout')
const {
  folderNames,
  MANIFEST_FILE
} = require('../../app/lib/real-journeys/manifest')
const {
  RECORD_ENV,
  recordFileIn,
  runningOverlays: runningOverlaysIn
} = require('../../app/lib/real-journeys/runtime-record')
const { seederFileOf } = require('../../app/lib/real-journeys/seeding')
const { BASE_OVERLAYS_DIR } = require('./overlays-copy')
const { readForm } = require('../../app/lib/real-journeys/real-page')

const PLACEHOLDER = 'PLACEHOLDER-VALUE'

const mandatory = ({ name, controls }) => ({
  name,
  mandatory: true,
  gateRead: false,
  controls
})

const overlaySetIds = () => folderNames(BASE_OVERLAYS_DIR)

const runningOverlays = () =>
  runningOverlaysIn({ [RECORD_ENV]: recordFileIn(CACHE_ROOT) })

const seedableSetIds = () =>
  runningOverlays()
    .filter((overlay) => overlay.seeds)
    .map((overlay) => overlay.set)

const overlayOf = (setId) =>
  runningOverlays().find((overlay) => overlay.set === setId)

const seedShapeCount = (overlay) =>
  Number(
    execFileSync(
      overlay.nodeBin,
      [path.join(__dirname, 'count-seed-shapes.mjs'), seederFileOf(overlay)],
      { cwd: overlay.checkoutDir, encoding: 'utf8' }
    )
  )

const givePassword = async (page) => {
  await page.goto('/manage-prototype/password')
  await page.getByLabel('Password').fill(process.env.PROTOTYPE_TEST_PASSWORD)
  await page.getByRole('button', { name: 'Continue' }).click()
}

const saveParticipantState = async (
  page,
  name,
  { folder = os.tmpdir(), visiting } = {}
) => {
  await givePassword(page)
  if (visiting) {
    await page.goto(visiting)
  }
  const storageState = path.join(folder, `${name}-${process.pid}.json`)
  await page.context().storageState({ path: storageState })
  return storageState
}

const signInToOverlay = async (page, overlay) => {
  await givePassword(page)
  await page.goto(overlay.setBase)
  await page.goto('/auth/stub-sign-in')
}

const runCheckoutSpecThroughLightTool = async ({
  page,
  overlay,
  specFile,
  titleFilter,
  configFile = path.join(__dirname, 'checkout.playwright.config.js')
}) => {
  const storageState = await saveParticipantState(
    page,
    `participant-${overlay.id}`,
    { visiting: overlay.setBase }
  )
  return runCheckoutSpec({
    checkoutDir: overlay.checkoutDir,
    nodeBin: overlay.nodeBin,
    cacheRoot: CACHE_ROOT,
    configFile,
    specFile,
    titleFilter,
    env: {
      LIGHT_TOOL_URL: new URL(page.url()).origin,
      LIGHT_TOOL_STORAGE_STATE: storageState
    }
  })
}

const STORY_TIMEOUT_MS = 20 * 60 * 1000

const startNotificationAfterSignIn = async (page, overlay) => {
  await signInToOverlay(page, overlay)
  return { notificationPath: await startNotification(page, overlay), overlay }
}

const overlayServices = ({ page, overlay, checkoutConfigFile }) => ({
  runSmoke: ({ specFile }) =>
    runCheckoutSpecThroughLightTool({
      page,
      overlay,
      specFile,
      configFile: checkoutConfigFile
    }),
  openNotification: () => startNotificationAfterSignIn(page, overlay)
})

const crumbIn = (html) => /name="csrf-token" content="([^"]+)"/.exec(html)?.[1]

const loopbackCookieHeader = async (page) =>
  (await page.context().cookies())
    .map(({ name, value }) => `${name}=${value}`)
    .join('; ')

const startNotification = async (page, overlay) => {
  const dashboard = await (await page.request.get(overlay.setBase)).text()
  const created = await page.request.post(`${overlay.setBase}/notifications`, {
    form: { crumb: crumbIn(dashboard) },
    maxRedirects: 0
  })
  const { pathname } = new URL(created.headers().location, 'http://x')
  return /^(.*\/notifications\/[^/]+)/.exec(pathname)[1]
}

const realGet = async (page, overlay, requestPath) =>
  fetch(`http://127.0.0.1:${overlay.port}${requestPath}`, {
    redirect: 'manual',
    headers: { cookie: await loopbackCookieHeader(page) }
  })

const concurrencyTokenFieldOf = (html) => {
  const token = /name="concurrencyToken" value="([^"]*)"/.exec(html)?.[1]
  return token === undefined ? {} : { concurrencyToken: token }
}

const realPost = async (page, overlay, requestPath, fields) => {
  const cookie = await loopbackCookieHeader(page)
  const html = await (await realGet(page, overlay, requestPath)).text()
  const body = new URLSearchParams({
    crumb: /crumb=([^;]+)/.exec(cookie)?.[1] ?? crumbIn(html),
    ...concurrencyTokenFieldOf(html),
    ...fields
  })
  return fetch(`http://127.0.0.1:${overlay.port}${requestPath}`, {
    method: 'POST',
    redirect: 'manual',
    headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body
  })
}

const addExamples = async (page, overlay) => {
  await page.goto(`/tools/real-journeys/${overlay.id}`)
  await page.getByRole('button', { name: /Add examples/ }).click()
}

const notificationPaths = async (page, overlay) => {
  const dashboard = await (await page.request.get(overlay.setBase)).text()
  return [
    ...new Set(
      [
        ...dashboard.matchAll(
          new RegExp(`${overlay.setBase}/notifications/([^/"]+)/delete`, 'g')
        )
      ].map((match) => `${overlay.setBase}/notifications/${match[1]}`)
    )
  ]
}

const draftPagesOf = async (page, overlay, slug) => {
  const pages = []
  for (const notificationPath of await notificationPaths(page, overlay)) {
    const response = await realGet(page, overlay, `${notificationPath}/${slug}`)
    const html = await response.text()
    if (response.status === 200 && !/Submitted/.test(html)) {
      pages.push({ notificationPath, html })
    }
  }
  return pages
}

const seededPageOf = async (page, overlay, slug, minimumFields) => {
  for (const { notificationPath, html } of await draftPagesOf(
    page,
    overlay,
    slug
  )) {
    const form = readForm(html)
    if (form.fields.length >= minimumFields) {
      return { notificationPath, form }
    }
  }
  throw new Error(`No draft notification renders ${slug}`)
}

const notificationWhereRealPageRenders = async (page, overlay, slug) =>
  (await seededPageOf(page, overlay, slug, 0)).notificationPath

const readFormOf = async (
  page,
  overlay,
  pageId,
  { minimumFields = 0 } = {}
) => {
  const { page: row } = await (
    await page.request.get(
      `/tools/real-journeys/${overlay.id}/pages/${pageId}/form.json`
    )
  ).json()
  const { notificationPath, form } = await seededPageOf(
    page,
    overlay,
    row.slug,
    minimumFields
  )
  return { form, page: row, notificationPath }
}

const pageWithHtml = async (page, html) => {
  const copy = await page.context().newPage()
  await copy.setContent(html)
  return copy
}

const realPageCopy = async (page, overlay, requestPath) =>
  pageWithHtml(page, await (await realGet(page, overlay, requestPath)).text())

const summaryRowsOf = (page) =>
  page
    .locator('.govuk-summary-list__row')
    .evaluateAll((rows) =>
      rows.map((row) => [
        row.querySelector('.govuk-summary-list__key')?.textContent.trim(),
        row.querySelector('.govuk-summary-list__value')?.textContent.trim()
      ])
    )

const checkAnswerRowsOf = async (page, overlay, requestPath) =>
  summaryRowsOf(await realPageCopy(page, overlay, requestPath))

const continueButton = (page) =>
  page.getByRole('button', { name: /Continue|Save|Submit/ }).first()

const draftNotificationPaths = async (page, overlay, slug) =>
  (await draftPagesOf(page, overlay, slug)).map(
    ({ notificationPath }) => notificationPath
  )

const collapsedTextOf = (locator) =>
  locator.evaluateAll((elements) =>
    elements
      .map((element) => element.textContent.replace(/\s+/g, ' ').trim())
      .join(' | ')
  )

const manifestFileOf = (overlayId) =>
  path.join(BASE_OVERLAYS_DIR, overlayId, MANIFEST_FILE)

const manifestPinOf = (overlayId) =>
  JSON.parse(fs.readFileSync(manifestFileOf(overlayId), 'utf8')).pin

const writeManifestPin = (overlayId, pin) => {
  if (!/^[0-9a-f]{40}$/.test(pin ?? '')) {
    throw new Error(
      `Cannot write ${overlayId}'s pin: ${pin} is not a 40-character commit`
    )
  }
  const manifest = JSON.parse(
    fs.readFileSync(manifestFileOf(overlayId), 'utf8')
  )
  fs.writeFileSync(
    manifestFileOf(overlayId),
    `${JSON.stringify({ ...manifest, pin }, null, 2)}\n`
  )
}

const statusOf = async (page, overlayId) =>
  (
    await page.request.get(`/tools/real-journeys/${overlayId}/status.json`)
  ).json()

const MOVE_DEADLINE_MS = 15 * 60 * 1000
const MOVE_POLL_MS = 500

const waitUntilRunning = async (page, overlayId, pin) => {
  const deadline = Date.now() + MOVE_DEADLINE_MS
  while (Date.now() < deadline) {
    const status = await statusOf(page, overlayId)
    if (status.move?.failure) {
      throw new Error(
        `Moving ${overlayId} to ${pin} failed: ${status.move.failure}`
      )
    }
    if (status.pin === pin && !status.move) {
      return status
    }
    await new Promise((resolve) => setTimeout(resolve, MOVE_POLL_MS))
  }
  throw new Error(`${overlayId} did not run ${pin} in time`)
}

const copyLeafOf = ({ overlay, featureFolder, key }) => {
  const file = path.join(
    overlay.checkoutDir,
    'src/server/app/sets',
    overlay.set,
    'journeys/linear/features',
    featureFolder,
    'copy/copy.en.js'
  )
  const [, leaf] = new RegExp(`^\\s+${key}: '([^']*)'`, 'm').exec(
    fs.readFileSync(file, 'utf8')
  )
  return leaf
}

const servedInventoryOf = async (page, overlay) =>
  (
    await page.request.get(`/tools/real-journeys/${overlay.id}/inventory.json`)
  ).json()

const openLedger = (page, overlay) =>
  page.goto(`/tools/real-journeys/${overlay.id}/ledger`)

module.exports = {
  PLACEHOLDER,
  mandatory,
  manifestPinOf,
  writeManifestPin,
  waitUntilRunning,
  copyLeafOf,
  servedInventoryOf,
  openLedger,
  runCheckoutSpecThroughLightTool,
  STORY_TIMEOUT_MS,
  overlayServices,
  overlaySetIds,
  seedableSetIds,
  runningOverlays,
  overlayOf,
  seedShapeCount,
  givePassword,
  saveParticipantState,
  signInToOverlay,
  crumbIn,
  startNotification,
  realGet,
  realPost,
  addExamples,
  notificationWhereRealPageRenders,
  readFormOf,
  pageWithHtml,
  realPageCopy,
  summaryRowsOf,
  checkAnswerRowsOf,
  continueButton,
  draftNotificationPaths,
  collapsedTextOf
}
