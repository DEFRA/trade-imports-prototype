import { describe, expect, it } from 'vitest'
import {
  contextWith,
  pageAddressOf
} from '../../../test-support/heroku-first-notification-context'

const { isSaveAndReturn, returnToOverview } = require('./save-and-return')

describe('save and return to overview', () => {
  it('redirects to the overview page when the overview button was pressed', () => {
    const ctx = contextWith({ body: { action: 'hub' } })

    expect(returnToOverview(ctx)).toEqual({
      redirect: pageAddressOf('notification-hub')
    })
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
