import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  expectOneLog,
  journeyContext,
  submitPage,
  transporterTypeFlowSession
} from '../../../test-support/converted-journey-context'

const { transporterTypePage } = require('./transporter-type')

const { contextForPage, pageAddressOf, pageWordsOf } = journeyContext(
  'import-notification'
)

const onTypeQuestion = ({ body = {}, data = {} } = {}) =>
  contextForPage('transporter-type', {
    body,
    data: transporterTypeFlowSession({
      notificationReference: 'GBN-1',
      ...data
    })
  })

afterEach(() => {
  vi.restoreAllMocks()
})

describe('the transporter type question', () => {
  it.each(['commercial', 'private'])(
    'sends a visitor who chose %s to that type of transporters and logs once',
    (transporterType) => {
      const info = vi.spyOn(console, 'info').mockImplementation(() => {})
      const ctx = onTypeQuestion({ body: { transporterType } })

      const outcome = submitPage(transporterTypePage, ctx)

      expect(outcome).toEqual({
        redirect: `${pageAddressOf('transporter')}?type=${transporterType}`
      })
      expectOneLog(
        info,
        'Transporter type chosen, sent to its transporters',
        { transporterType, reference: 'GBN-1' },
        ctx
      )
    }
  )

  it("refuses no type with the page file's message and logs nothing", () => {
    const info = vi.spyOn(console, 'info')
    const warn = vi.spyOn(console, 'warn')

    const outcome = submitPage(transporterTypePage, onTypeQuestion())

    expect(outcome.ok).toBe(false)
    expect(outcome.errors.transporterType.text).toBe(
      pageWordsOf('transporter-type').errors.transporterType
    )
    expect(info).not.toHaveBeenCalled()
    expect(warn).not.toHaveBeenCalled()
  })

  it('returns to the overview on Save and return with no type', () => {
    const ctx = onTypeQuestion({ body: { action: 'hub' } })

    const outcome = submitPage(transporterTypePage, ctx)

    expect(outcome).toEqual({ redirect: pageAddressOf('notification-hub') })
  })

  it('sends a visitor with the flow off to the transporter page and warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = contextForPage('transporter-type', {
      data: { notificationReference: 'GBN-1' }
    })

    expect(transporterTypePage.load(ctx)).toEqual({
      redirect: pageAddressOf('transporter')
    })
    expectOneLog(
      warn,
      'Transporter type flow off, redirected to the transporter page',
      { reference: 'GBN-1' },
      ctx
    )
  })

  it('opens for a visitor who switches the flow on with ?transporter-design=new', () => {
    vi.spyOn(console, 'info').mockImplementation(() => {})
    const ctx = contextForPage('transporter-type', {
      data: {},
      query: { 'transporter-design': 'new' }
    })

    expect(transporterTypePage.load(ctx)).toBeUndefined()
  })

  it("checks the chosen transporter's type", () => {
    const ctx = onTypeQuestion({
      data: {
        transporterId: 'aberdeen-livestock',
        transporter: { name: 'Fiona MacLeod', type: 'Private' }
      }
    })
    const model = {}

    transporterTypePage.get(ctx, model)

    expect(
      model.transporterTypeItems.map(({ value, checked }) => [value, checked])
    ).toEqual([
      ['commercial', false],
      ['private', true]
    ])
  })
})
