import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  quietSubmissionLog,
  useFixedClock
} from '../../../test-support/converted-journey-context'
import {
  pageAddressOf,
  pageWordsOf,
  sessionWithSubmittedNotifications
} from '../../../test-support/heroku-first-notification-context'

const { dashboardListingOf } = require('./dashboard-notifications')

describe('the notifications the dashboard lists', () => {
  useFixedClock()
  afterEach(() => vi.restoreAllMocks())

  const words = pageWordsOf('dashboard')
  const address = pageAddressOf('dashboard')
  const listingOf = (recordCount, query = {}) => {
    quietSubmissionLog()
    return dashboardListingOf({
      data: sessionWithSubmittedNotifications(recordCount),
      query,
      words,
      address
    })
  }

  it('lists the two live animals example notifications in file order when the session has none', () => {
    const { notifications, resultsText } = listingOf(0)

    expect(notifications.map(({ reference }) => reference)).toEqual([
      'GBN-AG-26-7K8M2P',
      'GBN-AG-26-7K8M2U'
    ])
    expect(resultsText).toBe('Show 1-2 of 2 results')
  })

  it('lists the notifications submitted in the session first, newest first', () => {
    const { notifications, resultsText } = listingOf(2)

    expect(notifications.slice(0, 2).map(({ reference }) => reference)).toEqual(
      ['GBN-TEST-2', 'GBN-TEST-1']
    )
    expect(resultsText).toBe('Show 1-4 of 4 results')
  })

  it('offers no pagination while the notifications fit one page', () => {
    expect(listingOf(0).pagination).toEqual({
      items: null,
      previous: null,
      next: null
    })
  })

  it('pages the last three of nine submitted notifications onto page 2 with Previous, 1 and 2', () => {
    const { notifications, resultsText, pagination } = listingOf(9, {
      page: '2'
    })

    expect(notifications).toHaveLength(3)
    expect(resultsText).toBe('Show 9-11 of 11 results')
    expect(pagination).toEqual({
      items: [
        { number: '1', href: `${address}?page=1`, current: false },
        { number: '2', href: `${address}?page=2`, current: true }
      ],
      previous: { href: `${address}?page=1`, text: words.pagination.previous },
      next: null
    })
  })

  it.each([
    ['0', 1],
    ['abc', 1],
    ['9', 2]
  ])('shows page %s as page %i', (requested, shown) => {
    const { pagination } = listingOf(9, { page: requested })

    expect(pagination.items.find(({ current }) => current).number).toBe(
      String(shown)
    )
  })
})
