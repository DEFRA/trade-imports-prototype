import { describe, expect, it } from 'vitest'
import { journeyContext } from '../../../test-support/converted-journey-context'

const signInHooks = require('../sign-in-to-dashboard/hooks')

const { contextForPage } = journeyContext('sign-in-to-dashboard')

describe('the notification submitted page', () => {
  const submittedPage = signInHooks['notification-submitted']
  const submittedModelOf = (data) => {
    const model = {}
    submittedPage.get(
      {
        ...contextForPage('notification-submitted', { data }),
        res: { locals: { importType: 'live-animals' } }
      },
      model
    )
    return model
  }

  it('says how long the animals stay at the place of destination only for a live animals notification', () => {
    expect(
      submittedModelOf({ notificationType: 'live-animals' })
        .showsStayAtDestination
    ).toBe(true)
    expect(
      submittedModelOf({ notificationType: 'germinal-products' })
        .showsStayAtDestination
    ).toBe(false)
  })

  it('starts a new notification on the page the dashboard creates one from', () => {
    expect(
      submittedModelOf({ notificationType: 'live-animals' })
        .startNotificationAddress
    ).toBe('/sign-in-to-dashboard/create-notification')
  })
})
