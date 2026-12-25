import { describe, expect, it } from 'vitest'
import {
  journeyContext,
  modelOf
} from '../../../test-support/converted-journey-context'

const { importTypeDashboardPage } = require('./dashboard')

const { contextForPage, pageAddressOf, pageWordsOf } = journeyContext(
  'sign-in-to-dashboard'
)

const dashboardWords = () => pageWordsOf('live-animals').dashboard

const dashboardModelOf = (pageId, { locals = {} } = {}) =>
  modelOf(importTypeDashboardPage, {
    ...contextForPage(pageId),
    res: { locals }
  })

describe('an import type dashboard', () => {
  it('heads the page with its type name', () => {
    const model = dashboardModelOf('germinal-products')

    expect(model.dashboardPageHeading).toBe(
      pageWordsOf('germinal-products').notificationTypeNames[
        'germinal-products'
      ]
    )
  })

  it('offers the change import type link to the choose page', () => {
    expect(dashboardModelOf('live-animals').changeImportType).toEqual({
      href: pageAddressOf('choose'),
      text: dashboardWords().changeImportType
    })
  })

  it('names the next service update and how many more there are', () => {
    const serviceUpdate = { id: 'one', heading: 'Heading', text: 'Text' }
    const model = dashboardModelOf('live-animals', {
      locals: { serviceUpdate, moreServiceUpdatesCount: 2 }
    })

    expect(model.serviceUpdate).toEqual(serviceUpdate)
    expect(model.moreServiceUpdatesText).toBe(
      dashboardWords().serviceUpdate.moreMany.replace('{count}', '2')
    )
    expect(model.markServiceUpdateReadHref).toBe(
      '/sign-in-to-dashboard/hide-service-update?id=one'
    )
  })

  it('offers all service updates when there is none more to read', () => {
    const model = dashboardModelOf('live-animals', {
      locals: {
        serviceUpdate: { id: 'one', heading: 'Heading', text: 'Text' },
        moreServiceUpdatesCount: 0
      }
    })

    expect(model.moreServiceUpdatesText).toBe(
      dashboardWords().serviceUpdate.viewAll
    )
  })
})
