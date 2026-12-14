import { describe, it, expect } from 'vitest'
import { routeRequest } from './request-router'

const plants = { id: 'high-risk-plants', setBase: '/high-risk-plants' }
const animals = { id: 'live-animals', setBase: '/live-animals' }
const overlays = [animals, plants]

describe('#routeRequest', () => {
  it('sends a path under a set base to that set overlay', () => {
    expect(
      routeRequest({ path: '/high-risk-plants/notifications/1', overlays })
    ).toEqual({ overlay: plants, via: 'set-base' })
  })

  it.each([
    '/auth/stub-sign-in',
    '/public/stylesheets/app.css',
    '/health',
    '/favicon.ico',
    '/stub-upload-and-scan/abc'
  ])('sends %s to the current overlay', (requestPath) => {
    expect(
      routeRequest({
        path: requestPath,
        overlays,
        currentOverlayId: 'high-risk-plants'
      })
    ).toEqual({ overlay: plants, via: 'current-overlay' })
  })

  it('sends a root path to the first overlay when none is current', () => {
    expect(routeRequest({ path: '/health', overlays })).toEqual({
      overlay: animals,
      via: 'first-overlay'
    })
  })

  it.each([
    '/',
    '/tools/journeys/x',
    '/some-content-journey/start',
    '/high-risk-plantsx'
  ])('leaves %s to the Kit', (requestPath) => {
    expect(routeRequest({ path: requestPath, overlays })).toBeNull()
  })
})

describe('#routeRequest own pages', () => {
  const ownPages = () => ({
    taken: [{ id: 'commodity-details', slug: 'commodities/details' }],
    added: [{ id: 'extra-question' }]
  })
  const notification = '/high-risk-plants/notifications/n1'

  it('sends a taken slug, even one with a slash, to the taken page with its journey id', () => {
    expect(
      routeRequest({
        path: `${notification}/commodities/details`,
        overlays,
        ownPages
      })
    ).toEqual({
      overlay: plants,
      via: 'taken-page',
      page: { id: 'commodity-details', slug: 'commodities/details' },
      journeyId: 'n1'
    })
  })

  it('sends a new page id to the new page', () => {
    expect(
      routeRequest({
        path: `${notification}/extra-question`,
        overlays,
        ownPages
      })
    ).toMatchObject({ via: 'new-page', journeyId: 'n1' })
  })

  it('sends any other path under the set base to the pass-through', () => {
    expect(
      routeRequest({
        path: `${notification}/arrival-status`,
        overlays,
        ownPages
      })
    ).toEqual({ overlay: plants, via: 'set-base' })
  })
})

describe('#routeRequest taken dashboard and hub', () => {
  const ownPages = () => ({
    taken: [
      { id: 'dashboard', slug: '' },
      { id: 'hub', slug: '', location: 'notification' }
    ],
    added: []
  })

  it('sends the set base to the taken dashboard with no journey id', () => {
    expect(
      routeRequest({ path: '/high-risk-plants', overlays, ownPages })
    ).toEqual({
      overlay: plants,
      via: 'taken-page',
      page: { id: 'dashboard', slug: '' },
      journeyId: undefined
    })
  })

  it('sends a notification own path to the taken hub with its journey id', () => {
    expect(
      routeRequest({
        path: '/high-risk-plants/notifications/n1',
        overlays,
        ownPages
      })
    ).toEqual({
      overlay: plants,
      via: 'taken-page',
      page: { id: 'hub', slug: '', location: 'notification' },
      journeyId: 'n1'
    })
  })

  it('sends the set base and a notification own path to the pass-through when neither is taken', () => {
    const nothingTaken = () => ({ taken: [], added: [] })

    expect(
      routeRequest({
        path: '/high-risk-plants',
        overlays,
        ownPages: nothingTaken
      })
    ).toEqual({ overlay: plants, via: 'set-base' })
    expect(
      routeRequest({
        path: '/high-risk-plants/notifications/n1',
        overlays,
        ownPages: nothingTaken
      })
    ).toEqual({ overlay: plants, via: 'set-base' })
  })
})
