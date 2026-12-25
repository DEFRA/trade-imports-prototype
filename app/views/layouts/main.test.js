import path from 'path'
import { afterEach, describe, expect, it } from 'vitest'
import { load } from 'cheerio'

const {
  trackTempDirs,
  writeSnapshotRecord
} = require('../../../test-support/content-folder')
const { viewEngine } = require('../../../test-support/view-engine')
const {
  buildDifferencesPageTextOf,
  twoBuildDifferences
} = require('../../../test-support/converted-include-cases')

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
      govukBackLink: 'back-link',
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
  const renderConverted = (page, { text, backLink } = {}) =>
    realLayoutEnvironmentOf(snapshotsDirOfNewPrototype()).renderString(
      '{% extends "journey-engine/_page.html" %}',
      {
        journey: convertedJourney,
        page,
        content: { title: 'A page', text },
        backLink
      }
    )
  const buildDifferencesNotePlacement = (html) => {
    const rendered = load(html)
    const elements = rendered('*').toArray()
    return {
      noteFormsRendered: rendered('.app-build-differences').length,
      notesInsideMain: rendered('#main-content .app-build-differences').length,
      noteComesFirst:
        elements.indexOf(rendered('aside.app-build-differences')[0]) <
        elements.indexOf(rendered('.govuk-back-link')[0])
    }
  }

  it('shows the note on how a page was built, above the back link and outside the main content, for a converted page that declares its differences', () => {
    const html = renderConverted(convertedPage(AN_UNLISTED_PATH), {
      text: buildDifferencesPageTextOf(twoBuildDifferences),
      backLink: '/a-journey/before'
    })

    expect(buildDifferencesNotePlacement(html)).toEqual({
      noteFormsRendered: 2,
      notesInsideMain: 0,
      noteComesFirst: true
    })
  })

  it('shows no note on how a page was built for a converted page that declares no differences', () => {
    const html = renderConverted(convertedPage(AN_UNLISTED_PATH), {
      text: buildDifferencesPageTextOf(),
      backLink: '/a-journey/before'
    })

    expect(load(html)('.app-build-differences')).toHaveLength(0)
  })

  it('shows no note on how a page was built for a page on another layout that declares differences', () => {
    const html = renderConverted(
      { layout: 'default', path: AN_UNLISTED_PATH },
      {
        text: buildDifferencesPageTextOf(twoBuildDifferences),
        backLink: '/a-journey/before'
      }
    )

    expect(load(html)('.app-build-differences')).toHaveLength(0)
  })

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
