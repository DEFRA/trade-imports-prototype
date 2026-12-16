import path from 'path'
import { afterEach, describe, expect, it } from 'vitest'
import { load } from 'cheerio'

const {
  trackTempDirs,
  writeSnapshotRecord
} = require('../../../test-support/content-folder')
const { viewEngine } = require('../../../test-support/view-engine')

const folders = trackTempDirs()

const snapshotsDirOfNewPrototype = () =>
  path.join(folders.tempDir('prototype'), 'snapshots')

const stylesheetHrefsOf = (html) =>
  load(html)('link[rel="stylesheet"], link[type="text/css"]')
    .map((_, link) => link.attribs.href)
    .get()

const realLayoutEnvironmentOf = (snapshotsDir) =>
  viewEngine({
    snapshotsDir,
    withRealLayout: true,
    govukMacros: { govukPhaseBanner: 'phase-banner' }
  })

const stylesheetLinksOf = ({ snapshotsDir, journeyId }) =>
  stylesheetHrefsOf(
    realLayoutEnvironmentOf(snapshotsDir).renderString(
      '{% extends "journey-engine/_page.html" %}',
      { journey: { id: journeyId }, page: {}, content: { title: 'A page' } }
    )
  )

afterEach(() => folders.removeAll())

describe('the main layout stylesheets', () => {
  it('links the snapshot journey stylesheet after the prototype kit stylesheets', () => {
    const snapshotsDir = snapshotsDirOfNewPrototype()
    writeSnapshotRecord(snapshotsDir, 'taken', {
      stylesheet: 'app/assets/taken/application.css',
      pages: {}
    })

    expect(stylesheetLinksOf({ snapshotsDir, journeyId: 'taken' })).toEqual([
      '/public/stylesheets/application.css',
      '/public/taken/application.css'
    ])
  })

  it('links only the prototype kit stylesheet for a journey with no record', () => {
    const snapshotsDir = snapshotsDirOfNewPrototype()

    expect(stylesheetLinksOf({ snapshotsDir, journeyId: 'other' })).toEqual([
      '/public/stylesheets/application.css'
    ])
  })

  it('renders only the kit stylesheet for a page with no journey', () => {
    const snapshotsDir = snapshotsDirOfNewPrototype()
    const html = realLayoutEnvironmentOf(snapshotsDir).renderString(
      '{% extends "layouts/main.html" %}'
    )

    expect(stylesheetHrefsOf(html)).toEqual([
      '/public/stylesheets/application.css'
    ])
  })
})
