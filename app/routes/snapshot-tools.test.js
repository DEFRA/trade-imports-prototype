import fs from 'fs'
import path from 'path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { load } from 'cheerio'

import {
  brokenJourney,
  loadableJourney,
  moveReportData,
  realChangesData,
  realChangesPage,
  reportedPage,
  trackTempDirs,
  writeContentFolder,
  writeMoveReport,
  writeRealChangesReport,
  writeSnapshotRecord
} from '../../test-support/content-folder'
import { cleanUp } from '../../test-support/clean-up'
import { standInTim } from '../../test-support/stand-in-tim'
import {
  expectJourneyLoadRefused,
  recordWarnings,
  startToolsApp
} from '../../test-support/tools-app'
import { loadJourney } from '../lib/journey-engine'
import { previewAddressOf } from '../lib/journey-engine/flow'
import { createSnapshotToolsRouter } from './snapshot-tools'
import {
  moveReportPictureUrl,
  realChangesPictureUrl,
  snapshotPictureUrl
} from '../lib/journey-engine/snapshot-record'

const { tempDir, track, removeAll } = trackTempDirs()
const servers = []
const restorePaths = []

const startApp = (options) =>
  startToolsApp({
    router: createSnapshotToolsRouter(options),
    layoutDir: tempDir('layout'),
    servers
  })

const timAnswering = ({ argv, result }) =>
  [
    `if [ "$*" = "prototype ${argv} --json" ]; then`,
    `  echo '${JSON.stringify({ ok: true, result })}'`,
    'else',
    `  echo '{"ok":false,"errors":[{"message":"tim was asked: '"$*"'"}]}'`,
    '  exit 2',
    'fi'
  ].join('\n')

const timRefusing = (message) =>
  `echo '${JSON.stringify({ ok: false, errors: [{ message }] })}'\nexit 2`

const putTim = (script) => restorePaths.push(standInTim({ tempDir, script }))

const post = (origin, fields) =>
  fetch(`${origin}/tools/snapshot`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(fields)
  })

const postForm = (url, fields = {}) =>
  fetch(url, {
    method: 'POST',
    redirect: 'manual',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(fields)
  })

afterEach(() => {
  restorePaths.splice(0).forEach((restore) => restore())
  vi.restoreAllMocks()
  cleanUp({ removeAll, servers })
})

describe('the snapshot tools page', () => {
  it('offers a form for each real journey', async () => {
    const origin = await startApp({
      isOffered: () => true,
      journeyIds: ['plants', 'animals']
    })

    const body = await (await fetch(`${origin}/tools/snapshot`)).text()

    expect(body).toContain('Take a snapshot of plants')
    expect(body).toContain('Take a snapshot of animals')
  })

  it('asks for a commit hash and says an empty one takes the latest on the journey branch', async () => {
    const origin = await startApp({ journeyIds: ['plants'] })

    const body = await (await fetch(`${origin}/tools/snapshot`)).text()

    expect(load(body)('#commit-plants-hint').text().trim()).toBe(
      "A commit hash. Leave empty to take the latest on the journey's branch."
    )
  })

  describe('where the tools are offered', () => {
    const originalNodeEnv = process.env.NODE_ENV

    afterEach(() => {
      process.env.NODE_ENV = originalNodeEnv
    })

    it('is not there in production', async () => {
      process.env.NODE_ENV = 'production'
      recordWarnings(vi)
      const origin = await startApp({ journeyIds: ['plants'] })

      const shown = await fetch(`${origin}/tools/snapshot`)
      const taken = await post(origin, { journey: 'plants' })

      expect(shown.status).toBe(404)
      expect(taken.status).toBe(404)
    })

    it('is there in development', async () => {
      process.env.NODE_ENV = 'development'
      const origin = await startApp({ journeyIds: ['plants'] })

      const shown = await fetch(`${origin}/tools/snapshot`)

      expect(shown.status).toBe(200)
      expect(await shown.text()).toContain('Take a snapshot of plants')
    })
  })

  it('asks for the snapshot with the journey and the commit and says how many pages it wrote', async () => {
    putTim(
      timAnswering({
        argv: 'snapshot plants --at abc1234',
        result: { journey: 'plants', commit: 'abc1234', pages: [{}, {}] }
      })
    )
    const origin = await startApp({
      isOffered: () => true,
      journeyIds: ['plants']
    })

    const response = await post(origin, {
      journey: 'plants',
      commit: ' abc1234 '
    })

    expect(await response.text()).toContain('2 pages written')
  })

  it('shows what tim said when the snapshot is refused', async () => {
    putTim(timRefusing('plants already exists.'))
    recordWarnings(vi)
    const origin = await startApp({
      isOffered: () => true,
      journeyIds: ['plants']
    })

    const response = await post(origin, { journey: 'plants', commit: '' })

    expect(await response.text()).toContain('plants already exists.')
  })

  it('refuses a journey that is not a real one without asking tim', async () => {
    putTim(
      timAnswering({
        argv: 'snapshot juggling',
        result: { journey: 'juggling', commit: 'abc1234', pages: [{}] }
      })
    )
    const origin = await startApp({
      isOffered: () => true,
      journeyIds: ['plants']
    })

    const response = await post(origin, { journey: 'juggling', commit: '' })

    expect(response.status).toBe(400)
    expect(await response.text()).toContain(
      'juggling is not a real journey a snapshot can be taken of.'
    )
  })
})

describe('copying a journey and working out what is not built yet', () => {
  const startAppHoldingRecord = (options = {}) => {
    const snapshotsDir = tempDir('snapshots')
    writeSnapshotRecord(snapshotsDir, 'plants', {
      source: { frontend: 'plants', commit: 'a'.repeat(40) }
    })
    return startApp({ isOffered: () => true, snapshotsDir, ...options })
  }

  it('asks tim to copy the journey under the name given and says where the copy is', async () => {
    putTim(
      timAnswering({
        argv: 'copy plants plants-trial',
        result: {
          journey: 'plants',
          name: 'plants-trial',
          address: '/plants-trial'
        }
      })
    )
    const origin = await startAppHoldingRecord()

    const response = await postForm(`${origin}/tools/journeys/plants/copy`, {
      name: ' plants-trial '
    })

    expect(await response.text()).toContain('plants copied to plants-trial')
  })

  it('shows what tim said when the copy is refused', async () => {
    putTim(timRefusing('plants-trial already exists.'))
    recordWarnings(vi)
    const origin = await startAppHoldingRecord()

    const response = await postForm(`${origin}/tools/journeys/plants/copy`, {
      name: 'plants-trial'
    })

    expect(await response.text()).toContain('plants-trial already exists.')
  })

  it('refuses a journey with no record without asking tim, and logs it', async () => {
    putTim(
      timAnswering({
        argv: 'copy juggling juggling-trial',
        result: {
          journey: 'juggling',
          name: 'juggling-trial',
          address: '/juggling-trial'
        }
      })
    )
    const warned = recordWarnings(vi)
    const origin = await startAppHoldingRecord()

    const response = await postForm(`${origin}/tools/journeys/juggling/copy`, {
      name: 'juggling-trial'
    })

    expect(response.status).toBe(404)
    expect(await response.text()).toContain(
      'juggling has no record of a real source.'
    )
    expect(warned).toEqual([
      [
        'Refused a request on /tools/journeys/juggling/copy: journey juggling has no record'
      ]
    ])
  })

  it('asks tim to work out the list and sends the person to it', async () => {
    putTim(timAnswering({ argv: 'not-built-yet plants', result: {} }))
    const origin = await startAppHoldingRecord()

    const response = await postForm(
      `${origin}/tools/journeys/plants/not-built-yet`
    )

    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe(
      '/tools/journeys/plants#not-built-yet'
    )
  })

  it('shows what tim said when working out the list is refused, with no redirect', async () => {
    putTim(timRefusing('The recorded commit is not in the clone.'))
    recordWarnings(vi)
    const origin = await startAppHoldingRecord()

    const response = await postForm(
      `${origin}/tools/journeys/plants/not-built-yet`
    )

    expect(response.status).toBe(200)
    expect(response.headers.get('location')).toBe(null)
    expect(await response.text()).toContain(
      'The recorded commit is not in the clone.'
    )
  })

  it('is not there where the tools are not offered, and logs the path', async () => {
    const snapshotsDir = tempDir('snapshots')
    writeSnapshotRecord(snapshotsDir, 'plants', {})
    const warned = recordWarnings(vi)
    const origin = await startApp({ isOffered: () => false, snapshotsDir })

    const response = await postForm(`${origin}/tools/journeys/plants/copy`, {
      name: 'x'
    })

    expect(response.status).toBe(404)
    expect(warned).toEqual([
      [
        'Refused a request on /tools/journeys/plants/copy: the snapshot tools are not offered here'
      ]
    ])
  })
})

describe('the pictures of a snapshot journey', () => {
  const PICTURE_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x01])

  const startAppHoldingPicture = () => {
    const snapshotsDir = tempDir('snapshots')
    const journeyDir = writeSnapshotRecord(
      snapshotsDir,
      'plants',
      {},
      {
        withPicturesFolder: true
      }
    )
    fs.writeFileSync(
      path.join(journeyDir, 'pictures', 'origin-1.jpeg'),
      PICTURE_BYTES
    )
    return startApp({ isOffered: () => false, snapshotsDir })
  }

  it('serves a recorded picture at the address the card shows, where the snapshot tools are not offered', async () => {
    const origin = await startAppHoldingPicture()

    const response = await fetch(
      `${origin}${snapshotPictureUrl({ journeyId: 'plants', fileName: 'origin-1.jpeg' })}`
    )

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('image/jpeg')
    expect(Buffer.from(await response.arrayBuffer())).toEqual(PICTURE_BYTES)
  })

  it('answers 404 for a name that leaves the pictures folder and for a picture that is not there', async () => {
    const origin = await startAppHoldingPicture()

    const statuses = await Promise.all(
      [
        '/snapshot-pictures/plants/..%2Fsnapshot.json',
        '/snapshot-pictures/plants/origin-2.jpeg'
      ].map(async (url) => (await fetch(`${origin}${url}`)).status)
    )

    expect(statuses).toEqual([404, 404])
  })

  it('logs one line naming the journey and file for a picture it refuses, and answers 404', async () => {
    const origin = await startAppHoldingPicture()
    const warned = recordWarnings(vi)

    const refused = await fetch(
      `${origin}/snapshot-pictures/plants/..%2Fsnapshot.json`
    )
    const missing = await fetch(
      `${origin}/snapshot-pictures/plants/origin-2.jpeg`
    )

    expect([refused.status, missing.status]).toEqual([404, 404])
    expect(warned).toEqual([
      [
        { journeyId: 'plants', fileName: '../snapshot.json' },
        'Refused snapshot picture: not a plain name or not there'
      ],
      [
        { journeyId: 'plants', fileName: 'origin-2.jpeg' },
        'Refused snapshot picture: not a plain name or not there'
      ]
    ])
  })
})

describe('the move page of a journey', () => {
  const OLD_PICTURE_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x01])
  const NEW_PICTURE_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x02])
  const NEWER_REPORT_ID = '2026-12-16-0000000-1111111'
  const OLDER_REPORT_ID = '2026-12-16-2222222-3333333'
  const clash = {
    where: 'heading',
    kind: 'bothChanged',
    words: 'Both of you changed the heading of choice.',
    takeTheirsCommand: 'tim prototype take-theirs plants heading --page choice'
  }

  let contentDir

  const designerPageAddressOf = (pageId) =>
    previewAddressOf(loadJourney('plants', { contentDir }).byId.get(pageId), {
      embed: true
    })

  const startMoveApp = ({
    isOffered = () => true,
    withReports = true
  } = {}) => {
    const snapshotsDir = tempDir('snapshots')
    contentDir = writeContentFolder({
      plants: loadableJourney('plants'),
      broken: brokenJourney('broken')
    })
    track(contentDir)
    ;['plants', 'broken'].forEach((journeyId) =>
      writeSnapshotRecord(snapshotsDir, journeyId, {
        source: { frontend: 'plants', commit: 'a'.repeat(40) }
      })
    )
    if (withReports) {
      writeMoveReport(snapshotsDir, 'plants', NEWER_REPORT_ID, {
        report: moveReportData({
          from: '0'.repeat(40),
          to: '1'.repeat(40),
          movedAt: '2026-12-16T18:00:00.000Z',
          pagesSummary:
            '2 took the new page, 0 stayed as you left them, 0 merged, 0 added, 0 removed, 3 unchanged.',
          notBuiltYetSummary: '1 not built yet, 4 built, 0 built differently.',
          journeyClashes: [clash],
          pageEntries: [
            reportedPage('choice', {
              oldPicture: 'old-choice-page.jpeg',
              newPicture: 'new-choice-page.jpeg',
              clashes: [clash]
            }),
            reportedPage('removed-page')
          ]
        }),
        pictures: {
          'old-choice-page.jpeg': OLD_PICTURE_BYTES,
          'new-choice-page.jpeg': NEW_PICTURE_BYTES
        }
      })
      writeMoveReport(snapshotsDir, 'plants', OLDER_REPORT_ID, {
        report: moveReportData({
          from: '2'.repeat(40),
          to: '3'.repeat(40),
          movedAt: '2026-12-16T09:00:00.000Z'
        })
      })
    }
    return startApp({ isOffered, snapshotsDir, contentDir })
  }

  const pageOf = async (url) => load(await (await fetch(url)).text())

  it('shows the newest report with the old, new and designer pictures of each page, and lists the earlier move', async () => {
    const origin = await startMoveApp()

    const response = await fetch(`${origin}/tools/journeys/plants/move`)
    const $ = load(await response.text())

    expect(response.status).toBe(200)
    expect($('h1').text()).toBe('Move from 0000000 to 1111111')
    expect($('#move-summary').text()).toBe(
      'Moved 2026-12-16T18:00:00.000Z. 2 took the new page, 0 stayed as you left them, 0 merged, 0 added, 0 removed, 3 unchanged. Not built yet: 1 not built yet, 4 built, 0 built differently.'
    )
    expect(
      $('#journey-clashes li')
        .map((_, item) => $(item).text())
        .get()
    ).toEqual([`${clash.words} Take theirs: ${clash.takeTheirsCommand}`])
    expect($('#other-moves').prev('h2').text()).toBe('Other moves')
    const choicePage = $('#page-choice')
    expect(
      choicePage
        .find('img')
        .map((_, img) => $(img).attr('src'))
        .get()
    ).toEqual([
      moveReportPictureUrl({
        journeyId: 'plants',
        reportId: NEWER_REPORT_ID,
        fileName: 'old-choice-page.jpeg'
      }),
      moveReportPictureUrl({
        journeyId: 'plants',
        reportId: NEWER_REPORT_ID,
        fileName: 'new-choice-page.jpeg'
      })
    ])
    expect(
      choicePage
        .find('iframe')
        .map((_, frame) => $(frame).attr('src'))
        .get()
    ).toEqual([designerPageAddressOf('choice')])
    expect(choicePage.text()).toContain('Took the new page.')
    expect(choicePage.text()).toContain(clash.words)
    expect(choicePage.text()).toContain(clash.takeTheirsCommand)
    expect($('#page-removed-page').text()).toContain(
      'plants has no page removed-page.'
    )
    expect($('#page-removed-page iframe')).toHaveLength(0)
    expect(
      $('#other-moves a')
        .map((_, link) => $(link).attr('href'))
        .get()
    ).toEqual([`/tools/journeys/plants/move/${OLDER_REPORT_ID}`])
  })

  it('shows the report a link names and lists the other moves', async () => {
    const origin = await startMoveApp()

    const $ = await pageOf(
      `${origin}/tools/journeys/plants/move/${OLDER_REPORT_ID}`
    )

    expect($('h1').text()).toBe('Move from 2222222 to 3333333')
    expect(
      $('#other-moves a')
        .map((_, link) => $(link).attr('href'))
        .get()
    ).toEqual([`/tools/journeys/plants/move/${NEWER_REPORT_ID}`])
  })

  it('says a journey that has a record and no move has not been moved', async () => {
    const origin = await startMoveApp({ withReports: false })

    const response = await fetch(`${origin}/tools/journeys/plants/move`)
    const $ = load(await response.text())

    expect(response.status).toBe(200)
    expect($('#no-move').text()).toBe(
      'plants has not been moved onto a newer commit of its real frontend.'
    )
  })

  it('answers 404 and logs the journey and the id for a report that is not there or not a plain name', async () => {
    const warned = recordWarnings(vi)
    const origin = await startMoveApp()

    const missing = await fetch(
      `${origin}/tools/journeys/plants/move/2026-12-16-9999999-8888888`
    )
    const notAPlainName = await fetch(
      `${origin}/tools/journeys/plants/move/..%2Fsnapshot.json`
    )

    expect([missing.status, notAPlainName.status]).toEqual([404, 404])
    expect(warned).toEqual([
      [
        'Refused a request on /tools/journeys/plants/move/2026-12-16-9999999-8888888: journey plants has no move report 2026-12-16-9999999-8888888'
      ],
      [
        'Refused a request on /tools/journeys/plants/move/..%2Fsnapshot.json: journey plants has no move report ../snapshot.json'
      ]
    ])
  })

  it('refuses a journey with no record with the record refusal and logs it', async () => {
    const warned = recordWarnings(vi)
    const origin = await startMoveApp()

    const response = await fetch(`${origin}/tools/journeys/juggling/move`)

    expect(response.status).toBe(404)
    expect(await response.text()).toContain(
      'juggling has no record of a real source.'
    )
    expect(warned).toEqual([
      [
        'Refused a request on /tools/journeys/juggling/move: journey juggling has no record'
      ]
    ])
  })

  it('answers the journey error page, logging the load error and then its own refusal, when the journey does not load', async () => {
    const warned = recordWarnings(vi)
    const origin = await startMoveApp()

    const response = await fetch(`${origin}/tools/journeys/broken/move`)
    const $ = load(await response.text())

    expectJourneyLoadRefused({
      response,
      $,
      warned,
      path: '/tools/journeys/broken/move',
      journeyId: 'broken'
    })
  })

  it('serves a report picture where the snapshot tools are not offered', async () => {
    const origin = await startMoveApp({ isOffered: () => false })

    const response = await fetch(
      `${origin}${moveReportPictureUrl({ journeyId: 'plants', reportId: NEWER_REPORT_ID, fileName: 'new-choice-page.jpeg' })}`
    )

    expect(response.status).toBe(200)
    expect(Buffer.from(await response.arrayBuffer())).toEqual(NEW_PICTURE_BYTES)
  })

  it('answers 404 and logs the journey, report and file for a report picture it refuses', async () => {
    const warned = recordWarnings(vi)
    const origin = await startMoveApp()

    const refused = await fetch(
      `${origin}/snapshot-pictures/plants/moves/${NEWER_REPORT_ID}/..%2Freport.json`
    )
    const missing = await fetch(
      `${origin}/snapshot-pictures/plants/moves/${NEWER_REPORT_ID}/old-other-page.jpeg`
    )

    expect([refused.status, missing.status]).toEqual([404, 404])
    expect(warned).toEqual([
      [
        {
          journeyId: 'plants',
          reportId: NEWER_REPORT_ID,
          fileName: '../report.json'
        },
        'Refused move report picture: not a plain name or not there'
      ],
      [
        {
          journeyId: 'plants',
          reportId: NEWER_REPORT_ID,
          fileName: 'old-other-page.jpeg'
        },
        'Refused move report picture: not a plain name or not there'
      ]
    ])
  })
})

describe('the real-changes page of a journey', () => {
  const OLD_PICTURE_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x01])
  const NEW_PICTURE_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x02])
  const changedHeading = {
    kind: 'changed-string',
    where: 'heading',
    from: 'Where from?',
    to: 'Where was it sent from?',
    page: 'choice',
    requirements: []
  }

  const startRealChangesApp = ({
    isOffered = () => true,
    withReport = true
  } = {}) => {
    const snapshotsDir = tempDir('snapshots')
    const contentDir = writeContentFolder({ plants: loadableJourney('plants') })
    track(contentDir)
    writeSnapshotRecord(snapshotsDir, 'plants', {
      source: { frontend: 'plants', commit: 'a'.repeat(40) }
    })
    if (withReport) {
      writeRealChangesReport(snapshotsDir, 'plants', {
        report: realChangesData({
          behind: 2,
          flowChanged: true,
          unchangedPages: 3,
          pages: [
            realChangesPage('choice', {
              items: [changedHeading],
              oldPicture: 'old-choice-page.jpeg',
              newPicture: 'new-choice-page.jpeg'
            }),
            realChangesPage('extra', { change: 'added' })
          ]
        }),
        pictures: {
          'old-choice-page.jpeg': OLD_PICTURE_BYTES,
          'new-choice-page.jpeg': NEW_PICTURE_BYTES
        }
      })
    }
    return startApp({ isOffered, snapshotsDir, contentDir })
  }

  it('shows when it was worked out, both commits, the branch and the count', async () => {
    const origin = await startRealChangesApp()

    const response = await fetch(`${origin}/tools/journeys/plants/real-changes`)
    const $ = load(await response.text())

    expect(response.status).toBe(200)
    expect($('#real-changes-summary').text().replace(/\s+/g, ' ').trim()).toBe(
      'Worked out 2026-12-16T12:00:00.000Z. Recorded at aaaaaaa. The main branch is at bbbbbbb. 2 commits behind the main branch.'
    )
    expect($('#real-changes-flow').text()).toBe(
      'The order of the pages and their branching changed. 2 pages changed, 3 unchanged.'
    )
  })

  it('shows each reported page with its items and the old and new pictures side by side', async () => {
    const origin = await startRealChangesApp()

    const response = await fetch(`${origin}/tools/journeys/plants/real-changes`)
    const $ = load(await response.text())

    expect($('#page-choice li').text().replace(/\s+/g, ' ').trim()).toContain(
      'changed-string, heading: Where from? to Where was it sent from?'
    )
    expect(
      $('#page-choice img')
        .map((_, img) => $(img).attr('src'))
        .get()
    ).toEqual([
      realChangesPictureUrl({
        journeyId: 'plants',
        fileName: 'old-choice-page.jpeg'
      }),
      realChangesPictureUrl({
        journeyId: 'plants',
        fileName: 'new-choice-page.jpeg'
      })
    ])
    expect($('#page-extra p.govuk-body').first().text().trim()).toBe(
      'Added by engineering.'
    )
  })

  it('says it has not been worked out for a recorded journey with no report', async () => {
    const origin = await startRealChangesApp({ withReport: false })

    const response = await fetch(`${origin}/tools/journeys/plants/real-changes`)
    const $ = load(await response.text())

    expect(response.status).toBe(200)
    expect($('#no-real-changes').text()).toBe(
      'What engineering changed in the real frontend since plants was taken has not been worked out yet.'
    )
  })

  it('offers the button only where the snapshot tools are offered', async () => {
    const offered = await startRealChangesApp({ isOffered: () => true })
    const notOffered = await startRealChangesApp({ isOffered: () => false })

    const buttonCounts = await Promise.all(
      [offered, notOffered].map(
        async (origin) =>
          load(
            await (
              await fetch(`${origin}/tools/journeys/plants/real-changes`)
            ).text()
          )('#work-out-real-changes').length
      )
    )

    expect(buttonCounts).toEqual([1, 0])
  })

  it('asks tim to work the real changes out and sends the person back to the page', async () => {
    putTim(timAnswering({ argv: 'real-changes plants', result: {} }))
    const origin = await startRealChangesApp()

    const response = await postForm(
      `${origin}/tools/journeys/plants/real-changes`
    )

    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe(
      '/tools/journeys/plants/real-changes'
    )
  })

  it('shows what tim said when working the real changes out is refused, with no redirect', async () => {
    putTim(timRefusing('The recorded commit is not in the clone.'))
    const warned = recordWarnings(vi)
    const origin = await startRealChangesApp()

    const response = await postForm(
      `${origin}/tools/journeys/plants/real-changes`
    )

    expect(response.status).toBe(200)
    expect(response.headers.get('location')).toBe(null)
    expect(await response.text()).toContain(
      'The recorded commit is not in the clone.'
    )
    expect(warned).toEqual([
      [
        'tim refused to work out the real changes to plants: The recorded commit is not in the clone.'
      ]
    ])
  })

  it('is not there to post where the tools are not offered', async () => {
    const warned = recordWarnings(vi)
    const origin = await startRealChangesApp({ isOffered: () => false })

    const response = await postForm(
      `${origin}/tools/journeys/plants/real-changes`
    )

    expect(response.status).toBe(404)
    expect(warned).toEqual([
      [
        'Refused a request on /tools/journeys/plants/real-changes: the snapshot tools are not offered here'
      ]
    ])
  })

  it('answers 404 for a journey with no record, and logs it', async () => {
    const warned = recordWarnings(vi)
    const origin = await startRealChangesApp()

    const response = await fetch(
      `${origin}/tools/journeys/juggling/real-changes`
    )

    expect(response.status).toBe(404)
    expect(warned).toEqual([
      [
        'Refused a request on /tools/journeys/juggling/real-changes: journey juggling has no record'
      ]
    ])
  })

  it('serves a kept picture where the snapshot tools are not offered, and refuses a name that leaves the folder', async () => {
    const origin = await startRealChangesApp({ isOffered: () => false })
    const warned = recordWarnings(vi)

    const served = await fetch(
      `${origin}${realChangesPictureUrl({ journeyId: 'plants', fileName: 'new-choice-page.jpeg' })}`
    )
    const refused = await fetch(
      `${origin}/snapshot-pictures/plants/real-changes/..%2Freport.json`
    )

    expect(served.status).toBe(200)
    expect(Buffer.from(await served.arrayBuffer())).toEqual(NEW_PICTURE_BYTES)
    expect(refused.status).toBe(404)
    expect(warned).toEqual([
      [
        { journeyId: 'plants', fileName: '../report.json' },
        'Refused real-changes picture: not a plain name or not there'
      ]
    ])
  })
})
