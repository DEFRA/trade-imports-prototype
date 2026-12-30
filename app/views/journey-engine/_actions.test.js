import { afterEach, describe, expect, it } from 'vitest'
import { load } from 'cheerio'

const { trackTempDirs } = require('../../../test-support/content-folder')
const { viewEngine } = require('../../../test-support/view-engine')

const { tempDir, removeAll } = trackTempDirs()

afterEach(removeAll)

const renderActions = (actions) =>
  load(
    viewEngine({
      layoutDir: tempDir('layout'),
      govukMacros: { govukButton: 'button' }
    }).renderString('{% include "journey-engine/_actions.html" %}', {
      page: { path: '/journey/page' },
      content: { actions },
      data: {}
    })
  )

describe('a start action', () => {
  it('is a start button that links to its href', () => {
    const $ = renderActions([
      { text: 'Start now', kind: 'start', href: 'https://example.com/start' }
    ])

    const button = $('.govuk-button--start')
    expect(button.prop('tagName')).toBe('A')
    expect(button.attr('href')).toBe('https://example.com/start')
  })

  it('is a start button that submits the page with no href', () => {
    const $ = renderActions([{ text: 'Start now', kind: 'start' }])

    expect($('.govuk-button--start').prop('tagName')).toBe('BUTTON')
  })
})
