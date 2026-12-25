import { describe, expect, it } from 'vitest'
import {
  CHED_GERMINAL_REFERENCE,
  itListsItsDashboardsAndCancelsAnAmendOnItsOwnPage,
  itMakesAndUsesItsTemplatesAndReturnsTransportersToItsAddressBook,
  itReturnsToItsOwnOverviewAndCountsTheHealthCertificate,
  journeyContext,
  modelOf,
  submitPage
} from '../../../test-support/converted-journey-context'
import { POSTCODE_WITH_ADDRESSES } from '../../../tests/e2e/helpers/postcode-lookup'

const hooks = require('./hooks')

const journeyId = 'germinal-products-research-round-1'

const { viewContextForPage, pageAddressOf, pageWordsOf } =
  journeyContext(journeyId)

describe('the journey hooks', () => {
  it('writes a CHEDP reference on a question page of a germinal products notification and keeps it on the next page', () => {
    const data = { notificationType: 'germinal-products' }

    hooks.context(viewContextForPage('origin-of-the-import', { data }))
    const writtenReference = data.notificationReference
    hooks.context(viewContextForPage('what-are-you-importing', { data }))

    expect(writtenReference).toMatch(/^GB\.2026\.\d{7} - CHEDP$/)
    expect(data.notificationReference).toBe(writtenReference)
  })

  it('writes a CHEDA reference on the notification type page before a type is chosen', () => {
    const data = {}

    hooks.context(viewContextForPage('notification-type', { data }))

    expect(data.notificationReference).toMatch(/^GB\.2026\.\d{7} - CHEDA$/)
  })

  itReturnsToItsOwnOverviewAndCountsTheHealthCertificate(journeyId, hooks)

  it("finds the consignee's addresses at a postcode on the journey's own find address select page", () => {
    const ctx = viewContextForPage('find-address', {
      query: { section: 'consignee' },
      body: { findAddressPostcode: POSTCODE_WITH_ADDRESSES }
    })

    const outcome = submitPage(hooks['find-address'], ctx)

    expect(outcome).toEqual({
      redirect: `${pageAddressOf('find-address-select')}?section=consignee`
    })
  })
})

describe('the dashboards and notification actions of the journey', () => {
  itListsItsDashboardsAndCancelsAnAmendOnItsOwnPage(journeyId, hooks, {
    homeDashboardPageId: 'germinal-products',
    searchWord: 'Briarwood',
    searchedCard: {
      reference: 'GB.2026.7963914 - CHEDP',
      caption: 'Germinal products'
    },
    amendedReference: 'GB.2026.7963914 - CHEDP'
  })

  it("heads the germinal products dashboard with the journey's germinal products type heading", () => {
    const model = modelOf(
      hooks['germinal-products'],
      viewContextForPage('germinal-products', { data: {} })
    )

    expect(model.dashboardPageHeading).toBe(
      pageWordsOf('germinal-products').dashboard.typeHeadings[
        'germinal-products'
      ]
    )
  })

  it('heads the live animals dashboard with the live animals type name', () => {
    const model = modelOf(
      hooks['live-animals'],
      viewContextForPage('live-animals', { data: {} })
    )

    expect(model.dashboardPageHeading).toBe(
      pageWordsOf('live-animals').notificationTypeNames['live-animals']
    )
  })
})

describe('the templates and address book', () => {
  itMakesAndUsesItsTemplatesAndReturnsTransportersToItsAddressBook(
    journeyId,
    hooks,
    {
      templateNotificationType: 'germinal-products',
      savedTemplate: {
        reference: CHED_GERMINAL_REFERENCE,
        name: 'Cattle embryos',
        answers: {
          notificationType: 'germinal-products',
          selectedSpecies: ['cattle-embryos-ova-bos-taurus']
        }
      },
      usedTemplateChedType: 'CHEDP'
    }
  )
})
