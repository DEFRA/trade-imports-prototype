import { describe, expect, it, vi } from 'vitest'

const { readHerokuOnlyData } = require('../converted-heroku/heroku-only-data')
const { ensureDraftReference } = require('./draft-reference')

const FORMAT = /^GBN-AG-26-[A-Z0-9]{6}$/
const REPEATED_DRAWS = 40

const randomGivingCode = (code) =>
  (parseInt(code, 36) + 0.5) / 36 ** code.length

describe('the draft notification reference', () => {
  it('is made in the root version format when the session has none', () => {
    const data = {}

    ensureDraftReference(data)

    expect(data.notificationReference).toMatch(FORMAT)
  })

  it('keeps the reference the session already has', () => {
    const data = { notificationReference: 'GBN-AG-26-KEPT01' }

    ensureDraftReference(data)

    expect(data.notificationReference).toBe('GBN-AG-26-KEPT01')
  })

  it('replaces a reference that is not in the root version format', () => {
    const data = { notificationReference: 'GB.2026.7000001-ABC' }

    ensureDraftReference(data)

    expect(data.notificationReference).toMatch(FORMAT)
  })

  it('keeps drawing until the reference is unused, however many draws are taken', () => {
    const takenCode = 'TAKEN1'
    const takenReference = `GBN-AG-26-${takenCode}`
    const random = vi.spyOn(Math, 'random')
    for (let draw = 0; draw < REPEATED_DRAWS; draw += 1) {
      random.mockReturnValueOnce(randomGivingCode(takenCode))
    }
    const data = { draftNotifications: [{ reference: takenReference }] }

    ensureDraftReference(data)
    random.mockRestore()

    expect(data.notificationReference).toMatch(FORMAT)
    expect(data.notificationReference).not.toBe(takenReference)
  })

  it.each([
    [
      'a dashboard notification',
      {},
      readHerokuOnlyData('dashboard-notifications').notifications[0].reference
    ],
    [
      'a dashboard example',
      {},
      Object.values(readHerokuOnlyData('dashboard-notification-examples'))[0]
        .reference
    ],
    [
      'a draft',
      { draftNotifications: [{ reference: 'GBN-AG-26-DRAFT1' }] },
      'GBN-AG-26-DRAFT1'
    ],
    [
      'a submitted notification',
      { submittedNotifications: [{ reference: 'GBN-AG-26-SENT01' }] },
      'GBN-AG-26-SENT01'
    ]
  ])('never equals the reference of %s', (_, data, takenReference) => {
    const takenCode = takenReference.slice(-6)
    const random = vi
      .spyOn(Math, 'random')
      .mockReturnValueOnce(randomGivingCode(takenCode))

    ensureDraftReference(data)
    random.mockRestore()

    expect(data.notificationReference).toMatch(FORMAT)
    expect(data.notificationReference).not.toBe(takenReference)
  })
})
