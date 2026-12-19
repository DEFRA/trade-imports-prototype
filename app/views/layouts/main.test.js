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
    govukMacros: {
      govukPhaseBanner: 'phase-banner',
      govukHeader: 'header',
      govukServiceNavigation: 'service-navigation'
    }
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

describe('the converted Heroku layout', () => {
  const AN_UNLISTED_PATH = '/x'
  const convertedPage = (path) => ({
    layout: 'converted-heroku',
    path
  })
  const convertedJourney = {
    id: 'a-journey',
    serviceName: 'A service name',
    basePath: '/a-journey',
    header: {
      menu: {
        links: [
          { text: 'First link', href: '/a-journey/first' },
          { text: 'Second link', href: '/a-journey/second' }
        ]
      }
    }
  }
  const renderConverted = (page) =>
    realLayoutEnvironmentOf(snapshotsDirOfNewPrototype()).renderString(
      '{% extends "journey-engine/_page.html" %}',
      {
        journey: convertedJourney,
        page,
        content: { title: 'A page' }
      }
    )

  it('links the kit stylesheet then the converted stylesheet, and nothing else', () => {
    expect(
      stylesheetHrefsOf(renderConverted(convertedPage(AN_UNLISTED_PATH)))
    ).toEqual([
      '/public/stylesheets/application.css',
      '/public/stylesheets/converted-heroku.css'
    ])
  })

  it('shows the journey’s service name and one navigation item for each header link, with the current page’s marked active', () => {
    const page = load(renderConverted(convertedPage('/a-journey/second')))

    expect(page('.govuk-service-navigation__service-name').text().trim()).toBe(
      'A service name'
    )
    expect(
      page('.govuk-service-navigation__item')
        .map((_, item) => [
          [
            page(item).text().trim(),
            page(item).hasClass('govuk-service-navigation__item--active')
          ]
        ])
        .get()
    ).toEqual([
      ['First link', false],
      ['Second link', true]
    ])
  })

  it('links no converted stylesheet for a page on another layout', () => {
    expect(
      stylesheetHrefsOf(
        renderConverted({ layout: 'default', path: AN_UNLISTED_PATH })
      )
    ).toEqual(['/public/stylesheets/application.css'])
  })
})
