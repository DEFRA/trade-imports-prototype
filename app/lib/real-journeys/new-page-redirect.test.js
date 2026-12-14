import { describe, it, expect } from 'vitest'
import { redirectForNewPage } from './new-page-redirect'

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
