import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  expectOneLog,
  journeyContext,
  snapshotCommercialTransporter,
  submitPage,
  transporterTypeFlowSession
} from '../../../test-support/converted-journey-context'

const { readHerokuOnlyData } = require('./heroku-only-data')
const realData = require('./real-data')
const { returnToOverview } = require('./save-and-return')
const { transporterPageOf } = require('./transporter')

const { contextForPage } = journeyContext('sign-in-to-dashboard')

const [firstTransporter] = realData.transporters()

const onTransporterPage = ({ body = {}, data = {}, query = {} } = {}) =>
  contextForPage('transporter', { body, data, query })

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
    const changing = modelOf(
      page,
      onTransporterPage({ data: chosen, query: { change: '1' } })
    )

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
    it('keeps a listed transporter and returns to the overview', () => {
      const ctx = onTransporterPage({
        body: { transporterId: firstTransporter.id, action: 'hub' }
      })

      const outcome = submitPage(page, ctx)

      expect(ctx.data.transporterId).toBe(firstTransporter.id)
      expect(ctx.data.transporter.name).toBe(firstTransporter.name)
      expect(outcome).toEqual(returnToOverview(ctx))
      expect(outcome.redirect).toBeDefined()
    })

    it('clears the chosen transporter and logs once when the id is not listed', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const ctx = onTransporterPage({
        body: { transporterId: 'not-a-transporter' },
        data: { ...chosen, notificationReference: 'GBN-1' }
      })

      submitPage(page, ctx)

      expect(ctx.data.transporterId).toBeNull()
      expect(ctx.data.transporter).toBeNull()
      expectOneLog(
        warn,
        'Unlisted transporter ignored, none kept',
        { transporterId: 'not-a-transporter', reference: 'GBN-1' },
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

        const outcome = submitPage(page, ctx)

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

describe('the transporter page offering the transporter type flow', () => {
  afterEach(() => vi.restoreAllMocks())

  const flowJourney = journeyContext('import-notification')
  const page = transporterPageOf({
    showsChosenTransporterSummary: true,
    offersTransporterTypeFlow: true
  })
  const typeQuestionAddress = flowJourney.pageAddressOf('transporter-type')
  const transporterPageAddress = flowJourney.pageAddressOf('transporter')
  const [northernIrelandTransporter] = readHerokuOnlyData(
    'transporters-northern-ireland'
  )

  const flowPage = ({ data = {}, query = {}, body = {} } = {}) =>
    flowJourney.contextForPage('transporter', {
      data: { notificationReference: 'GBN-1', ...data },
      query,
      body
    })

  it('switches the flow on with ?transporter-design=new and sends a visitor with no transporter to the type question, logging the switch and the redirect', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const ctx = flowPage({ query: { 'transporter-design': 'new' } })
    const logOf = (details) => ({
      journeyId: ctx.journey.id,
      pageId: ctx.page.id,
      reference: 'GBN-1',
      ...details
    })

    const outcome = page.load(ctx)

    expect(ctx.data.transporterTypeFlow).toBe(true)
    expect(outcome).toEqual({ redirect: typeQuestionAddress })
    expect(info.mock.calls).toEqual([
      [
        'Transporter type flow switched for the session',
        logOf({ choice: 'new' })
      ],
      ['Transporter page sent to the transporter type question', logOf({})]
    ])
  })

  it('switches the flow off with ?transporter-design=original, logs once and lists every transporter', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const ctx = flowPage({
      data: transporterTypeFlowSession(),
      query: { 'transporter-design': 'original' }
    })

    const outcome = page.load(ctx)
    const model = modelOf(page, ctx)

    expect(outcome).toBeUndefined()
    expect(ctx.data.transporterTypeFlow).toBe(false)
    expect(model.typeList).toBeUndefined()
    expect(model.transporters.map(({ id }) => id)).toEqual(
      realData.transporters().map(({ id }) => id)
    )
    expectOneLog(
      info,
      'Transporter type flow switched for the session',
      { reference: 'GBN-1', choice: 'original' },
      ctx
    )
  })

  it('shows the chosen transporter as a summary, with no redirect, when no Change is asked for', () => {
    const ctx = flowPage({
      data: transporterTypeFlowSession({ chosen: northernIrelandTransporter })
    })

    expect(page.load(ctx)).toBeUndefined()
    const model = modelOf(page, ctx)
    expect(model.showsChosenTransporterSummary).toBe(true)
    expect(model.chosenTransporter.name).toBe(northernIrelandTransporter.name)
    expect(model.typeList).toBeUndefined()
  })

  it("lists the chosen transporter's type on ?change=1", () => {
    const ctx = flowPage({
      data: transporterTypeFlowSession({ chosen: northernIrelandTransporter }),
      query: { change: '1' }
    })

    expect(page.load(ctx)).toBeUndefined()
    expect(modelOf(page, ctx).typeList.transporterType).toBe('commercial')
  })

  it('shows the chosen transporter as a summary, not a type list, on ?change=0', () => {
    const ctx = flowPage({
      data: transporterTypeFlowSession({ chosen: northernIrelandTransporter }),
      query: { change: '0' }
    })

    expect(page.load(ctx)).toBeUndefined()
    const model = modelOf(page, ctx)
    expect(model.showsChosenTransporterSummary).toBe(true)
    expect(model.typeList).toBeUndefined()
  })

  it('sends a visitor with a chosen transporter to the type question on ?change-type=1', () => {
    vi.spyOn(console, 'info').mockImplementation(() => {})
    const ctx = flowPage({
      data: transporterTypeFlowSession({ chosen: northernIrelandTransporter }),
      query: { 'change-type': '1' }
    })

    expect(page.load(ctx)).toEqual({ redirect: typeQuestionAddress })
  })

  it('lists only private transporters on ?type=private, each with its contact lines and its Change and Delete addresses and no details address', () => {
    const ctx = flowPage({
      data: transporterTypeFlowSession(),
      query: { type: 'private' }
    })

    const model = modelOf(page, ctx)

    expect(model.backLink).toBe(`${transporterPageAddress}?change-type=1`)
    expect(model.addTransporterHref).toBe(
      flowJourney.pageAddressOf('transporter-add-private')
    )
    expect(model.typeList.words).toEqual(
      flowJourney.pageWordsOf('transporter').typeLists.private
    )
    expect(model.transporters.map(({ type }) => type)).toEqual(
      model.transporters.map(() => 'Private')
    )
    const aberdeen = model.transporters.find(
      ({ id }) => id === 'aberdeen-livestock'
    )
    expect(aberdeen).toMatchObject({
      name: 'Fiona MacLeod',
      contactLines: {
        phone: '01632 960184',
        email: 'fiona.macleod@example.com'
      },
      changeHref: `${flowJourney.pageAddressOf('change-transporter')}?manageTransporterId=aberdeen-livestock`,
      deleteHref: `${flowJourney.pageAddressOf('delete-transporter')}?manageTransporterId=aberdeen-livestock`
    })
    for (const row of model.transporters) {
      expect(row).not.toHaveProperty('viewHref')
    }
  })

  it('lists the commercial transporters on ?type=commercial, with Change and Delete and the Northern Ireland approver key only on Northern Ireland ones', () => {
    const ctx = flowPage({
      data: transporterTypeFlowSession(),
      query: { type: 'commercial' }
    })

    const listed = modelOf(page, ctx).transporters
    const listedOf = (transporterId) =>
      listed.find(({ id }) => id === transporterId)

    expect(listedOf(northernIrelandTransporter.id)).toMatchObject({
      approvalNumber: northernIrelandTransporter.approvalNumber,
      approverKey: 'northernIreland',
      manageable: true
    })
    expect(listedOf(northernIrelandTransporter.id).changeHref).toBeDefined()
    expect(listedOf('pennine-livestock-haulage')).toMatchObject({
      approverKey: 'greatBritain',
      manageable: false
    })
    expect(listedOf(snapshotCommercialTransporter().id)).toMatchObject({
      approverKey: 'greatBritain',
      manageable: false
    })
    expect(
      listedOf(snapshotCommercialTransporter().id).changeHref
    ).toBeUndefined()
  })

  it('holds the search text in the field and lists only the matching transporters on ?search=', () => {
    const ctx = flowPage({
      data: transporterTypeFlowSession(),
      query: { type: 'commercial', search: 'Lagan' }
    })

    const model = modelOf(page, ctx)

    expect(model.typeList.searchQuery).toBe('Lagan')
    expect(model.transporters.map(({ id }) => id)).toEqual([
      northernIrelandTransporter.id
    ])
  })

  it('keeps a transporter listed only in the flow and returns to the overview on Save and return', () => {
    const ctx = flowPage({
      data: transporterTypeFlowSession(),
      body: { transporterId: northernIrelandTransporter.id, action: 'hub' }
    })

    const outcome = page.process(ctx, page.validate(ctx).value)

    expect(ctx.data.transporterId).toBe(northernIrelandTransporter.id)
    expect(outcome).toEqual(returnToOverview(ctx))
  })

  it('ignores ?transporter-design=new and lists every transporter when built without the option', () => {
    const ctx = flowPage({ query: { 'transporter-design': 'new' } })
    const plainPage = transporterPageOf({ showsChosenTransporterSummary: true })

    const outcome = plainPage.load(ctx)
    const model = modelOf(plainPage, ctx)

    expect(outcome).toBeUndefined()
    expect(ctx.data.transporterTypeFlow).toBeUndefined()
    expect(model.transporters.map(({ id }) => id)).toEqual(
      realData.transporters().map(({ id }) => id)
    )
  })
})
