import { describe, expect, it } from 'vitest'
import {
  contextWith,
  pageAddressOf
} from '../../../test-support/heroku-first-notification-context'
import { withLinkAddresses } from '../../../test-support/converted-journey-context'

const { isSaveAndReturn, returnToOverview } = require('./save-and-return')

describe('save and return to overview', () => {
  it('redirects to the address the page declares for the notification overview', () => {
    const ctx = contextWith({ body: { action: 'hub' } })

    expect(returnToOverview(ctx)).toEqual({
      redirect: pageAddressOf('notification-hub')
    })
  })

  it('follows the overview link the page declares, whichever address it gives', () => {
    const ctx = withLinkAddresses(contextWith({ body: { action: 'hub' } }), {
      'Notification overview': '/elsewhere/overview'
    })

    expect(returnToOverview(ctx)).toEqual({ redirect: '/elsewhere/overview' })
  })

  it('does not redirect on save and continue', () => {
    expect(
      returnToOverview(contextWith({ body: { action: 'continue' } }))
    ).toBeUndefined()
  })

  it('tells a save and return post from a continue post', () => {
    expect(isSaveAndReturn({ body: { action: 'hub' } })).toBe(true)
    expect(isSaveAndReturn({ body: { action: 'continue' } })).toBe(false)
  })
})
