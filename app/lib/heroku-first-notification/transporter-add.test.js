import { afterEach, describe, expect, it, vi } from 'vitest'
import { expectOneLog } from '../../../test-support/converted-journey-context'
import {
  contextForPage,
  expectUnlistedAnswerWarning,
  pageAddressOf
} from '../../../test-support/heroku-first-notification-context'

const {
  transporterAddPage,
  transporterAddPrivatePage,
  transporterAddCommercialPage
} = require('./transporter-add')

const privateForm = {
  transporterPrivateName: 'Jo Haulier',
  transporterPrivateAddressLine1: '2 Mill Lane',
  transporterPrivateTownOrCity: 'York',
  transporterPrivatePostcode: 'YO1 1AA',
  transporterPrivateCountry: 'United Kingdom',
  transporterPrivateEmail: 'jo@example.com',
  transporterPrivatePhone: '01904 000000'
}

const commercialForm = {
  transporterCommercialAuthorisationNumber: 'NI-1234',
  transporterCommercialName: 'Acme Hauliers',
  transporterCommercialAddressLine1: '5 Quay Street',
  transporterCommercialTownOrCity: 'Belfast',
  transporterCommercialPostcode: 'BT1 5GS',
  transporterCommercialEmail: 'acme@example.com',
  transporterCommercialPhone: '02890 000000'
}

const submitted = (pageId, page, body, data = {}) => {
  const ctx = contextForPage(pageId, { body, data })
  const result = page.validate(ctx)
  return { ctx, result }
}

describe('the transporter type page', () => {
  afterEach(() => vi.restoreAllMocks())

  it('stores a listed type', () => {
    const data = {}
    const { ctx, result } = submitted(
      'transporter-add',
      transporterAddPage,
      { transporterType: 'commercial' },
      data
    )

    transporterAddPage.process(ctx, result.value)

    expect(data.transporterAddType).toBe('commercial')
  })

  it('refuses no type with the page file error', () => {
    const { ctx, result } = submitted('transporter-add', transporterAddPage, {})

    expect(result.errors.transporterType.text).toBe(
      ctx.page.content.text.errors.transporterType
    )
  })

  it('refuses and warns once for an unlisted type', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const { ctx, result } = submitted('transporter-add', transporterAddPage, {
      transporterType: 'airline'
    })

    expect(result.ok).toBe(false)
    expectUnlistedAnswerWarning(warn, 'transporterType', ctx)
  })
})

describe('the private transporter page', () => {
  afterEach(() => vi.restoreAllMocks())

  it('refuses a missing field with its page file error', () => {
    const { ctx, result } = submitted(
      'transporter-add-private',
      transporterAddPrivatePage,
      { ...privateForm, transporterPrivateEmail: '' }
    )

    expect(result.errors.transporterPrivateEmail).toEqual({
      text: ctx.page.content.text.errors.email,
      href: '#transporter-private-email'
    })
  })

  it('adds the transporter first, chooses it, keeps its name for the banner and logs once', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const data = { addedTransporters: [{ id: 'earlier' }] }
    const { ctx, result } = submitted(
      'transporter-add-private',
      transporterAddPrivatePage,
      privateForm,
      data
    )

    transporterAddPrivatePage.process(ctx, result.value)

    const [added] = data.addedTransporters
    expect(added).toMatchObject({
      name: 'Jo Haulier',
      type: 'Private',
      status: 'New',
      address: '2 Mill Lane, York, YO1 1AA, United Kingdom'
    })
    expect(data.transporterId).toBe(added.id)
    expect(data.transporterSuccessMessage).toBe('Jo Haulier')
    expectOneLog(info, 'Transporter added', { transporterId: added.id }, ctx)
  })

  it('goes to the dashboard on cancel without adding anything', () => {
    const data = {}
    const { ctx, result } = submitted(
      'transporter-add-private',
      transporterAddPrivatePage,
      { action: 'cancel' },
      data
    )

    expect(transporterAddPrivatePage.process(ctx, result.value)).toEqual({
      redirect: pageAddressOf('dashboard')
    })
    expect(data.addedTransporters).toBeUndefined()
  })
})

describe('the commercial transporter page', () => {
  afterEach(() => vi.restoreAllMocks())

  it('refuses a missing authorisation number', () => {
    const { ctx, result } = submitted(
      'transporter-add-commercial',
      transporterAddCommercialPage,
      { ...commercialForm, transporterCommercialAuthorisationNumber: '' }
    )

    expect(result.errors.transporterCommercialAuthorisationNumber.text).toBe(
      ctx.page.content.text.errors.authorisationNumber
    )
  })

  it('adds a Northern Ireland transporter with the authorisation number as its approval number', () => {
    vi.spyOn(console, 'info').mockImplementation(() => {})
    const data = {}
    const { ctx, result } = submitted(
      'transporter-add-commercial',
      transporterAddCommercialPage,
      commercialForm,
      data
    )

    transporterAddCommercialPage.process(ctx, result.value)

    expect(data.addedTransporters[0]).toMatchObject({
      type: 'Commercial',
      approvalNumber: 'NI-1234',
      address: '5 Quay Street, Belfast, BT1 5GS, Northern Ireland'
    })
  })
})
