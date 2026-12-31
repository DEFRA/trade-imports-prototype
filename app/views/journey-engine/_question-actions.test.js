import { afterEach, describe, expect, it } from 'vitest'
import { load } from 'cheerio'

const { trackTempDirs } = require('../../../test-support/content-folder')
const { viewEngine } = require('../../../test-support/view-engine')

const { tempDir, removeAll } = trackTempDirs()

afterEach(removeAll)

const renderQuestionActions = (actions) =>
  load(
    viewEngine({
      layoutDir: tempDir('layout'),
      govukMacros: { govukButton: 'button' }
    }).renderString('{% include "journey-engine/_question-actions.html" %}', {
      content: { button: 'Continue', actions }
    })
  )

describe('the button of a question page', () => {
  it('is a red button with its own text for a warning action', () => {
    const $ = renderQuestionActions([
      { text: 'Cancel notification', kind: 'warning' }
    ])

    expect($('button.govuk-button--warning').text().trim()).toBe(
      'Cancel notification'
    )
    expect($('button')).toHaveLength(1)
  })

  it('is a red button beside a link action for a warning action', () => {
    const $ = renderQuestionActions([
      { text: 'Cancel notification', kind: 'warning' },
      { text: 'Go back', kind: 'link', href: '/back' }
    ])

    expect(
      $('.govuk-button-group button.govuk-button--warning').text().trim()
    ).toBe('Cancel notification')
    expect($('.govuk-button-group a.govuk-link').attr('href')).toBe('/back')
  })

  it('is the page button with no warning action', () => {
    const $ = renderQuestionActions([
      { text: 'Go back', kind: 'link', href: '/back' }
    ])

    expect($('button').text().trim()).toBe('Continue')
    expect($('button').hasClass('govuk-button--warning')).toBe(false)
  })
})
