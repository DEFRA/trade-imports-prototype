import { afterEach, describe, expect, it } from 'vitest'
import { load } from 'cheerio'

const { trackTempDirs } = require('../../../test-support/content-folder')
const { viewEngine } = require('../../../test-support/view-engine')

const { tempDir, removeAll } = trackTempDirs()

afterEach(removeAll)

const workingCopyHrefOf = (context) =>
  load(
    viewEngine({
      layoutDir: tempDir('layout'),
      govukMacros: { govukPhaseBanner: 'phase-banner' }
    }).renderString('{% include "journey-engine/_frozen-banner.html" %}', {
      page: { id: 'review' },
      frozen: {
        liveBasePath: '/example',
        toolsPath: '/tools/journeys/example',
        pages: { review: { onText: '1 December 2026' } }
      },
      ...context
    })
  )('a:contains("Working copy")').attr('href')

describe('the working copy link on a frozen page', () => {
  it('opens the working copy with the same sample state', () => {
    expect(workingCopyHrefOf({ preview: true, variant: 'individual' })).toBe(
      '/example/review?preview=1&variant=individual'
    )
  })

  it('opens the working copy with sample answers', () => {
    expect(workingCopyHrefOf({ preview: true })).toBe(
      '/example/review?preview=1'
    )
  })

  it('opens the working copy page alone outside a preview', () => {
    expect(workingCopyHrefOf({})).toBe('/example/review')
  })
})
