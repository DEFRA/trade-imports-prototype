import { afterEach, describe, expect, it } from 'vitest'
import { load } from 'cheerio'

import {
  loadableJourney,
  realChangesData,
  trackTempDirs,
  writeContentFolder,
  writeRealChangesReport,
  writeSnapshotRecord
} from '../../test-support/content-folder'
import { cleanUp } from '../../test-support/clean-up'
import { startToolsApp } from '../../test-support/tools-app'
import { createToolsRouter } from './tools'

const { tempDir, track, removeAll } = trackTempDirs()
const servers = []

afterEach(() => cleanUp({ removeAll, servers }))

const startToolsPage = ({ report } = {}) => {
  const snapshotsDir = tempDir('snapshots')
  const contentDir = writeContentFolder({ plants: loadableJourney('plants') })
  track(contentDir)
  writeSnapshotRecord(snapshotsDir, 'plants', {
    source: {
      frontend: 'plants',
      commit: 'a'.repeat(40)
    }
  })
  if (report) {
    writeRealChangesReport(snapshotsDir, 'plants', { report })
  }
  return startToolsApp({
    router: createToolsRouter({ snapshotsDir, contentDir }),
    layoutDir: tempDir('layout'),
    servers
  })
}

const journeyPageOf = async (origin) =>
  load(await (await fetch(`${origin}/tools/journeys/plants`)).text())

describe('the behind line on a journey tools page', () => {
  it('says how many commits behind the branch the report found, when it was worked out and against which commit', async () => {
    const origin = await startToolsPage({
      report: realChangesData({
        behind: 2,
        branch: 'main',
        tipCommit: 'b'.repeat(40)
      })
    })

    const $ = await journeyPageOf(origin)

    expect($('#snapshot-behind').text()).toBe(
      '2 commits behind the main branch, worked out 2026-12-16T12:00:00.000Z against commit bbbbbbb.'
    )
    expect($('#real-changes-page-link').attr('href')).toBe(
      '/tools/journeys/plants/real-changes'
    )
  })

  it('says it has not been worked out for a journey with no report', async () => {
    const origin = await startToolsPage()

    const $ = await journeyPageOf(origin)

    expect($('#snapshot-behind').text()).toBe(
      'How far behind the frontend it is has not been worked out yet.'
    )
  })
})

describe('the caption of a sample state card on the screen wall', () => {
  const contentPage = (heading) => `---\ntype: content\n---\n\n# ${heading}\n`
  const statesJourney = {
    yaml: `id: states
name: states
start: start
pages:
  - id: start
    next:
      - when: { key: kind, equals: business }
        goto: business-address
      - when: { key: kind, equals: individual }
        goto: individual-address
      - goto: elsewhere
  - id: business-address
    next: review
  - id: individual-address
    next: review
  - id: elsewhere
  - id: review
    preview:
      variants:
        - id: business
          label: A business
          data: { kind: business }
        - id: individual
          label: An individual
          data: { kind: individual }
`,
    pages: Object.fromEntries(
      [
        'start',
        'business-address',
        'individual-address',
        'elsewhere',
        'review'
      ].map((id) => [id, contentPage(id)])
    )
  }

  it('names the page each state arrives from', async () => {
    const contentDir = writeContentFolder({ states: statesJourney })
    track(contentDir)
    const origin = await startToolsApp({
      router: createToolsRouter({
        snapshotsDir: tempDir('snapshots'),
        contentDir
      }),
      layoutDir: tempDir('layout'),
      servers
    })

    const $ = load(
      await (await fetch(`${origin}/tools/journeys/states`)).text()
    )

    const captions = $('.wall-card--variant')
      .map((_, card) => [
        [
          $(card).find('.wall-card__type').text().trim(),
          $(card).find('.wall-card__via').text().trim()
        ]
      ])
      .get()
    expect(captions).toEqual([
      ['· A business', '↳ From business-address'],
      ['· An individual', '↳ From individual-address']
    ])
  })
})
