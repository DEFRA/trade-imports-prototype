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

const renderInputPage = (frontmatter) => {
  const journey = loadJourneyAroundPage('input-label', {
    entry: ['field: code', 'sessionKey: code'],
    markdown: `---\ntype: input\n${frontmatter}errors:\n  required: Enter the code\n---\n\n# Check your email\n\nWe sent a code to your email address.\n`
  })
  const page = journey.byId.get('under-test')
  const model = buildModel(buildContext({ query: {} }, {}, journey, page))
  return load(
    viewEngine({
      layoutDir: tempDir('layout'),
      govukMacros: {
        govukInput: 'input',
        govukButton: 'button',
        govukErrorSummary: 'error-summary',
        govukBackLink: 'back-link',
        govukPhaseBanner: 'phase-banner'
      }
    }).render('journey-engine/input.html', model)
  )
}

describe('the label of an input page with copy above the box', () => {
  it('is for screen readers only with labelHidden', () => {
    const $ = renderInputPage('label: Code\nlabelHidden: true\n')

    expect($('label[for="code"]').hasClass('govuk-visually-hidden')).toBe(true)
    expect($('label[for="code"]').text().trim()).toBe('Code')
  })

  it('shows without labelHidden', () => {
    const $ = renderInputPage('label: Code\n')

    expect($('label[for="code"]').hasClass('govuk-visually-hidden')).toBe(false)
  })
})
