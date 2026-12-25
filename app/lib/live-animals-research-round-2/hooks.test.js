import { describe, expect, it } from 'vitest'
import {
  CHED_LIVE_ANIMALS_REFERENCE,
  itListsItsDashboardsAndCancelsAnAmendOnItsOwnPage,
  itMakesAndUsesItsTemplatesAndReturnsTransportersToItsAddressBook,
  itReturnsToItsOwnOverviewAndCountsTheHealthCertificate,
  journeyContext,
  modelOf
} from '../../../test-support/converted-journey-context'

const hooks = require('./hooks')

const { viewContextForPage, pageWordsOf } = journeyContext(
  'live-animals-research-round-2'
)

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
  itMakesAndUsesItsTemplatesAndReturnsTransportersToItsAddressBook(
    'live-animals-research-round-2',
    hooks,
    {
      templateNotificationType: 'live-animals',
      savedTemplate: { reference: CHED_LIVE_ANIMALS_REFERENCE, name: 'Cattle' },
      usedTemplateChedType: 'CHEDA'
    }
  )
})
