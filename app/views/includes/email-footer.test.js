import { afterEach, describe, expect, it } from 'vitest'
import { load } from 'cheerio'

const { trackTempDirs } = require('../../../test-support/content-folder')
const { viewEngine } = require('../../../test-support/view-engine')

const { tempDir, removeAll } = trackTempDirs()

afterEach(removeAll)

const renderFooter = (page) =>
  load(
    viewEngine({ layoutDir: tempDir('layout') }).renderString(
      '{% include "includes/email-footer.html" %}',
      { page, data: {} }
    )
  )

describe('the mock email footer', () => {
  it('shows no user research panel when the page has no research links', () => {
    const $ = renderFooter({ research: [] })

    expect($('.app-footer--research')).toHaveLength(0)
  })

  it('lists the page research links under the user research heading', () => {
    const $ = renderFooter({
      research: [{ text: 'Research brief', href: '/brief' }]
    })

    expect($('.app-footer--research .govuk-footer__heading').text()).toBe(
      'User research'
    )
    expect($('.app-footer--research a').attr('href')).toBe('/brief')
  })
})
