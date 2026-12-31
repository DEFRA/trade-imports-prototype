import { afterEach, describe, expect, it } from 'vitest'
import { load } from 'cheerio'

const { trackTempDirs } = require('../../../test-support/content-folder')
const { viewEngine } = require('../../../test-support/view-engine')

const { tempDir, removeAll } = trackTempDirs()

afterEach(removeAll)

const renderField = (field) =>
  load(
    viewEngine({
      layoutDir: tempDir('layout'),
      govukMacros: { govukInput: 'input' }
    }).renderString('{% include "journey-engine/_field.html" %}', {
      field: { name: 'contact', label: 'Contact', ...field },
      errors: []
    })
  )

describe('a text field on a form page', () => {
  it('turns spellcheck off for an email address', () => {
    const $ = renderField({ type: 'email' })

    expect($('input#contact').attr('spellcheck')).toBe('false')
  })

  it('leaves spellcheck to the browser for other text', () => {
    const $ = renderField({})

    expect($('input#contact').attr('spellcheck')).toBeUndefined()
  })
})
