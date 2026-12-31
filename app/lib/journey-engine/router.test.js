import { afterEach, describe, expect, it } from 'vitest'

const { buildContext, buildModel, pagePreviewOverride } = require('./router')
const { loadJourney } = require('./loader')
const {
  trackTempDirs,
  writeContentFolder,
  loadableJourney
} = require('../../../test-support/content-folder')

describe('the preview data of a page', () => {
  it('is the data of a structured preview', () => {
    expect(
      pagePreviewOverride({
        label: 'Sample',
        data: { section: 'consignee' },
        variants: []
      })
    ).toEqual({ section: 'consignee' })
  })

  it('is empty for a structured preview with no data', () => {
    expect(pagePreviewOverride({ label: 'Sample' })).toEqual({})
  })

  it('is the preview itself when it is flat', () => {
    expect(pagePreviewOverride({ section: 'consignee' })).toEqual({
      section: 'consignee'
    })
  })
})

describe('the header home page in a page model', () => {
  const homePageOf = (journeyId) => {
    const journey = loadJourney(journeyId)
    const page = journey.byId.get(journey.start)
    const ctx = buildContext({ query: { preview: '1' } }, {}, journey, page)
    return buildModel(ctx).journey.header.homePage
  }

  it('is the journey start page when the header names no home page', () => {
    expect(homePageOf('germinal-products')).toBe('/germinal-products/dashboard')
  })

  it('is the page the header names as its home page', () => {
    expect(homePageOf('live-animals-research-round-1')).toBe(
      '/live-animals-research-round-1/dashboard'
    )
  })

  it.each([
    [
      'germinal-products-research-round-1',
      '/germinal-products-research-round-1/germinal-products'
    ],
    [
      'live-animals-research-round-2',
      '/live-animals-research-round-2/live-animals'
    ]
  ])(
    'is the dashboard in %s, whose start page asks the notification type',
    (journeyId, dashboard) => {
      expect(homePageOf(journeyId)).toBe(dashboard)
    }
  )
})

describe('the full-width flag in a page model', () => {
  const fullWidthOf = (journeyId, pageId) => {
    const journey = loadJourney(journeyId)
    const page = journey.byId.get(pageId)
    const ctx = buildContext({ query: { preview: '1' } }, {}, journey, page)
    return buildModel(ctx).fullWidthPage
  }

  it('is set for a custom page of a snapshot journey, whose template lays out its own grid', () => {
    expect(fullWidthOf('germinal-products', 'origin')).toBe(true)
  })

  it('is not set for an engine page of a snapshot journey', () => {
    expect(fullWidthOf('germinal-products', 'dashboard')).toBe(false)
  })

  it('is not set for a custom page of a journey that is not a snapshot', () => {
    expect(fullWidthOf('import-notification', 'origin-of-the-import')).toBe(
      false
    )
  })
})

describe('the no-JavaScript flag in a page model', () => {
  const noJsOf = (query) => {
    const journey = loadJourney('trade-imports-example')
    const page = journey.byId.get(journey.start)
    return buildModel(buildContext({ query }, {}, journey, page)).noJs
  }

  it('is set when the address carries _nojs', () => {
    expect(noJsOf({ _nojs: '' })).toBe(true)
  })

  it('is not set when the address does not', () => {
    expect(noJsOf({})).toBe(false)
  })
})

describe('a header link in a page model', () => {
  const { track, removeAll } = trackTempDirs()
  afterEach(removeAll)

  const headerLinkHrefOf = (href) => {
    const journey = loadableJourney('header-links')
    const contentDir = writeContentFolder({
      'header-links': {
        ...journey,
        yaml: journey.yaml.replace(
          'pages:',
          `header:\n  account:\n    - text: Your account\n      href: '${href}'\npages:`
        )
      }
    })
    track(contentDir)
    const loaded = loadJourney('header-links', { contentDir })
    const page = loaded.byId.get(loaded.start)
    const ctx = buildContext({ query: {} }, {}, loaded, page)
    return buildModel(ctx).journey.header.account[0].href
  }

  it('is the path of the page it names', () => {
    expect(headerLinkHrefOf('choice')).toBe('/header-links/choice')
  })

  it('keeps the query after the page it names', () => {
    expect(headerLinkHrefOf('choice?tab=account')).toBe(
      '/header-links/choice?tab=account'
    )
  })

  it('stays as written when it names no page', () => {
    expect(headerLinkHrefOf('/elsewhere?tab=account')).toBe(
      '/elsewhere?tab=account'
    )
  })
})

describe('a summary row value in a page model', () => {
  const { track, removeAll } = trackTempDirs()
  afterEach(removeAll)

  const summaryValueOf = (answer) => {
    const journey = loadableJourney('row-values')
    const contentDir = writeContentFolder({ 'row-values': journey })
    track(contentDir)
    const loaded = loadJourney('row-values', { contentDir })
    const page = loaded.byId.get('summary')
    const ctx = buildContext(
      { query: {}, session: { data: { choice: answer } } },
      {},
      loaded,
      page
    )
    return buildModel(ctx).content.rows[0].value
  }

  it('lets an email address on its own break after its @', () => {
    expect(summaryValueOf('jo.bloggs@example.co.uk')).toEqual({
      html: 'jo.bloggs@<wbr>example.co.uk'
    })
  })

  it('escapes the email address it lets break', () => {
    expect(summaryValueOf('jo&co@example.com')).toEqual({
      html: 'jo&amp;co@<wbr>example.com'
    })
  })

  it('stays as text when it is not an email address alone', () => {
    expect(summaryValueOf('Write to jo@example.com')).toEqual({
      text: 'Write to jo@example.com'
    })
  })
})
