import { describe, expect, it } from 'vitest'
import {
  contextWith,
  pageAddressOf
} from '../../../test-support/heroku-first-notification-context'

const { addressWithQuery, linkAddressOf } = require('./page-links')

const contextWithLinks = (links) => contextWith({ links })

describe('the address a declared link opens', () => {
  it('opens the page of the journey that a page id names, with the query', () => {
    const ctx = contextWithLinks([
      { goto: 'notification-hub', text: 'Overview' }
    ])

    expect(
      linkAddressOf(ctx, 'Overview', { query: { from: 'x', none: '' } })
    ).toBe(`${pageAddressOf('notification-hub')}?from=x`)
  })

  it('opens an absolute address as it is, filling each named segment', () => {
    const ctx = contextWithLinks([{ goto: '/view/:id', text: 'View' }])

    expect(linkAddressOf(ctx, 'View', { params: { id: 'a b' } })).toBe(
      '/view/a%20b'
    )
  })

  it('puts each param that fills no named segment in the query, before the query given', () => {
    const ctx = contextWithLinks([
      { goto: '/view/:id', text: 'View' },
      { goto: 'notification-hub', text: 'Overview' }
    ])

    expect(
      linkAddressOf(ctx, 'View', {
        params: { id: 'a', addressId: 'b' },
        query: { return: '/x' }
      })
    ).toBe('/view/a?addressId=b&return=%2Fx')
    expect(
      linkAddressOf(ctx, 'Overview', {
        params: { addressId: 'b' },
        query: { return: '/x' }
      })
    ).toBe(`${pageAddressOf('notification-hub')}?addressId=b&return=%2Fx`)
  })

  it('refuses a link text the page does not declare', () => {
    expect(() => linkAddressOf(contextWithLinks([]), 'Missing')).toThrow(
      'declares no link "Missing"'
    )
  })

  it('leaves out each query name whose value is empty', () => {
    expect(addressWithQuery('/a', { x: '', y: '1' })).toBe('/a?y=1')
  })
})
