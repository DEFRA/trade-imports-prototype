import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  addressDesignsSession,
  expectOneLog,
  expectUnlistedAnswerWarning,
  journeyContext,
  modelOf,
  quietInfoLog,
  transporterTypeFlowSession
} from '../../../test-support/converted-journey-context'

const { addressBookAddPageOf } = require('./address-book-add')
const { ADDING_TRANSPORTER_FROM_ADDRESS_BOOK_KEY } = require('./transporters')

const {
  transporterAddPage,
  transporterAddPrivatePageOf: buildTransporterAddPrivatePage,
  transporterAddCommercialPageOf: buildTransporterAddCommercialPage
} = require('./transporter-add')

const { contextForPage } = journeyContext('sign-in-to-dashboard')

const dashboardAddressOf = (ctx) => `${ctx.journey.basePath}/a-dashboard`

const transporterAddPrivatePage = buildTransporterAddPrivatePage({
  dashboardAddressOf
})
const transporterAddCommercialPage = buildTransporterAddCommercialPage({
  dashboardAddressOf
})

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

const submitted = async (pageId, page, body, data = {}) => {
  const ctx = contextForPage(pageId, { body, data })
  const result = await page.validate(ctx)
  return { ctx, result }
}

describe('the transporter type page', () => {
  afterEach(() => vi.restoreAllMocks())

  it('stores a listed type', async () => {
    const data = {}
    const { ctx, result } = await submitted(
      'transporter-add',
      transporterAddPage,
      { transporterType: 'commercial' },
      data
    )

    transporterAddPage.process(ctx, result.value)

    expect(data.transporterAddType).toBe('commercial')
  })

  it('refuses no type with the page file error', async () => {
    const { ctx, result } = await submitted(
      'transporter-add',
      transporterAddPage,
      {}
    )

    expect(result.errors.transporterType.text).toBe(
      ctx.page.content.text.errors.transporterType
    )
  })

  it('refuses and warns once for an unlisted type', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const { ctx, result } = await submitted(
      'transporter-add',
      transporterAddPage,
      {
        transporterType: 'airline'
      }
    )

    expect(result.ok).toBe(false)
    expectUnlistedAnswerWarning(warn, 'transporterType', ctx)
  })
})

describe('the private transporter page', () => {
  afterEach(() => vi.restoreAllMocks())

  it('refuses a missing field with its page file error', async () => {
    const { ctx, result } = await submitted(
      'transporter-add-private',
      transporterAddPrivatePage,
      { ...privateForm, transporterPrivateEmail: '' }
    )

    expect(result.errors.transporterPrivateEmail).toEqual({
      text: ctx.page.content.text.errors.email,
      href: '#transporter-private-email'
    })
  })

  it('adds the transporter first, chooses it, keeps its name for the banner and logs once', async () => {
    const info = quietInfoLog()
    const data = {
      notificationReference: 'GBN-AG-26-ABC123',
      addedTransporters: [{ id: 'earlier' }]
    }
    const { ctx, result } = await submitted(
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
    expect(data.transporterSuccessMessage).toEqual({
      kind: 'added',
      name: 'Jo Haulier'
    })
    expectOneLog(
      info,
      'Transporter added',
      { reference: 'GBN-AG-26-ABC123', transporterId: added.id },
      ctx
    )
  })

  it('goes to the address the dashboard option gives on cancel, logs once and adds nothing', async () => {
    const info = quietInfoLog()
    const data = { notificationReference: 'GBN-AG-26-ABC123' }
    const { ctx, result } = await submitted(
      'transporter-add-private',
      transporterAddPrivatePage,
      { action: 'cancel' },
      data
    )

    expect(transporterAddPrivatePage.process(ctx, result.value)).toEqual({
      redirect: `${ctx.journey.basePath}/a-dashboard`
    })
    expect(data.addedTransporters).toBeUndefined()
    expectOneLog(
      info,
      'Adding a transporter cancelled',
      {
        reference: 'GBN-AG-26-ABC123',
        dashboardAddress: `${ctx.journey.basePath}/a-dashboard`
      },
      ctx
    )
  })
})

describe('the commercial transporter page', () => {
  afterEach(() => vi.restoreAllMocks())

  it('refuses a missing authorisation number', async () => {
    const { ctx, result } = await submitted(
      'transporter-add-commercial',
      transporterAddCommercialPage,
      { ...commercialForm, transporterCommercialAuthorisationNumber: '' }
    )

    expect(result.errors.transporterCommercialAuthorisationNumber.text).toBe(
      ctx.page.content.text.errors.authorisationNumber
    )
  })

  it('adds a Northern Ireland transporter with the authorisation number as its approval number', async () => {
    quietInfoLog()
    const data = {}
    const { ctx, result } = await submitted(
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

describe('the transporter pages with an address lookup', () => {
  const privatePage = buildTransporterAddPrivatePage({
    dashboardAddressOf,
    addressLookup: true
  })
  const commercialPage = buildTransporterAddCommercialPage({
    dashboardAddressOf,
    addressLookup: true
  })

  const rerenderedModelOf = (ctx, page, result) => {
    const model = { errors: result.errors, values: result.values }
    page.get(ctx, model)
    return model
  }

  it('opens the private page on the postcode step', () => {
    const ctx = contextForPage('transporter-add-private')
    const model = {}

    privatePage.get(ctx, model)

    expect(model.lookupStep).toBe('postcode')
  })

  it('opens the commercial page on the authorisation number step with the authorisation guidance', () => {
    const ctx = contextForPage('transporter-add-commercial')
    const model = {}

    commercialPage.get(ctx, model)

    expect(model.lookupStep).toBe('transporter')
    expect(model.authorisationBanner.heading).toBe(
      ctx.page.content.text.authorisationBanner.heading
    )
  })

  it('shows the authorisation guidance for a plants for planting notification', () => {
    const ctx = contextForPage('transporter-add-commercial', {
      data: { notificationType: 'plants-for-planting' }
    })
    const model = {}

    commercialPage.get(ctx, model)

    expect(model.authorisationBanner.heading).toBe(
      ctx.page.content.text.authorisationBanner.heading
    )
  })

  it('leaves the authorisation guidance off a germinal products notification', () => {
    const ctx = contextForPage('transporter-add-commercial', {
      data: { notificationType: 'germinal-products' }
    })
    const model = {}

    commercialPage.get(ctx, model)

    expect(model.authorisationBanner).toBeUndefined()
  })

  it('lists the addresses found for a postcode on the results step', async () => {
    const { ctx, result } = await submitted(
      'transporter-add-private',
      privatePage,
      {
        action: 'find',
        transporterPrivateName: 'Jo Haulier',
        addressPostcode: 'ab10 1al'
      }
    )

    const model = rerenderedModelOf(ctx, privatePage, result)

    expect(model).toMatchObject({
      lookupStep: 'results',
      lookupPostcode: 'AB10 1AL',
      heading: ctx.page.content.text.selectAddressHeading,
      lookupResultItems: [
        { value: '0', text: 'SHOE LANE, MARISCHAL COLLEGE, ABERDEEN, AB10 1AL' }
      ]
    })
    expect(model.formValues.name).toBe('Jo Haulier')
  })

  it.each([
    ['', 'lookupPostcodeMissing'],
    ['nonsense', 'lookupPostcodeInvalid']
  ])(
    'refuses the postcode %j with the page file error',
    async (postcode, errorKey) => {
      const { ctx, result } = await submitted(
        'transporter-add-private',
        privatePage,
        {
          action: 'find',
          addressPostcode: postcode
        }
      )

      expect(result.errors.addressPostcode.text).toBe(
        ctx.page.content.text.errors[errorKey]
      )
    }
  )

  it('refuses a postcode with no addresses and names it', async () => {
    const { ctx, result } = await submitted(
      'transporter-add-private',
      privatePage,
      {
        action: 'find',
        addressPostcode: 'ZZ99 9ZZ'
      }
    )

    expect(result.errors.addressPostcode.text).toBe(
      ctx.page.content.text.errors.lookupNoAddresses.replace(
        '{postcode}',
        'ZZ99 9ZZ'
      )
    )
  })

  it('refuses choosing no address with the page file error and keeps the results', async () => {
    const { ctx, result } = await submitted(
      'transporter-add-private',
      privatePage,
      {
        action: 'choose',
        addressPostcode: 'AB10 1AL',
        addressBookLookupAddressId: ''
      }
    )

    const model = rerenderedModelOf(ctx, privatePage, result)

    expect(model.errorList[0].text).toBe(
      ctx.page.content.text.errors.lookupAddressNotSelected
    )
    expect(model.lookupStep).toBe('results')
  })

  it('fills the address fields from the chosen address on the details step', async () => {
    const { ctx, result } = await submitted(
      'transporter-add-private',
      privatePage,
      {
        action: 'choose',
        addressPostcode: 'AB10 1AL',
        addressBookLookupAddressId: '0'
      }
    )

    const model = rerenderedModelOf(ctx, privatePage, result)

    expect(model.lookupStep).toBe('details')
    expect(model.formValues).toMatchObject({
      addressLine1: 'SHOE LANE',
      addressLine2: 'MARISCHAL COLLEGE',
      townOrCity: 'ABERDEEN',
      postcode: 'AB10 1AL',
      country: 'United Kingdom'
    })
  })

  it('opens the details step with no address when the visitor enters it manually', async () => {
    const { ctx, result } = await submitted(
      'transporter-add-private',
      privatePage,
      {
        action: 'manual',
        transporterPrivateName: 'Jo Haulier'
      }
    )

    const model = rerenderedModelOf(ctx, privatePage, result)

    expect(model.lookupStep).toBe('details')
    expect(model.formValues).toMatchObject({
      name: 'Jo Haulier',
      addressLine1: ''
    })
  })

  it('returns to the postcode step when the visitor changes the postcode', async () => {
    const { ctx, result } = await submitted(
      'transporter-add-private',
      privatePage,
      {
        action: 'change'
      }
    )

    expect(rerenderedModelOf(ctx, privatePage, result).lookupStep).toBe(
      'postcode'
    )
  })

  it('refuses a postcode outside Northern Ireland on the commercial page', async () => {
    const { ctx, result } = await submitted(
      'transporter-add-commercial',
      commercialPage,
      {
        action: 'find',
        addressPostcode: 'AB10 1AL'
      }
    )

    expect(result.errors.addressPostcode.text).toBe(
      ctx.page.content.text.errors.lookupPostcodeInvalid
    )
  })

  it('moves the commercial page from the authorisation number to the postcode step', async () => {
    const { ctx, result } = await submitted(
      'transporter-add-commercial',
      commercialPage,
      {
        action: 'transporter-continue',
        transporterCommercialAuthorisationNumber: 'NI-1234'
      }
    )

    expect(rerenderedModelOf(ctx, commercialPage, result).lookupStep).toBe(
      'postcode'
    )
  })

  it('keeps the commercial page on the authorisation number step when it is missing', async () => {
    const { ctx, result } = await submitted(
      'transporter-add-commercial',
      commercialPage,
      {
        action: 'transporter-continue',
        transporterCommercialAuthorisationNumber: ''
      }
    )

    const model = rerenderedModelOf(ctx, commercialPage, result)

    expect(model.lookupStep).toBe('transporter')
    expect(model.errorList[0].text).toBe(
      ctx.page.content.text.errors.authorisationNumber
    )
  })

  it('shows the details step with the errors when the final save is missing a field', async () => {
    const { ctx, result } = await submitted(
      'transporter-add-private',
      privatePage,
      {
        ...privateForm,
        transporterPrivateEmail: ''
      }
    )

    const model = rerenderedModelOf(ctx, privatePage, result)

    expect(model.lookupStep).toBe('details')
    expect(model.errors.transporterPrivateEmail.text).toBe(
      ctx.page.content.text.errors.email
    )
  })
})

describe('the transporter add pages offering the transporter type flow', () => {
  const flowJourney = journeyContext('import-notification')
  const flowOptions = {
    dashboardAddressOf,
    addressLookup: true,
    offersTransporterTypeFlow: true
  }
  const commercialPage = buildTransporterAddCommercialPage(flowOptions)
  const privatePage = buildTransporterAddPrivatePage(flowOptions)

  const ENGINE_BACK_LINK = '/import-notification/engine-back-link'

  const openedModelOf = (page, pageId, data, { step } = {}) => {
    const model = {
      backLink: ENGINE_BACK_LINK,
      ...(step ? { values: { lookup: { step } } } : {})
    }
    page.get(flowJourney.contextForPage(pageId, { data }), model)
    return model
  }

  const typeListAddressOf = (transporterType) =>
    `${flowJourney.pageAddressOf('transporter')}?type=${transporterType}`

  it('opens the commercial page with the flow on with the back link to the commercial list, the duplicate warning and the Northern Ireland guidance of its page file', () => {
    const flowWords = flowJourney.pageWordsOf(
      'transporter-add-commercial'
    ).transporterTypeFlow

    const model = openedModelOf(
      commercialPage,
      'transporter-add-commercial',
      transporterTypeFlowSession()
    )

    expect(model).toMatchObject({
      caption: flowWords.caption,
      heading: flowWords.heading,
      backLink: typeListAddressOf('commercial'),
      duplicateWarning: flowWords.duplicateWarning,
      typeListGuidance: {
        ...flowWords.guidance,
        listAddress: typeListAddressOf('commercial')
      }
    })
    expect(model.authorisationBanner).toBeUndefined()
  })

  it('opens the private page with the flow on with the back link to the private list and the duplicate warning of its page file', () => {
    const flowWords = flowJourney.pageWordsOf(
      'transporter-add-private'
    ).transporterTypeFlow

    const model = openedModelOf(
      privatePage,
      'transporter-add-private',
      transporterTypeFlowSession()
    )

    expect(model).toMatchObject({
      backLink: typeListAddressOf('private'),
      duplicateWarning: flowWords.duplicateWarning
    })
  })

  it("heads the commercial page's address results with its flow words' select address heading", () => {
    const words = flowJourney.pageWordsOf('transporter-add-commercial')

    const model = openedModelOf(
      commercialPage,
      'transporter-add-commercial',
      transporterTypeFlowSession(),
      { step: 'results' }
    )

    expect(model.heading).toBe(words.transporterTypeFlow.selectAddressHeading)
  })

  it("heads the private page's address results with its page file's select address heading, its flow words setting none", () => {
    const words = flowJourney.pageWordsOf('transporter-add-private')

    const model = openedModelOf(
      privatePage,
      'transporter-add-private',
      transporterTypeFlowSession(),
      { step: 'results' }
    )

    expect(words.transporterTypeFlow).not.toHaveProperty('selectAddressHeading')
    expect(model.heading).toBe(words.selectAddressHeading)
  })

  it("opens the commercial page's postcode step with the flow on with the engine's back link and no duplicate warning", () => {
    const model = openedModelOf(
      commercialPage,
      'transporter-add-commercial',
      transporterTypeFlowSession(),
      { step: 'postcode' }
    )

    expect(model.backLink).toBe(ENGINE_BACK_LINK)
    expect(model.duplicateWarning).toBeUndefined()
  })

  it("opens the private page's results step with the flow on with the back link to the private list and no duplicate warning", () => {
    const model = openedModelOf(
      privatePage,
      'transporter-add-private',
      transporterTypeFlowSession(),
      { step: 'results' }
    )

    expect(model.backLink).toBe(typeListAddressOf('private'))
    expect(model.duplicateWarning).toBeUndefined()
  })

  it("opens the commercial page with the flow off with the engine's back link and no duplicate warning or Northern Ireland guidance", () => {
    const model = openedModelOf(
      commercialPage,
      'transporter-add-commercial',
      {}
    )

    expect(model.backLink).toBe(ENGINE_BACK_LINK)
    expect(model.duplicateWarning).toBeUndefined()
    expect(model.typeListGuidance).toBeUndefined()
  })
})

describe('adding a commercial transporter from the address book', () => {
  afterEach(() => vi.restoreAllMocks())

  const importJourney = journeyContext('import-notification')
  const typeChoicePage = addressBookAddPageOf({
    choosesCategory: true,
    offersAddressDesigns: true,
    returnsTransportersToAddressBook: true
  })
  const commercialPage = buildTransporterAddCommercialPage({
    dashboardAddressOf,
    addressLookup: true,
    returnsTransportersToAddressBook: true
  })
  const addressBookTransportersAddress = `${importJourney.pageAddressOf('address-book')}?category=transporter`

  const startedFromAddressBook = () => {
    const data = addressDesignsSession({ listDesign: 'combined' })
    const choice = importJourney.contextForPage('address-book-add', {
      data,
      body: { addressType: 'commercial-transporter' }
    })
    typeChoicePage.load(choice)
    typeChoicePage.process(choice, typeChoicePage.validate(choice).value)
    return data
  }

  const submittedOnCommercialPage = async (data, body) => {
    const ctx = importJourney.contextForPage('transporter-add-commercial', {
      data,
      body
    })
    const outcome = await commercialPage.validate(ctx)
    return { ctx, result: commercialPage.process(ctx, outcome.value) }
  }

  it("offers the page file's words to cancel and return to the address book", () => {
    const model = {}

    commercialPage.get(
      importJourney.contextForPage('transporter-add-commercial', {
        data: startedFromAddressBook()
      }),
      model
    )

    expect(model.cancelText).toBe(
      importJourney.pageWordsOf('transporter-add-commercial')
        .cancelToAddressBook
    )
  })

  it("offers the page file's words to cancel and return to the dashboard when the add started elsewhere", () => {
    const model = {}

    commercialPage.get(
      importJourney.contextForPage('transporter-add-commercial', { data: {} }),
      model
    )

    expect(model.cancelText).toBe(
      importJourney.pageWordsOf('transporter-add-commercial').cancel
    )
  })

  it("returns to the address book's transporters on cancel, stops adding from it and logs once", async () => {
    const info = quietInfoLog()
    const data = startedFromAddressBook()

    const { ctx, result } = await submittedOnCommercialPage(data, {
      action: 'cancel'
    })

    expect(result).toEqual({ redirect: addressBookTransportersAddress })
    expect(data.addingTransporterFromAddressBook).toBe(false)
    expect(data.transporterAddType).toBeNull()
    expectOneLog(
      info,
      'Adding a transporter from the address book cancelled',
      {
        reference: undefined,
        addressBookAddress: addressBookTransportersAddress
      },
      ctx
    )
  })

  it("adds the saved transporter to the address book with its banner, returns to the address book's transporters and logs once", async () => {
    const info = quietInfoLog()
    const data = startedFromAddressBook()

    const { ctx, result } = await submittedOnCommercialPage(
      data,
      commercialForm
    )

    const [entry] = data.addressBookAddedAddresses
    expect(result).toEqual({ redirect: addressBookTransportersAddress })
    expect(entry).toMatchObject({
      name: 'Acme Hauliers',
      types: ['transporter'],
      typeLabel: 'Commercial',
      approvalNumber: 'NI-1234',
      country: 'Northern Ireland'
    })
    expect(data.transporterId).toBe(entry.id)
    expect(data.addressBookSuccessMessage).toEqual({
      kind: 'added',
      name: 'Acme Hauliers'
    })
    expect(data.transporterSuccessMessage).toBeUndefined()
    expect(data.addingTransporterFromAddressBook).toBe(false)
    expectOneLog(
      info,
      'Transporter added to the address book',
      {
        reference: undefined,
        transporterId: entry.id,
        addressBookAddress: addressBookTransportersAddress
      },
      ctx
    )
  })

  it.each([
    ['transporter-add-commercial', buildTransporterAddCommercialPage],
    ['transporter-add-private', buildTransporterAddPrivatePage]
  ])(
    'opens %s with the transporter type flow on with no duplicate warning and no way back to the transporters list',
    (pageId, buildPage) => {
      const page = buildPage({
        dashboardAddressOf,
        addressLookup: true,
        offersTransporterTypeFlow: true,
        returnsTransportersToAddressBook: true
      })
      const data = addressDesignsSession({
        listDesign: 'combined',
        transporterTypeFlow: true,
        [ADDING_TRANSPORTER_FROM_ADDRESS_BOOK_KEY]: true
      })

      const model = modelOf(
        page,
        importJourney.contextForPage(pageId, { data })
      )

      expect(model.duplicateWarning).toBeUndefined()
      expect(model.backLink).toBeUndefined()
    }
  )
})
