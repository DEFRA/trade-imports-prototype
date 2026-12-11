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
