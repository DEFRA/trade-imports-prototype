import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { readSeededPageForm } from './page-form'

const {
  startStandInRealFrontend
} = require('../../../test-support/stand-in-real-frontend')

const frontends = []

const overlayOf = async () => {
  const frontend = await startStandInRealFrontend()
  frontends.push(frontend)
  return {
    id: 'high-risk-plants',
    setBase: '/high-risk-plants',
    port: frontend.port
  }
}

const seeder = (seeded) => async () => ({
  seeded,
  setCookies: ['sid=1; Path=/', 'known=2; Path=/; HttpOnly']
})

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
})

afterEach(async () => {
  await Promise.all(frontends.splice(0).map((frontend) => frontend.close()))
  vi.restoreAllMocks()
})

describe('#readSeededPageForm', () => {
  it('reads the form of the first unsubmitted seeded notification, not a submitted one', async () => {
    const overlay = await overlayOf()

    const outcome = await readSeededPageForm({
      overlay,
      row: { id: 'arrival-status', slug: 'arrival-status' },
      seedExamples: seeder([
        { name: 'done', journeyId: 'submitted-one', submitted: true },
        { name: 'draft', journeyId: 'n1', submitted: false }
      ])
    })

    expect(outcome.seeded.journeyId).toBe('n1')
    expect(outcome.form.fields[0]).toMatchObject({
      name: 'arrivalStatus',
      kind: 'radios'
    })
  })

  it('answers the real status and location when the page does not render', async () => {
    const overlay = await overlayOf()

    const outcome = await readSeededPageForm({
      overlay,
      row: { id: 'guarded', slug: 'entry-guarded' },
      seedExamples: seeder([
        { name: 'draft', journeyId: 'n1', submitted: false }
      ])
    })

    expect(outcome.refusal).toEqual({
      status: 302,
      location: '/high-risk-plants'
    })
  })

  it('refuses when no unsubmitted notification was seeded', async () => {
    const overlay = await overlayOf()

    await expect(
      readSeededPageForm({
        overlay,
        row: { id: 'arrival-status', slug: 'arrival-status' },
        seedExamples: seeder([
          { name: 'done', journeyId: 'x', submitted: true }
        ])
      })
    ).rejects.toThrow('seeded no unsubmitted notification')
  })

  it.each([
    ['dashboard', { id: 'dashboard', slug: '' }, '/high-risk-plants'],
    [
      'hub',
      { id: 'hub', slug: '', location: 'notification' },
      '/high-risk-plants/notifications/n1'
    ]
  ])(
    'reads the form of the %s at the path it is served at',
    async (_, row, servedPath) => {
      const overlay = await overlayOf()

      const outcome = await readSeededPageForm({
        overlay,
        row,
        seedExamples: seeder([
          { name: 'draft', journeyId: 'n1', submitted: false }
        ])
      })

      expect(outcome.form.fields[0].name).toBe('arrivalStatus')
      expect(frontends[0].journeyPage.gets).toEqual([servedPath])
    }
  )
})
