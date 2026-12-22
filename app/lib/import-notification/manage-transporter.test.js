import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  expectOneLog,
  journeyContext,
  submitPage,
  transporterTypeFlowList,
  transporterTypeFlowSession
} from '../../../test-support/converted-journey-context'

const { readHerokuOnlyData } = require('../converted-heroku/heroku-only-data')
const { takeBannerChange } = require('../converted-heroku/success-banner')
const { TRANSPORTER_BANNER_KEY } = require('../converted-heroku/transporters')
const {
  changeTransporterPage,
  deleteTransporterPage
} = require('./manage-transporter')

const { contextForPage, pageAddressOf, pageWordsOf } = journeyContext(
  'import-notification'
)

const [northernIrelandTransporter] = readHerokuOnlyData(
  'transporters-northern-ireland'
)
const [greatBritainTransporter] = readHerokuOnlyData(
  'transporters-great-britain'
).transporters
const PRIVATE_TRANSPORTER_ID = 'aberdeen-livestock'

const changeErrors = pageWordsOf('change-transporter').errors

const onPage = (pageId, { manageTransporterId, body = {}, data } = {}) =>
  contextForPage(pageId, {
    body,
    query: { manageTransporterId },
    data:
      data ??
      transporterTypeFlowSession({
        chosen: northernIrelandTransporter,
        notificationReference: 'GBN-1'
      })
  })

const commercialForm = {
  transporterChangeAuthorisationNumber: 'UK/LISBURN/T1/00093009',
  transporterChangeName: 'Lagan Valley Haulage',
  transporterChangeAddressLine1: '14 Ballinderry Road',
  transporterChangeTownOrCity: 'Lisburn',
  transporterChangePostcode: 'bt28 2sa'
}

const privateForm = {
  transporterChangeName: 'Fiona MacLeod',
  transporterChangeAddressLine1: '1 High Street',
  transporterChangeTownOrCity: 'Aberdeen',
  transporterChangePostcode: 'AB1'
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('changing a transporter', () => {
  it('stores the change, keeps the chosen transporter in step, stores the updated banner, returns to its type and logs once', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const ctx = onPage('change-transporter', {
      manageTransporterId: northernIrelandTransporter.id,
      body: commercialForm
    })

    const outcome = submitPage(changeTransporterPage, ctx)

    expect(outcome).toEqual({
      redirect: `${pageAddressOf('transporter')}?type=commercial`
    })
    expect(
      transporterTypeFlowList(ctx.data).find(
        ({ id }) => id === northernIrelandTransporter.id
      )
    ).toMatchObject({
      name: 'Lagan Valley Haulage',
      approvalNumber: 'UK/LISBURN/T1/00093009',
      address: '14 Ballinderry Road, Lisburn, BT28 2SA'
    })
    expect(ctx.data.transporter.name).toBe('Lagan Valley Haulage')
    expect(takeBannerChange(ctx.data, TRANSPORTER_BANNER_KEY)).toEqual({
      name: 'Lagan Valley Haulage',
      kind: 'updated'
    })
    expectOneLog(
      info,
      'Transporter changed',
      { transporterId: northernIrelandTransporter.id, reference: 'GBN-1' },
      ctx
    )
  })

  it.each([
    ['authorisationNumber', 'transporterChangeAuthorisationNumber'],
    ['name', 'transporterChangeName'],
    ['addressLine1', 'transporterChangeAddressLine1'],
    ['townOrCity', 'transporterChangeTownOrCity']
  ])(
    "refuses a commercial transporter's missing %s with its page file message",
    (field, postedName) => {
      const ctx = onPage('change-transporter', {
        manageTransporterId: northernIrelandTransporter.id,
        body: { ...commercialForm, [postedName]: '' }
      })

      const outcome = submitPage(changeTransporterPage, ctx)

      expect(outcome.ok).toBe(false)
      expect(Object.keys(outcome.errors)).toEqual([field])
      expect(outcome.errors[field].text).toBe(changeErrors[field])
    }
  )

  it.each(['SW1A 1AA', 'BT1', ''])(
    'refuses the commercial postcode %j with the Northern Ireland postcode message',
    (postcode) => {
      const ctx = onPage('change-transporter', {
        manageTransporterId: northernIrelandTransporter.id,
        body: { ...commercialForm, transporterChangePostcode: postcode }
      })

      const outcome = submitPage(changeTransporterPage, ctx)

      expect(outcome.errors).toEqual({
        postcode: {
          text: changeErrors.northernIrelandPostcode,
          href: '#transporter-change-postcode'
        }
      })
    }
  )

  it('accepts a private postcode that is only given, and leaves email and phone optional', () => {
    vi.spyOn(console, 'info').mockImplementation(() => {})
    const ctx = onPage('change-transporter', {
      manageTransporterId: PRIVATE_TRANSPORTER_ID,
      body: privateForm
    })

    const outcome = submitPage(changeTransporterPage, ctx)

    expect(outcome).toEqual({
      redirect: `${pageAddressOf('transporter')}?type=private`
    })
  })

  it("refuses a private transporter's missing postcode with its page file message", () => {
    const ctx = onPage('change-transporter', {
      manageTransporterId: PRIVATE_TRANSPORTER_ID,
      body: { ...privateForm, transporterChangePostcode: '' }
    })

    const outcome = submitPage(changeTransporterPage, ctx)

    expect(outcome.errors.postcode.text).toBe(changeErrors.postcode)
  })

  it("fills the form from the transporter's saved details", () => {
    const ctx = onPage('change-transporter', {
      manageTransporterId: northernIrelandTransporter.id
    })
    const model = {}

    changeTransporterPage.get(ctx, model)

    expect(model.fields.postcode.value).toBe(
      northernIrelandTransporter.details.postcode
    )
    expect(model.fields.authorisationNumber.value).toBe(
      northernIrelandTransporter.approvalNumber
    )
    expect(model.backLink).toBe(
      `${pageAddressOf('transporter')}?type=commercial`
    )
  })

  it("fills a snapshot transporter's address fields from its address, leaving out its country", () => {
    const ctx = onPage('change-transporter', {
      manageTransporterId: PRIVATE_TRANSPORTER_ID
    })
    const model = {}

    changeTransporterPage.get(ctx, model)

    const valueOf = (field) => model.fields[field].value
    expect({
      addressLine1: valueOf('addressLine1'),
      addressLine2: valueOf('addressLine2'),
      townOrCity: valueOf('townOrCity'),
      county: valueOf('county'),
      postcode: valueOf('postcode')
    }).toEqual({
      addressLine1: '12 Harbour Road',
      addressLine2: '',
      townOrCity: 'Aberdeen',
      county: 'Aberdeenshire',
      postcode: 'AB11 5DQ'
    })
  })
})

describe('deleting a transporter', () => {
  it('drops the transporter from the list, clears it when chosen, stores the deleted banner, returns to its type and logs once', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const ctx = onPage('delete-transporter', {
      manageTransporterId: northernIrelandTransporter.id
    })

    const outcome = submitPage(deleteTransporterPage, ctx)

    expect(outcome).toEqual({
      redirect: `${pageAddressOf('transporter')}?type=commercial`
    })
    expect(transporterTypeFlowList(ctx.data).map(({ id }) => id)).not.toContain(
      northernIrelandTransporter.id
    )
    expect(ctx.data.transporter).toBeNull()
    expect(takeBannerChange(ctx.data, TRANSPORTER_BANNER_KEY)).toEqual({
      name: northernIrelandTransporter.name,
      kind: 'deleted'
    })
    expectOneLog(
      info,
      'Transporter deleted',
      {
        transporterId: northernIrelandTransporter.id,
        reference: 'GBN-1',
        chosenCleared: true
      },
      ctx
    )
  })

  it("summarises a Northern Ireland transporter with its page file's Northern Ireland approver", () => {
    const words = pageWordsOf('delete-transporter')
    const ctx = onPage('delete-transporter', {
      manageTransporterId: northernIrelandTransporter.id
    })
    const model = {}

    deleteTransporterPage.get(ctx, model)

    expect(model.summaryRows).toEqual([
      {
        key: { text: words.summary.name },
        value: { text: northernIrelandTransporter.name }
      },
      {
        key: { text: words.summary.address },
        value: { text: northernIrelandTransporter.address }
      },
      {
        key: { text: words.summary.approvalNumber },
        value: { text: northernIrelandTransporter.approvalNumber }
      },
      {
        key: { text: words.summary.approvedBy },
        value: { text: words.approvedBy }
      }
    ])
  })
})

describe.each([
  ['change-transporter', changeTransporterPage],
  ['delete-transporter', deleteTransporterPage]
])('the %s page', (pageId, page) => {
  const unmanageableTransporterCases = [
    ['an unknown transporter', 'not-a-transporter', undefined],
    ['a Great Britain transporter', greatBritainTransporter.id, undefined],
    [
      'a Northern Ireland transporter with the flow off',
      northernIrelandTransporter.id,
      {}
    ]
  ]

  it.each(unmanageableTransporterCases)(
    'redirects a visitor managing %s to the transporter page on opening and warns once with its id',
    (description, transporterId, data) => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const ctx = onPage(pageId, { manageTransporterId: transporterId, data })

      expect(page.load(ctx)).toEqual({
        redirect: pageAddressOf('transporter')
      })
      expectOneLog(
        warn,
        'Transporter not manageable, redirected to the transporter page',
        { transporterId, reference: ctx.data.notificationReference },
        ctx
      )
    }
  )

  it.each(unmanageableTransporterCases)(
    'redirects a visitor managing %s to the transporter page on submitting, warns once with its id and stores no change or deletion',
    (description, transporterId, data) => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const ctx = onPage(pageId, {
        manageTransporterId: transporterId,
        body: commercialForm,
        data
      })

      expect(submitPage(page, ctx)).toEqual({
        redirect: pageAddressOf('transporter')
      })
      expectOneLog(
        warn,
        'Transporter not manageable, redirected to the transporter page',
        { transporterId, reference: ctx.data.notificationReference },
        ctx
      )
      expect(ctx.data.transporterEdits).toBeUndefined()
      expect(ctx.data.deletedTransporterIds).toBeUndefined()
    }
  )
})
