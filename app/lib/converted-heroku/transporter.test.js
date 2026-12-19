import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  expectOneLog,
  journeyContext
} from '../../../test-support/converted-journey-context'

const realData = require('./real-data')
const { returnToOverview } = require('./save-and-return')
const { transporterPageOf } = require('./transporter')

const { contextForPage } = journeyContext('sign-in-to-dashboard')

const [firstTransporter] = realData.transporters()

const onTransporterPage = ({ body = {}, data = {} } = {}) =>
  contextForPage('transporter', { body, data })

const modelOf = (page, ctx) => {
  const model = {}
  page.get(ctx, model)
  return model
}

const chosen = {
  transporterId: firstTransporter.id,
  transporter: { name: firstTransporter.name }
}

describe('the transporter page built with its options', () => {
  afterEach(() => vi.restoreAllMocks())

  const page = transporterPageOf({
    showsChosenTransporterSummary: true,
    addButtonBesideSearch: true,
    guidanceNeedsChosenLiveAnimals: true
  })

  it('sets showsChosenTransporterSummary on the model until Change is asked for', () => {
    const summary = modelOf(page, onTransporterPage({ data: chosen }))
    const changingCtx = {
      ...onTransporterPage({ data: chosen }),
      req: { query: { change: '1' } }
    }
    const changing = modelOf(page, changingCtx)

    expect(summary.showsChosenTransporterSummary).toBe(true)
    expect(changing.showsChosenTransporterSummary).toBe(false)
  })

  it('sets showsGuidance on the model only for a notification chosen as live animals', () => {
    const shown = (notificationType) =>
      modelOf(page, onTransporterPage({ data: { notificationType } }))
        .showsGuidance

    expect(shown('live-animals')).toBe(true)
    expect(shown(undefined)).toBe(false)
    expect(shown('germinal-products')).toBe(false)
  })

  it('sets addButtonBesideSearch on the model when the option is on', () => {
    expect(modelOf(page, onTransporterPage()).addButtonBesideSearch).toBe(true)
  })

  it('clears the chosen transporter and logs once when it is removed', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const ctx = onTransporterPage({
      body: { action: 'remove-transporter' },
      data: { ...chosen, notificationReference: 'GBN-1' }
    })

    const outcome = page.validate(ctx)
    const redirect = page.process(ctx, outcome.value)

    expect(ctx.data.transporter).toBeNull()
    expect(redirect).toEqual({ redirect: ctx.page.path })
    expectOneLog(
      info,
      'Chosen transporter removed',
      { transporterId: firstTransporter.id, reference: 'GBN-1' },
      ctx
    )
  })

  describe('choosing a transporter', () => {
    const submit = (ctx) => page.process(ctx, page.validate(ctx).value)

    it('keeps a listed transporter and returns to the overview', () => {
      const ctx = onTransporterPage({
        body: { transporterId: firstTransporter.id, action: 'hub' }
      })

      const outcome = submit(ctx)

      expect(ctx.data.transporterId).toBe(firstTransporter.id)
      expect(ctx.data.transporter.name).toBe(firstTransporter.name)
      expect(outcome).toEqual(returnToOverview(ctx))
      expect(outcome.redirect).toBeDefined()
    })

    it('clears the chosen transporter and logs once when the id is not listed', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const ctx = onTransporterPage({
        body: { transporterId: 'not-a-transporter' },
        data: chosen
      })

      submit(ctx)

      expect(ctx.data.transporterId).toBeNull()
      expect(ctx.data.transporter).toBeNull()
      expectOneLog(
        warn,
        'Unlisted transporter ignored, none kept',
        { transporterId: 'not-a-transporter' },
        ctx
      )
    })

    it.each(['', '   '])(
      'leaves the data unchanged and returns to the overview when the id is %j',
      (transporterId) => {
        const ctx = onTransporterPage({
          body: { transporterId, action: 'hub' },
          data: { ...chosen }
        })

        const outcome = submit(ctx)

        expect(ctx.data).toMatchObject(chosen)
        expect(outcome).toEqual(returnToOverview(ctx))
        expect(outcome.redirect).toBeDefined()
      }
    )
  })
})

describe('the transporter page built with no options', () => {
  it('leaves addButtonBesideSearch and showsChosenTransporterSummary off and showsGuidance on by default', () => {
    const model = modelOf(
      transporterPageOf(),
      onTransporterPage({ data: chosen })
    )

    expect(model).toMatchObject({
      showsGuidance: true,
      showsChosenTransporterSummary: false,
      addButtonBesideSearch: false
    })
  })
})
