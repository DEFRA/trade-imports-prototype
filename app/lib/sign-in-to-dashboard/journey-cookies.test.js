import { afterEach, describe, expect, it, vi } from 'vitest'
import { recordedResponse } from '../../../test-support/converted-journey-context'

const { applyChosenImportType, dashboardPathOf } = require('./import-type')
const { readCookie } = require('./journey-cookies')

const requestWithCookie = (cookie) => ({ headers: { cookie } })
const MALFORMED_CHOICE = 'entry-type=%E0%A4%A'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('reading a cookie', () => {
  it('decodes the value of the named cookie', () => {
    expect(
      readCookie(
        requestWithCookie('a=1; entry-type=live%20animals'),
        'entry-type'
      )
    ).toBe('live animals')
  })

  it('is empty when the cookie is not sent', () => {
    expect(readCookie(requestWithCookie('a=1'), 'entry-type')).toBe('')
  })

  it('is empty for a value that is not valid encoding', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})

    expect(readCookie(requestWithCookie(MALFORMED_CHOICE), 'entry-type')).toBe(
      ''
    )
  })

  it('still resolves the fallback import type for a value that is not valid encoding', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const res = recordedResponse()

    applyChosenImportType(requestWithCookie(MALFORMED_CHOICE), res)

    expect(res.locals.importType).toBeUndefined()
    expect(dashboardPathOf(res, 'choose')).toBe(
      '/sign-in-to-dashboard/live-animals'
    )
  })
})
