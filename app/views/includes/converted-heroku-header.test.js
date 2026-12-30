import { afterEach, describe, expect, it } from 'vitest'
import { load } from 'cheerio'

const { trackTempDirs } = require('../../../test-support/content-folder')
const { viewEngine } = require('../../../test-support/view-engine')

const { tempDir, removeAll } = trackTempDirs()

afterEach(removeAll)

const renderHeader = (context) =>
  viewEngine({
    layoutDir: tempDir('layout'),
    govukMacros: {
      govukHeader: 'header',
      govukServiceNavigation: 'service-navigation'
    }
  }).renderString('{% include "includes/converted-heroku-header.html" %}', {
    page: { path: '/journey/page' },
    ...context
  })

const journey = {
  serviceName: 'Service name',
  basePath: '/journey',
  header: {
    menu: { links: [{ text: 'Menu link', href: '/journey/menu' }] },
    account: [
      { text: 'Account link', href: '/journey/account' },
      { text: 'Sign out link', href: '/journey/sign-out' }
    ]
  }
}
const headerItems = [
  { text: 'Request item', href: '/journey/request-item' },
  { text: 'Other request item', href: '/journey/other-request-item' }
]

const itemTextsOf = (html) =>
  load(html)('.govuk-service-navigation__item')
    .map((_, item) => load(item).text().trim())
    .get()

describe('the converted Heroku header', () => {
  it('shows the request items and then the account items when signed in', () => {
    const html = renderHeader({ journey, signedIn: true, headerItems })

    expect(itemTextsOf(html)).toEqual([
      'Request item',
      'Other request item',
      'Account link',
      'Sign out link'
    ])
  })

  it('shows no request items and no account items when not signed in', () => {
    const withoutMenu = {
      ...journey,
      header: { account: journey.header.account }
    }
    const html = renderHeader({
      journey: withoutMenu,
      signedIn: false,
      headerItems
    })

    expect(itemTextsOf(html)).toEqual([])
  })

  it('shows the journey menu links before the account items when signed in with no request items', () => {
    const html = renderHeader({ journey, signedIn: true })

    expect(itemTextsOf(html)).toEqual([
      'Menu link',
      'Account link',
      'Sign out link'
    ])
  })
})

describe('the converted Heroku header service name', () => {
  it('links to the journey home page', () => {
    const html = renderHeader({
      journey: { ...journey, header: { homePage: '/journey/home' } }
    })

    expect(
      load(html)('.govuk-service-navigation__service-name a').attr('href')
    ).toBe('/journey/home')
  })
})

describe('the converted header on a type dashboard', () => {
  const dashboardJourney = {
    ...journey,
    header: {
      ...journey.header,
      menu: {
        links: [
          { text: 'Dashboard', href: '/journey/live-animals' },
          { text: 'Templates', href: '/journey/templates' }
        ]
      }
    }
  }
  const activeTextsOf = (html) =>
    load(html)('.govuk-service-navigation__item--active')
      .map((_, item) => load(item).text().trim())
      .get()

  it('marks the Dashboard link active on another type dashboard', () => {
    const html = renderHeader({
      journey: dashboardJourney,
      page: { path: '/journey/germinal-products' },
      typeDashboardPaths: [
        '/journey/live-animals',
        '/journey/germinal-products'
      ]
    })

    expect(activeTextsOf(html)).toEqual(['Dashboard'])
  })

  it('marks only the link to the page itself active off a type dashboard', () => {
    const html = renderHeader({
      journey: dashboardJourney,
      page: { path: '/journey/templates' }
    })

    expect(activeTextsOf(html)).toEqual(['Templates'])
  })
})
