const { execFileSync } = require('child_process')
const os = require('os')
const path = require('path')
const { runCheckoutSpec } = require('../../test-support/checkout-playwright')
const { CACHE_ROOT } = require('../../app/lib/real-journeys/checkout')
const {
  folderNames,
  OVERLAYS_DIR
} = require('../../app/lib/real-journeys/manifest')
const {
  RECORD_ENV,
  recordFileIn,
  runningOverlays: runningOverlaysIn
} = require('../../app/lib/real-journeys/runtime-record')
const { seederFileOf } = require('../../app/lib/real-journeys/seeding')

const overlaySetIds = () => folderNames(OVERLAYS_DIR)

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

const signInToOverlay = async (page, overlay) => {
  await givePassword(page)
  await page.goto(overlay.setBase)
  await page.goto('/auth/stub-sign-in')
}

const runCheckoutSpecThroughLightTool = async ({
  page,
  overlay,
  specFile,
  titleFilter
}) => {
  await givePassword(page)
  await page.goto(overlay.setBase)
  const storageState = path.join(
    os.tmpdir(),
    `participant-${overlay.id}-${process.pid}.json`
  )
  await page.context().storageState({ path: storageState })
  return runCheckoutSpec({
    checkoutDir: overlay.checkoutDir,
    nodeBin: overlay.nodeBin,
    cacheRoot: CACHE_ROOT,
    configFile: path.join(__dirname, 'checkout.playwright.config.js'),
    specFile,
    titleFilter,
    env: {
      LIGHT_TOOL_URL: new URL(page.url()).origin,
      LIGHT_TOOL_STORAGE_STATE: storageState
    }
  })
}

module.exports = {
  runCheckoutSpecThroughLightTool,
  overlaySetIds,
  seedableSetIds,
  runningOverlays,
  overlayOf,
  seedShapeCount,
  givePassword,
  signInToOverlay
}
