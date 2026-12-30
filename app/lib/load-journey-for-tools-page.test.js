import { afterEach, describe, expect, it, vi } from 'vitest'
import { load } from 'cheerio'

import { express } from '../../test-support/kit-dependencies'
import {
  brokenJourney,
  loadableJourney,
  trackTempDirs,
  writeContentFolder
} from '../../test-support/content-folder'
import { cleanUp } from '../../test-support/clean-up'
import {
  expectJourneyLoadRefused,
  recordWarnings,
  startToolsApp
} from '../../test-support/tools-app'
import { loadJourneyForToolsPage } from './load-journey-for-tools-page'

const { tempDir, track, removeAll } = trackTempDirs()
const servers = []

const startApp = () => {
  const contentDir = writeContentFolder({
    plants: loadableJourney('plants'),
    broken: brokenJourney('broken')
  })
  track(contentDir)
  const router = express.Router()
  router.get('/tools/journeys/:journey', (req, res) => {
    const journey = loadJourneyForToolsPage(req, res, { contentDir })
    if (journey) {
      res.json({ id: journey.id, name: journey.name })
    }
  })
  return startToolsApp({ router, layoutDir: tempDir('layout'), servers })
}

afterEach(() => {
  vi.restoreAllMocks()
  cleanUp({ removeAll, servers })
})

describe('#loadJourneyForToolsPage', () => {
  it('returns the journey and logs nothing when it loads', async () => {
    const warned = recordWarnings(vi)
    const origin = await startApp()

    const response = await fetch(`${origin}/tools/journeys/plants`)

    expect(await response.json()).toEqual({ id: 'plants', name: 'plants' })
    expect(warned).toEqual([])
  })

  it('answers 404 with the journey error page and logs the load error once, then its own refusal, when the journey does not load', async () => {
    const warned = recordWarnings(vi)
    const origin = await startApp()

    const response = await fetch(`${origin}/tools/journeys/broken`)
    const $ = load(await response.text())

    expectJourneyLoadRefused({
      response,
      $,
      warned,
      path: '/tools/journeys/broken',
      journeyId: 'broken'
    })
  })

  it('answers 404 with the no such journey page for a journey the content folder does not hold', async () => {
    recordWarnings(vi)
    const origin = await startApp()

    const response = await fetch(`${origin}/tools/journeys/missing`)
    const $ = load(await response.text())

    expect(response.status).toBe(404)
    expect($('h1').text()).toBe('No journey called "missing"')
  })
})
