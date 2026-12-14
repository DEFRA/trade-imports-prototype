import { describe, it, expect } from 'vitest'

const { mockSignIn } = require('./mock-sign-in')

describe('mockSignIn with Defra account registration', () => {
  const hooks = mockSignIn({ registersDefraAccount: true })

  it('sends an email with "new" in it to register a Defra account', () => {
    const data = { signInEmail: 'new-person@example.com' }

    hooks['one-login-password'].process({ data })

    expect(data.account.needsDefraAccount).toBe(true)
  })

  it('signs any other email straight in', () => {
    const data = { signInEmail: 'jo@example.com' }

    hooks['one-login-password'].process({ data })

    expect(data.account.needsDefraAccount).toBe(false)
  })

  it('keeps the name given on the registration and marks the account registered', () => {
    const data = {
      account: { email: 'new@example.com', needsDefraAccount: true },
      defraName: { firstName: 'Nora', lastName: 'Newcomer' },
      defraAccountType: 'individual'
    }

    hooks['defra-check-answers'].process({ data })

    expect(data.account).toEqual({
      email: 'new@example.com',
      needsDefraAccount: false,
      fullName: 'Nora Newcomer'
    })
    expect(data.defraAccountCreated).toBe('Yes')
    expect(data.defraContactSupportId).toMatch(
      /^BA\d{6}-[A-Z]\d-\d{4}-[A-Z]\d-\d{4}$/
    )
  })

  it('gives a business registration a business name', () => {
    const data = {
      account: { email: 'new@example.com' },
      defraName: { firstName: 'Nora', lastName: 'Newcomer' },
      defraAccountType: 'business'
    }

    hooks['defra-business-check-answers'].process({ data })

    expect(data.account.businessName).toBeTruthy()
  })

  it('forgets the registration on sign out', () => {
    const data = {
      account: { email: 'new@example.com' },
      defraName: { firstName: 'Nora' },
      defraAccountCreated: 'Yes'
    }
    const routes = {}
    const router = { get: (path, handler) => (routes[path] = handler) }
    let redirectedTo
    hooks.routes(router, { basePath: '/entry' })

    routes['/entry/sign-out'](
      { session: { data } },
      { redirect: (url) => (redirectedTo = url) }
    )

    expect(data).toEqual({})
    expect(redirectedTo).toBe('/entry/start')
  })
})
