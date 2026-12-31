import { afterEach, describe, expect, it } from 'vitest'
import { load } from 'cheerio'

const {
  trackTempDirs,
  loadJourneyAroundPage,
  removeLoadedJourneys
} = require('../../../test-support/content-folder')
const { viewEngine } = require('../../../test-support/view-engine')
const {
  buildContext,
  buildModel
} = require('../../../app/lib/journey-engine/router')

const { tempDir, removeAll } = trackTempDirs()

afterEach(() => {
  removeAll()
  removeLoadedJourneys()
})

const renderRadiosPage = (rowsYaml) => {
  const journey = loadJourneyAroundPage('radios-rows', {
    entry: ['field: emailChoice', 'sessionKey: emailChoice'],
    markdown: `---\ntype: radios\n${rowsYaml}options:\n  - label: Yes\n    value: yes\n  - label: No\n    value: no\nerrors:\n  required: Select yes or no\n---\n\n# Is this the right email address?\n`
  })
  const page = journey.byId.get('under-test')
  const model = buildModel(buildContext({ query: {} }, {}, journey, page))
  return load(
    viewEngine({
      layoutDir: tempDir('layout'),
      govukMacros: {
        govukRadios: 'radios',
        govukSummaryList: 'summary-list',
        govukButton: 'button',
        govukErrorSummary: 'error-summary',
        govukBackLink: 'back-link',
        govukPhaseBanner: 'phase-banner'
      }
    }).render('journey-engine/radios.html', model)
  )
}

describe('a radios page with summary rows', () => {
  const withRows = 'rows:\n  - key: Email address\n    value: jo@example.com\n'

  it('shows the rows between the heading and the options', () => {
    const $ = renderRadiosPage(withRows)

    expect($('h1').text().trim()).toBe('Is this the right email address?')
    expect($('.govuk-summary-list__key').text().trim()).toBe('Email address')
    expect(
      $('h1').nextAll('.govuk-summary-list').nextAll('.govuk-form-group')
    ).toHaveLength(1)
  })

  it('keeps the question as a legend screen readers hear', () => {
    const $ = renderRadiosPage(withRows)

    expect($('legend').hasClass('govuk-visually-hidden')).toBe(true)
    expect($('legend').text().trim()).toBe('Is this the right email address?')
  })

  it('asks the question in the legend without rows', () => {
    const $ = renderRadiosPage('')

    expect($('.govuk-summary-list')).toHaveLength(0)
    expect($('legend h1').text().trim()).toBe(
      'Is this the right email address?'
    )
  })
})
