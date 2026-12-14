import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'

const fs = require('fs')
const path = require('path')
const { trackTempDirs } = require('../../../test-support/content-folder')
const {
  classifyResponse,
  isLedgerResponse,
  readLedger,
  recordEvent,
  recordResponse
} = require('./ledger')

const { tempDir, removeAll } = trackTempDirs()

const NOTIFICATION = '/high-risk-plants/notifications/n1'
const overlay = { id: 'high-risk-plants', setBase: '/high-risk-plants' }
const rows = [
  { id: 'commodities', slug: 'commodities' },
  { id: 'commodity-details', slug: 'commodities/details' },
  { id: 'commodity-type', slug: 'commodity-type' },
  { id: 'arrival-status', slug: 'arrival-status' }
]
const normalBranches = [{ from: 'commodities', to: 'commodity-details' }]

const classify = (response) =>
  classifyResponse({ overlay, rows, normalBranches, ...response })

const overlayWithFolder = (pin = 'a'.repeat(40)) => {
  const overlaysDir = tempDir('overlays')
  fs.mkdirSync(path.join(overlaysDir, 'high-risk-plants'))
  return { ...overlay, pin, overlaysDir }
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  removeAll()
  vi.restoreAllMocks()
})

describe('#classifyResponse', () => {
  it('names a POST answered 400 as a refused answer on that page', () => {
    expect(
      classify({
        method: 'POST',
        path: `${NOTIFICATION}/arrival-status`,
        status: 400
      })
    ).toEqual({
      kind: 'refused-answer',
      page: 'arrival-status',
      detail: '',
      journeyId: 'n1'
    })
  })

  it('names a GET sent on to another page of the notification as a guard redirect from and to those pages', () => {
    expect(
      classify({
        method: 'GET',
        path: `${NOTIFICATION}/arrival-status`,
        status: 302,
        location: `${NOTIFICATION}/commodity-type?from=trail`
      })
    ).toEqual({
      kind: 'guard-redirect',
      page: 'arrival-status',
      detail: 'commodity-type',
      journeyId: 'n1'
    })
  })

  it('records nothing for a GET sent along a normal branch of the set', () => {
    expect(
      classify({
        method: 'GET',
        path: `${NOTIFICATION}/commodities`,
        status: 302,
        location: `${NOTIFICATION}/commodities/details`
      })
    ).toBeNull()
  })

  it('records nothing for a GET sent out of the notification', () => {
    expect(
      classify({
        method: 'GET',
        path: `${NOTIFICATION}/arrival-status`,
        status: 302,
        location: '/high-risk-plants'
      })
    ).toBeNull()
  })
})

describe('#recordEvent', () => {
  it('counts ten identical events as one entry with the last journey id', () => {
    const running = overlayWithFolder()
    const event = {
      kind: 'guard-redirect',
      page: 'arrival-status',
      detail: 'commodity-type'
    }

    for (let seen = 1; seen <= 10; seen++) {
      recordEvent(running, { ...event, journeyId: `n${seen}` })
    }

    expect(readLedger(running)).toEqual([
      expect.objectContaining({ ...event, count: 10, journeyId: 'n10' })
    ])
  })

  it('keeps an entry of another pin in the file and out of the running pin entries', () => {
    const earlier = overlayWithFolder('b'.repeat(40))
    const running = { ...earlier, pin: 'c'.repeat(40) }
    const event = { kind: 'refused-answer', page: 'origin', detail: '' }
    recordEvent(earlier, event)
    recordEvent(running, event)

    const pinsInFile = readLedger(running).map(({ pin }) => pin)

    expect(pinsInFile).toEqual(['b'.repeat(40), 'c'.repeat(40)])
  })

  it('warns with the error and carries on when the ledger cannot be written', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const running = { ...overlay, overlaysDir: tempDir('missing') }

    recordEvent(running, { kind: 'refused-answer', page: 'origin', detail: '' })

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('high-risk-plants'),
      expect.any(Error)
    )
  })
})

describe('#isLedgerResponse', () => {
  it.each([
    ['a POST answered 400', 'POST', 400, true],
    ['a GET answered 302', 'GET', 302, true],
    ['a POST answered 302', 'POST', 302, false],
    ['a GET answered 200', 'GET', 200, false],
    ['a POST answered 500', 'POST', 500, false]
  ])('says %s is %s', (_title, method, status, expected) => {
    expect(isLedgerResponse({ method, status })).toBe(expected)
  })
})

describe('#recordResponse', () => {
  const runningWithInventory = () => {
    const running = overlayWithFolder()
    const inventoryFile = path.join(running.overlaysDir, 'inventory.json')
    fs.writeFileSync(inventoryFile, JSON.stringify(rows))
    return { ...running, inventoryFile }
  }

  it('records nothing for a POST answered 302', () => {
    const running = runningWithInventory()

    recordResponse({
      overlay: running,
      method: 'POST',
      path: `${NOTIFICATION}/arrival-status`,
      status: 302,
      location: `${NOTIFICATION}/arrival-details`
    })

    expect(readLedger(running)).toEqual([])
  })

  it('logs one warn line with the overlay, pin, page, notification, kind and real status for a guard redirect', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const running = runningWithInventory()

    recordResponse({
      overlay: running,
      method: 'GET',
      path: `${NOTIFICATION}/arrival-status`,
      status: 302,
      location: `${NOTIFICATION}/commodity-type`
    })

    expect(warn.mock.calls).toEqual([
      [
        `Overlay high-risk-plants at pin ${running.pin}: ledger guard-redirect on page arrival-status, notification n1, real status 302`
      ]
    ])
  })

  it('logs one warn line for a refused answer', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const running = runningWithInventory()

    recordResponse({
      overlay: running,
      method: 'POST',
      path: `${NOTIFICATION}/arrival-status`,
      status: 400
    })

    expect(warn.mock.calls).toEqual([
      [
        `Overlay high-risk-plants at pin ${running.pin}: ledger refused-answer on page arrival-status, notification n1, real status 400`
      ]
    ])
  })

  it('records a guard redirect against the pin the overlay runs, reading page ids from its inventory', () => {
    const running = runningWithInventory()

    recordResponse({
      overlay: running,
      method: 'GET',
      path: `${NOTIFICATION}/arrival-status`,
      status: 302,
      location: `${NOTIFICATION}/commodity-type`
    })

    expect(readLedger(running)).toEqual([
      expect.objectContaining({
        kind: 'guard-redirect',
        page: 'arrival-status',
        detail: 'commodity-type',
        pin: running.pin,
        count: 1
      })
    ])
  })
})
