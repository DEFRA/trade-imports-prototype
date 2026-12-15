import { describe, it, expect } from 'vitest'
import { redirectForNewPage, redirectAfterNewPage } from './new-page-redirect'

const overlay = { id: 'high-risk-plants', setBase: '/high-risk-plants' }
const added = [
  { id: 'extra-question', after: 'arrival-status', afterSlug: 'arrival-status' }
]
const base = '/high-risk-plants/notifications/n1'

const redirect = (overrides) =>
  redirectForNewPage({
    overlay,
    added,
    method: 'POST',
    path: `${base}/arrival-status`,
    location: `${base}/arrival-details`,
    ...overrides
  })

describe('#redirectForNewPage', () => {
  it('sends a POST on the after page to the new page and holds the real target', () => {
    expect(redirect()).toMatchObject({
      journeyId: 'n1',
      location: `${base}/extra-question`,
      heldTarget: `${base}/arrival-details`
    })
  })

  it.each([
    ['a GET', { method: 'GET' }],
    ['a POST on another page', { path: `${base}/arrival-details` }],
    [
      'a redirect that leaves the notification',
      { location: '/high-risk-plants' }
    ],
    ['a response with no redirect', { location: undefined }]
  ])('leaves %s as the real app sent it', (_, overrides) => {
    expect(redirect(overrides)).toBeNull()
  })
})

describe('chained new pages', () => {
  const first = {
    id: 'first-extra',
    after: 'arrival-status',
    afterSlug: 'arrival-status',
    headRealPage: { id: 'arrival-status', slug: 'arrival-status' }
  }
  const second = {
    id: 'second-extra',
    after: 'first-extra',
    headRealPage: first.headRealPage
  }

  it('sends a POST on the real page to the first page of a chain, whichever order the pages are listed in', () => {
    const result = redirectForNewPage({
      overlay,
      added: [second, first],
      method: 'POST',
      path: `${base}/arrival-status`,
      location: `${base}/arrival-details`
    })

    expect(result.location).toBe(`${base}/first-extra`)
  })

  it('sends a POST on a new page to the new page that follows it', () => {
    const result = redirectAfterNewPage({
      overlay,
      added: [first, second],
      newPage: first,
      journeyId: 'n1'
    })

    expect(result).toEqual({
      following: second,
      location: `${base}/second-extra`
    })
  })

  it('sends a POST on the last new page of a chain on to nothing', () => {
    const result = redirectAfterNewPage({
      overlay,
      added: [first, second],
      newPage: second,
      journeyId: 'n1'
    })

    expect(result).toBeNull()
  })
})
