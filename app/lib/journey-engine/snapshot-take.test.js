import { afterEach, describe, expect, it } from 'vitest'

const fs = require('fs')
const path = require('path')
const {
  startKitLikeApp,
  browserAt
} = require('../../../test-support/kit-session-app')
const {
  trackTempDirs,
  writeContentFolder,
  journeyAroundPage
} = require('../../../test-support/content-folder')
const { viewEngine } = require('../../../test-support/view-engine')
const { loadJourney } = require('./loader')
const { dispatch } = require('./router')

const JOURNEY_ID = 'snapshot-contract'
const PAGE_PATH = `/${JOURNEY_ID}/under-test`
const { tempDir, removeAll } = trackTempDirs()
const closers = []

const pageFile = `---
type: custom
text:
  title: Your consignment
button: Continue
---

# Your consignment
`

const takenJourney = journeyAroundPage(JOURNEY_ID, {
  entry: [
    'type: custom',
    `template: ${JOURNEY_ID}/under-test`,
    'links: []',
    'preview:',
    '  data:',
    '    sampleView:',
    '      value1: Seed potatoes'
  ],
  markdown: pageFile
})

const writeTakenApp = () => {
  const appDir = tempDir('app')
  const libDir = path.join(appDir, 'lib')
  fs.mkdirSync(path.join(libDir, 'snapshot-journeys'), { recursive: true })
  fs.copyFileSync(
    path.join(__dirname, '../snapshot-journeys/sample-view-hook.js'),
    path.join(libDir, 'snapshot-journeys/sample-view-hook.js')
  )
  fs.mkdirSync(path.join(libDir, JOURNEY_ID), { recursive: true })
  fs.writeFileSync(
    path.join(libDir, JOURNEY_ID, 'hooks.js'),
    "module.exports = require('../snapshot-journeys/sample-view-hook')\n"
  )
  const viewsDir = path.join(appDir, 'views')
  fs.mkdirSync(path.join(viewsDir, JOURNEY_ID), { recursive: true })
  fs.writeFileSync(
    path.join(viewsDir, JOURNEY_ID, 'under-test.html'),
    '<h1>{{ content.text.title }}</h1><p>{{ data.sampleView.value1 }}</p>'
  )
  return { libDir, viewsDir }
}

const startTakenJourney = async () => {
  const contentDir = writeContentFolder({ [JOURNEY_ID]: takenJourney })
  const { libDir, viewsDir } = writeTakenApp()
  const hooks = require(path.join(libDir, JOURNEY_ID, 'hooks.js'))
  const environment = viewEngine({ layoutDir: viewsDir })
  const journey = loadJourney(JOURNEY_ID, { contentDir })
  const app = await startKitLikeApp({
    mount(kit) {
      kit.use((req, res, next) => {
        res.render = (view, model) =>
          res.type('html').send(environment.render(`${view}.html`, model))
        next()
      })
      kit.use(journey.basePath, (req, res, next) =>
        dispatch(journey, journey.basePath, hooks, req, res, next)
      )
    }
  })
  closers.push(app.close)
  return browserAt(app.origin)
}

afterEach(async () => {
  await Promise.all(closers.splice(0).map((close) => close()))
  removeAll()
})

describe('a journey written as the take writes it', () => {
  it('shows the page file text and the sample view data when previewed', async () => {
    const browser = await startTakenJourney()

    const html = await (await browser.get(`${PAGE_PATH}?preview=1`)).text()

    expect(html).toBe('<h1>Your consignment</h1><p>Seed potatoes</p>')
  })

  it('shows the page file text and the sample view data on a live visit', async () => {
    const browser = await startTakenJourney()

    const html = await (await browser.get(PAGE_PATH)).text()

    expect(html).toBe('<h1>Your consignment</h1><p>Seed potatoes</p>')
  })
})
