import { describe, expect, it, vi } from 'vitest'

const { readHerokuOnlyData } = require('./heroku-only-data')
const {
  CHED_REFERENCE_FORMAT,
  GBN_REFERENCE_FORMAT,
  isReferenceDrawnBeforeType,
  matchDraftReferenceToFormat,
  recordReferenceDrawnBeforeType
} = require('./draft-reference')

const GBN_FORMAT = /^GBN-AG-26-[A-Z0-9]{6}$/
const REPEATED_DRAWS = 40

const randomGivingCode = (code) =>
  (parseInt(code, 36) + 0.5) / 36 ** code.length

describe('the draft notification reference', () => {
  it('is made in the GBN format when the session has none', () => {
    const data = {}

    matchDraftReferenceToFormat(data)

    expect(data.notificationReference).toMatch(GBN_FORMAT)
  })

  it('keeps the reference the session already has', () => {
    const data = { notificationReference: 'GBN-AG-26-KEPT01' }

    matchDraftReferenceToFormat(data)

    expect(data.notificationReference).toBe('GBN-AG-26-KEPT01')
  })

  it('replaces a reference that is not in the GBN format', () => {
    const data = { notificationReference: 'GB.2026.7000001-ABC' }

    matchDraftReferenceToFormat(data)

    expect(data.notificationReference).toMatch(GBN_FORMAT)
  })

  it('keeps drawing until the reference is unused, however many draws are taken', () => {
    const takenCode = 'TAKEN1'
    const takenReference = `GBN-AG-26-${takenCode}`
    const random = vi.spyOn(Math, 'random')
    for (let draw = 0; draw < REPEATED_DRAWS; draw += 1) {
      random.mockReturnValueOnce(randomGivingCode(takenCode))
    }
    const data = { draftNotifications: [{ reference: takenReference }] }

    matchDraftReferenceToFormat(data)
    random.mockRestore()

    expect(data.notificationReference).toMatch(GBN_FORMAT)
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

    matchDraftReferenceToFormat(data)
    random.mockRestore()

    expect(data.notificationReference).toMatch(GBN_FORMAT)
    expect(data.notificationReference).not.toBe(takenReference)
  })
})

describe('the draft notification reference in the CHED format', () => {
  const matchToChedFormat = (data) =>
    matchDraftReferenceToFormat(data, { format: CHED_REFERENCE_FORMAT })

  const randomGivingSequence = (sequence) =>
    (sequence - 7000000 + 0.5) / 3000000

  it.each([
    ['live animals', 'live-animals', /^GB\.2026\.\d{7} - CHEDA$/],
    ['germinal products', 'germinal-products', /^GB\.2026\.\d{7} - CHEDP$/]
  ])(
    'is made with the year, a 7 digit sequence and the type of %s',
    (_, notificationType, expectedFormat) => {
      const data = { notificationType }

      matchToChedFormat(data)

      expect(data.notificationReference).toMatch(expectedFormat)
    }
  )

  it('draws its sequence from 7000000 up to 9999999', () => {
    const random = vi
      .spyOn(Math, 'random')
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0.9999999)
    const first = { notificationType: 'live-animals' }
    const last = { notificationType: 'live-animals' }

    matchToChedFormat(first)
    matchToChedFormat(last)
    random.mockRestore()

    expect([first, last].map((data) => data.notificationReference)).toEqual([
      'GB.2026.7000000 - CHEDA',
      'GB.2026.9999999 - CHEDA'
    ])
  })

  it('keeps a reference already in the format, whatever the type', () => {
    const data = {
      notificationType: 'germinal-products',
      notificationReference: 'GB.2026.7123456 - CHEDA'
    }

    matchToChedFormat(data)

    expect(data.notificationReference).toBe('GB.2026.7123456 - CHEDA')
  })

  it('replaces a reference in the GBN format', () => {
    const data = {
      notificationType: 'live-animals',
      notificationReference: 'GBN-AG-26-KEPT01'
    }

    matchToChedFormat(data)

    expect(data.notificationReference).toMatch(/^GB\.2026\.\d{7} - CHEDA$/)
  })

  it('gives a draft with no notification type a CHEDA reference in the CHED format', () => {
    const data = {
      notificationType: null,
      notificationReference: 'GBN-AG-26-KEPT01'
    }

    matchToChedFormat(data)

    expect(data.notificationReference).toMatch(/^GB\.2026\.\d{7} - CHEDA$/)
  })

  it.each([
    ['the first example notification in the CHED format', {}, 7963913],
    [
      'a draft',
      { draftNotifications: [{ reference: 'GB.2026.7100000 - CHEDA' }] },
      7100000
    ],
    [
      'a submitted notification',
      { submittedNotifications: [{ reference: 'GB.2026.7200000 - CHEDA' }] },
      7200000
    ]
  ])('never equals the reference of %s', (_, data, takenSequence) => {
    const random = vi
      .spyOn(Math, 'random')
      .mockReturnValueOnce(randomGivingSequence(takenSequence))
    const session = { ...data, notificationType: 'live-animals' }

    matchToChedFormat(session)
    random.mockRestore()

    expect(session.notificationReference).toMatch(/^GB\.2026\.\d{7} - CHEDA$/)
    expect(session.notificationReference).not.toBe(
      `GB.2026.${takenSequence} - CHEDA`
    )
  })
})

describe('recording the reference drawn before the type', () => {
  const drawAndRecord = (data, format) => {
    matchDraftReferenceToFormat(data, { format })
    recordReferenceDrawnBeforeType(data, { format })
  }

  it('counts a reference drawn in the CHED format while the notification has no type as drawn before the type, until another reference replaces it', () => {
    const data = { notificationType: null }

    drawAndRecord(data, CHED_REFERENCE_FORMAT)
    const drawnBeforeType = isReferenceDrawnBeforeType(data)
    data.notificationReference = 'GB.2026.7123456 - CHEDA'

    expect(drawnBeforeType).toBe(true)
    expect(isReferenceDrawnBeforeType(data)).toBe(false)
  })

  it('records nothing for a reference drawn for a notification type', () => {
    const data = { notificationType: 'live-animals' }

    drawAndRecord(data, CHED_REFERENCE_FORMAT)

    expect(data.referenceDrawnBeforeType).toBeUndefined()
  })

  it('records nothing for a reference drawn in the GBN format while the notification has no type', () => {
    const data = { notificationType: null }

    drawAndRecord(data, GBN_REFERENCE_FORMAT)

    expect(data.referenceDrawnBeforeType).toBeUndefined()
  })

  it('records nothing when matching the reference alone', () => {
    const data = { notificationType: null }

    matchDraftReferenceToFormat(data, { format: CHED_REFERENCE_FORMAT })

    expect(isReferenceDrawnBeforeType(data)).toBe(false)
  })
})
