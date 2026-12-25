import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  CHED_LIVE_ANIMALS_REFERENCE,
  itListsItsDashboardsAndCancelsAnAmendOnItsOwnPage,
  itReturnsToItsOwnOverviewAndCountsTheHealthCertificate,
  journeyContext,
  modelOf,
  quietInfoLog
} from '../../../test-support/converted-journey-context'

const hooks = require('./hooks')
const {
  ADDING_TRANSPORTER_FROM_ADDRESS_BOOK_KEY
} = require('../converted-heroku/transporters')
const { exampleTemplates } = require('../converted-heroku/templates')

afterEach(() => {
  vi.restoreAllMocks()
})

const {
  viewContextForPage,
  pageAddressOf,
  pageWordsOf,
  saveTemplateUnderReference
} = journeyContext('live-animals-research-round-2')

describe('the journey hooks', () => {
  it('writes a CHEDA reference on a question page of a live animals notification and keeps it on the next page', () => {
    const data = { notificationType: 'live-animals' }

    hooks.context(viewContextForPage('origin-of-the-import', { data }))
    const writtenReference = data.notificationReference
    hooks.context(viewContextForPage('what-are-you-importing', { data }))

    expect(writtenReference).toMatch(/^GB\.2026\.\d{7} - CHEDA$/)
    expect(data.notificationReference).toBe(writtenReference)
  })

  it('writes a CHEDA reference on a question page of a notification with no type', () => {
    const data = { notificationType: null }

    hooks.context(viewContextForPage('reason-for-import', { data }))

    expect(data.notificationReference).toMatch(/^GB\.2026\.\d{7} - CHEDA$/)
  })

  itReturnsToItsOwnOverviewAndCountsTheHealthCertificate(
    'live-animals-research-round-2',
    hooks
  )

  it("asks for a manual address in the page file's manual fields, with no county and a country to select", () => {
    const model = modelOf(
      hooks['consignment-add-address'],
      viewContextForPage('consignment-add-address', {
        data: {},
        query: { section: 'place-of-origin' }
      })
    )

    const fieldWords = pageWordsOf('consignment-add-address').manualFields
    expect(model.addressFieldWords).toBe(fieldWords)
    expect(model.omitsCounty).toBe(true)
    expect(model.countryItems[0]).toEqual({
      value: '',
      text: fieldWords.selectCountry,
      selected: true
    })
  })
})

describe('the dashboards and notification actions of the journey', () => {
  itListsItsDashboardsAndCancelsAnAmendOnItsOwnPage(
    'live-animals-research-round-2',
    hooks,
    {
      homeDashboardPageId: 'live-animals',
      searchWord: 'Alpaca',
      searchedCard: {
        reference: 'GB.2026.7963926 - CHEDA',
        caption: 'Live animals'
      },
      amendedReference: 'GB.2026.7963913 - CHEDA'
    }
  )
})

describe('the templates and address book', () => {
  it("lists no template, shows the page file's empty words and links Create new template with new=1", () => {
    const model = modelOf(
      hooks.templates,
      viewContextForPage('templates', { data: {} })
    )

    expect(model.templates).toEqual([])
    expect(model.noTemplatesText).toBe(pageWordsOf('templates').noTemplates)
    expect(model.createTemplateHref).toMatch(/[?&]new=1$/)
  })

  it('starts a live animals template from the create template page and stays on it to name the template, asking no type', () => {
    const data = {}
    quietInfoLog()

    const outcome = hooks['create-template'].load(
      viewContextForPage('create-template', { data, query: { new: '1' } })
    )

    expect(outcome).toEqual({ redirect: pageAddressOf('create-template') })
    expect(data.notificationType).toBe('live-animals')
  })

  it.each(['view-template', 'delete-template', 'change-template-section'])(
    'redirects an example template on %s to the templates',
    (pageId) => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      const ctx = viewContextForPage(pageId, {
        data: {},
        query: {
          template: exampleTemplates()[0].id,
          section: 'origin-of-the-import'
        }
      })

      expect(hooks[pageId].load(ctx)).toEqual({
        redirect: pageAddressOf('templates')
      })
    }
  )

  it('starts a CHEDA notification from a saved template and opens its review', () => {
    const data = {}
    quietInfoLog()
    const template = saveTemplateUnderReference(
      data,
      CHED_LIVE_ANIMALS_REFERENCE,
      { name: 'Cattle' }
    )

    const outcome = hooks['use-template'].load(
      viewContextForPage('use-template', {
        data,
        query: { template: template.id }
      })
    )

    expect(data.notificationReference).toMatch(/^GB\.2026\.\d{7} - CHEDA$/)
    expect(outcome.redirect).toMatch(
      new RegExp(`^${pageAddressOf('review-notification')}`)
    )
  })

  it("cancels adding a transporter from the address book back to the address book, with the page file's cancel words", async () => {
    const data = { [ADDING_TRANSPORTER_FROM_ADDRESS_BOOK_KEY]: true }
    quietInfoLog()
    const ctx = viewContextForPage('transporter-add-commercial', {
      data,
      body: { action: 'cancel' }
    })

    const page = hooks['transporter-add-commercial']

    const model = modelOf(page, ctx)
    const { value } = await page.validate(ctx)
    const outcome = page.process(ctx, value)

    expect(model.cancelText).toBe(
      pageWordsOf('transporter-add-commercial').cancelToAddressBook
    )
    expect(outcome.redirect).toMatch(
      new RegExp(`^${pageAddressOf('address-book')}`)
    )
  })
})
