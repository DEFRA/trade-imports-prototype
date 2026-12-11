import { describe, it, expect } from 'vitest'
import { redirectAfterSignIn } from './sign-in-redirect'

const overlay = { setBase: '/high-risk-plants' }

describe('#redirectAfterSignIn', () => {
  it('sends stub sign-in on to the set base', () => {
    expect(
      redirectAfterSignIn({
        path: '/auth/stub-sign-in',
        location: '/',
        overlay
      })
    ).toBe('/high-risk-plants')
  })

  it('leaves sign-out landing on the home page', () => {
    expect(
      redirectAfterSignIn({ path: '/auth/sign-out', location: '/', overlay })
    ).toBe('/')
  })

  it('leaves a sign-in redirect to a given page alone', () => {
    expect(
      redirectAfterSignIn({
        path: '/auth/stub-sign-in',
        location: '/high-risk-plants/next',
        overlay
      })
    ).toBe('/high-risk-plants/next')
  })
})
