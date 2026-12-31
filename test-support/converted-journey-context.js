import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import commodities from '../app/lib/converted-heroku/commodities'
import { saveDraftNotification } from '../app/lib/converted-heroku/dashboard-notifications'
import { keepAnswersBeforeAmend } from '../app/lib/converted-heroku/notification-mode'
import realData from '../app/lib/converted-heroku/real-data'
import { submitNotification } from '../app/lib/converted-heroku/submission'
import {
  exampleTemplates,
  saveTemplatePage
} from '../app/lib/converted-heroku/templates'
import {
  ADDING_TRANSPORTER_FROM_ADDRESS_BOOK_KEY,
  listedTransporters
} from '../app/lib/converted-heroku/transporters'
import { loadJourney } from '../app/lib/journey-engine/loader'

export const speciesIdOf = (commodityId) =>
  commodities.liveCommodities().find(({ id }) => id === commodityId).species[0]
    .id

export const UK_ADDRESS_CATEGORY = 'destination-consignee-importer'

export const ukCategorySession = (extra = {}) => ({
  addressBookAddressCategory: UK_ADDRESS_CATEGORY,
  addressBookAddressType: 'place-of-destination',
  ...extra
})

export const transporterTypeFlowSession = ({ chosen, ...extra } = {}) => ({
  transporterTypeFlow: true,
  ...(chosen
    ? {
        transporterId: chosen.id,
        transporter: { name: chosen.name, type: chosen.type }
      }
    : {}),
  ...extra
})

export const addressDesignsSession = ({
  listDesign,
  addressTypes = false,
  ...extra
} = {}) => ({
  ...(listDesign ? { addressBookDesign: listDesign } : {}),
  ...(addressTypes ? { addressTypesDesign: true } : {}),
  ...extra
})

const hillsideFarmAddress = (id, types) => ({
  id,
  name: 'Hillside Farm',
  types,
  addressLines: ['1 Hill Road', 'Ayr'],
  country: 'United Kingdom',
  details: {
    nameOrOrganisation: 'Hillside Farm',
    addressLine1: '1 Hill Road',
    townOrCity: 'Ayr',
    country: 'United Kingdom'
  }
})

export const MERGEABLE_PAIR_IDS = ['added-origin', 'added-consignor']

export const mergeablePairSession = (extra = {}) => ({
  addressBookAddedAddresses: [
    hillsideFarmAddress(MERGEABLE_PAIR_IDS[0], ['place-of-origin']),
    hillsideFarmAddress(MERGEABLE_PAIR_IDS[1], ['consignor-or-exporter'])
  ],
  ...extra
})

export const consignorOnlyAddressSession = (extra = {}) =>
  addressDesignsSession({
    addressTypes: true,
    addressBookAddedAddresses: [
      hillsideFarmAddress(MERGEABLE_PAIR_IDS[1], ['consignor-or-exporter'])
    ],
    ...extra
  })

export const manyAddressesOfTypeSession = (
  type,
  count,
  { typeLabel } = {}
) => ({
  addressBookAddedAddresses: Array.from({ length: count }, (_, index) => ({
    id: `added-${type}-${index + 1}`,
    name: `Meadow Holding ${index + 1}`,
    types: [type],
    ...(typeLabel ? { typeLabel } : {}),
    addressLines: [`${index + 1} Meadow Lane`, 'Ayr'],
    country: 'United Kingdom'
  }))
})

export const templateBeingMadeSession = ({ name, ...extra } = {}) => ({
  templateBeingMade: name ? { name } : {},
  ...extra
})

export const germinalPackagesSession = (reference, packages) => {
  const data = { notificationReference: reference }
  const [species] = commodities.germinalCommodities()[0].species
  commodities.chooseSpecies(data, [species.id], {
    identificationByFieldSet: true
  })
  data.numberOfPackages = { [species.id]: packages }
  return data
}

export const CHED_LIVE_ANIMALS_REFERENCE = 'GB.2026.7123456 - CHEDA'

export const CHED_GERMINAL_REFERENCE = 'GB.2026.7123457 - CHEDP'

export const liveAnimalsWithChedReferenceSession = (extra = {}) => ({
  notificationType: 'live-animals',
  notificationReference: CHED_LIVE_ANIMALS_REFERENCE,
  ...extra
})

export const amendInProgressSession = (reference, extra = {}) => ({
  notificationReference: reference,
  amendedNotificationReference: reference,
  ...extra
})

export const amendStartedSession = (reference, answers) => {
  const data = amendInProgressSession(reference, structuredClone(answers))
  keepAnswersBeforeAmend(data)
  return data
}

export const transporterTypeFlowList = (data) =>
  listedTransporters(data, { transporterTypeFlow: true })

export const snapshotCommercialTransporter = () =>
  realData.transporters().find(({ type }) => type === 'Commercial')

export const FIRST_NOTIFICATION_PAGE_IDS = [
  'origin-of-the-import',
  'what-are-you-importing',
  'reason-for-import',
  'consignment-details',
  'animal-identification-details',
  'additional-animal-details',
  'arrival-details',
  'transit-countries',
  'transporter',
  'transporter-add',
  'transporter-add-private',
  'transporter-add-commercial',
  'upload-documents',
  'roles-and-addresses',
  'consignment-address-select',
  'cph-number',
  'permanent-address-animals',
  'review-notification',
  'declaration',
  'notification-submitted',
  'notification-hub',
  'contact-address-for-consignment',
  'dashboard',
  'address-book',
  'address-book-add',
  'address-book-lookup',
  'address-book-view',
  'delete-address'
]

export const hookedPageIdsOf = (hooks) =>
  Object.keys(hooks).filter((key) => !['context', 'routes'].includes(key))

export const submitPage = (page, ctx) => {
  const outcome = page.validate(ctx)
  return outcome.ok ? page.process(ctx, outcome.value) : outcome
}

export const modelOf = (page, ctx, { loadsFirst = false } = {}) => {
  if (loadsFirst) {
    page.load?.(ctx)
  }
  const model = {}
  page.get(ctx, model)
  return model
}

export const quietInfoLog = () =>
  vi.spyOn(console, 'info').mockImplementation(() => {})

export const journeyContext = (journeyId) => {
  const journey = loadJourney(journeyId)

  const contextWith = ({
    body = {},
    data = {},
    words = {},
    query = {},
    pageId = 'page-id',
    links = journey.byId.get(pageId)?.links ?? []
  } = {}) => ({
    body,
    query,
    data,
    journey: {
      id: journey.id,
      basePath: journey.basePath,
      byId: journey.byId,
      session: journey.session
    },
    page: {
      id: pageId,
      path: journey.byId.get(pageId)?.path ?? `${journey.basePath}/${pageId}`,
      content: { text: words },
      links
    }
  })

  const pageWordsOf = (pageId) => journey.byId.get(pageId).content.text

  const pageLinksOf = (pageId) => journey.byId.get(pageId).links

  const completeSession = () => structuredClone(journey.preview.data)

  const contextForPage = (
    pageId,
    { body = {}, data = completeSession(), query = {} } = {}
  ) =>
    contextWith({
      body,
      data,
      query,
      pageId,
      words: pageWordsOf(pageId),
      links: pageLinksOf(pageId)
    })

  const contextForEnginePage = (pageId, options) => ({
    ...contextForPage(pageId, options),
    page: journey.byId.get(pageId)
  })

  const viewContextForPage = (pageId, options) => ({
    ...contextForPage(pageId, options),
    res: { locals: {} }
  })

  const contextWithChosenImportType = (
    pageId,
    options,
    importTypeId = 'live-animals'
  ) => {
    const ctx = contextForPage(pageId, options)
    return {
      ...ctx,
      res: {
        ...ctx.res,
        locals: { ...ctx.res?.locals, importType: importTypeId }
      }
    }
  }

  const withPageWords = (ctx, pageId, changeWords) => {
    const page = ctx.journey.byId.get(pageId)
    const byId = new Map(ctx.journey.byId)
    byId.set(pageId, {
      ...page,
      content: { ...page.content, text: changeWords(page.content.text) }
    })
    return { ...ctx, journey: { ...ctx.journey, byId } }
  }

  const sessionWithSubmittedNotifications = (count) => {
    const data = completeSession()
    const ctx = contextWith({ data })
    const declarationWords = pageWordsOf('declaration')
    for (let number = 1; number <= count; number++) {
      data.notificationReference = `GBN-TEST-${number}`
      submitNotification(ctx, declarationWords, {
        now: new Date(2026, 11, 17, 10, number)
      })
    }
    return data
  }

  const sessionWithDraftNotifications = (count) => {
    const data = completeSession()
    const ctx = contextWith({ data })
    for (let number = 1; number <= count; number++) {
      data.notificationReference = `GBN-DRAFT-${number}`
      saveDraftNotification(ctx, { now: new Date(2026, 11, 17, 9, number) })
    }
    return data
  }

  const saveTemplateUnderReference = (
    data,
    reference,
    { name, answers = {} } = {}
  ) => {
    Object.assign(data, answers, templateBeingMadeSession({ name }), {
      notificationReference: reference
    })
    saveTemplatePage.load(contextForPage('save-template', { data }))
    return data.savedTemplates[0]
  }

  return {
    journeySession: () => journey.session,
    saveTemplateUnderReference,
    contextWith,
    pageWordsOf,
    pageLinksOf,
    completeSession,
    contextForPage,
    contextForEnginePage,
    viewContextForPage,
    contextWithChosenImportType,
    withPageWords,
    sessionWithSubmittedNotifications,
    sessionWithDraftNotifications,
    pageAddressOf: (pageId) => journey.byId.get(pageId).path
  }
}

const addressDesignsOnSession = () =>
  addressDesignsSession({
    listDesign: 'combined',
    addressTypes: true,
    ...mergeablePairSession()
  })

export const itLeavesTheAddressDesignsOff = (journeyId, hooks) => {
  const { completeSession, viewContextForPage, pageWordsOf } =
    journeyContext(journeyId)
  const designsOnModelOf = (pageId, query) =>
    modelOf(
      hooks[pageId],
      viewContextForPage(pageId, {
        data: { ...completeSession(), ...addressDesignsOnSession() },
        query
      }),
      { loadsFirst: true }
    )
  const designsOffModelOf = (pageId, query) =>
    modelOf(
      hooks[pageId],
      viewContextForPage(pageId, {
        data: { ...completeSession(), ...mergeablePairSession() },
        query
      }),
      { loadsFirst: true }
    )
  const hasPage = (pageId) => Boolean(hooks[pageId])
  const firstPairAddressQuery = { addressId: MERGEABLE_PAIR_IDS[0] }
  const placeOfOriginQuery = { section: 'place-of-origin' }

  it.runIf(hasPage('address-book'))(
    'lists the address book in the tabs, with both addresses of the same name, address and country',
    () => {
      const model = designsOnModelOf('address-book')

      expect(model.listDesign).toBeUndefined()
      expect(model.rows.map(({ id }) => id)).toEqual(
        expect.arrayContaining(MERGEABLE_PAIR_IDS)
      )
      expect(model).toEqual(designsOffModelOf('address-book'))
    }
  )

  it.runIf(hasPage('address-book-view'))(
    'shows the view page as it is with the address designs off',
    () => {
      expect(
        designsOnModelOf('address-book-view', firstPairAddressQuery)
      ).toEqual(designsOffModelOf('address-book-view', firstPairAddressQuery))
    }
  )

  it.runIf(hasPage('delete-address'))(
    'shows the delete page as it is with the address designs off',
    () => {
      expect(designsOnModelOf('delete-address', firstPairAddressQuery)).toEqual(
        designsOffModelOf('delete-address', firstPairAddressQuery)
      )
    }
  )

  it.runIf(hasPage('consignment-address-select'))(
    'lists the picker with no type filter',
    () => {
      const model = designsOnModelOf(
        'consignment-address-select',
        placeOfOriginQuery
      )

      expect(model.showsAddressTypesDesign).toBeUndefined()
      expect(model).toEqual(
        designsOffModelOf('consignment-address-select', placeOfOriginQuery)
      )
    }
  )

  it.runIf(hasPage('consignment-add-address'))(
    'offers the uses on the add address page',
    () => {
      const model = designsOnModelOf(
        'consignment-add-address',
        placeOfOriginQuery
      )

      expect(model.useItems.length).toBeGreaterThan(0)
      expect(model).toEqual(
        designsOffModelOf('consignment-add-address', placeOfOriginQuery)
      )
    }
  )

  it.runIf(hasPage('roles-and-addresses'))(
    'shows the default section hints on the roles page',
    () => {
      const model = designsOnModelOf('roles-and-addresses')

      expect(model.showsAddressTypesDesign).toBeUndefined()
      expect(
        model.sections.find(({ id }) => id === 'place-of-origin').hint
      ).toBe(
        pageWordsOf('roles-and-addresses').sections['place-of-origin'].hint
      )
    }
  )

  it.each(['address-book', 'home'].filter(hasPage))(
    'chooses no address book design from ?address-book-design=combined on %s',
    (pageId) => {
      const data = completeSession()

      hooks[pageId].load?.(
        viewContextForPage(pageId, {
          data,
          query: { 'address-book-design': 'combined' }
        })
      )

      expect(data.addressBookDesign).toBeUndefined()
    }
  )
}

export const itSavesAndReturnsToItsOwnOverview = (journeyId, hooks) => {
  const { viewContextForPage, pageAddressOf } = journeyContext(journeyId)

  it("saves and returns from what are you importing to the journey's own notification overview", () => {
    const outcome = submitPage(
      hooks['what-are-you-importing'],
      viewContextForPage('what-are-you-importing', { body: { action: 'hub' } })
    )

    expect(outcome).toEqual({ redirect: pageAddressOf('notification-hub') })
  })
}

export const itReturnsToItsOwnOverviewAndCountsTheHealthCertificate = (
  journeyId,
  hooks
) => {
  const { viewContextForPage, pageWordsOf, completeSession } =
    journeyContext(journeyId)
  const submittedFollowUpsOf = (data) =>
    modelOf(
      hooks['notification-submitted'],
      viewContextForPage('notification-submitted', { data })
    ).outstandingFollowUps

  itSavesAndReturnsToItsOwnOverview(journeyId, hooks)

  it('lists no follow-up on the submitted page of the preview notification once a health certificate is uploaded', () => {
    const data = {
      ...completeSession(),
      uploadedDocuments: [{ id: 'doc-1', documentType: 'health-certificate' }]
    }

    expect(submittedFollowUpsOf(data)).toEqual([])
  })

  it("lists the page file's certificate follow-up on the submitted page while no document is uploaded", () => {
    expect(submittedFollowUpsOf(completeSession())).toEqual([
      pageWordsOf('notification-submitted').followUps.attachCertificate
    ])
  })
}

export const itListsItsDashboardsAndCancelsAnAmendOnItsOwnPage = (
  journeyId,
  hooks,
  { homeDashboardPageId, searchWord, searchedCard, amendedReference }
) => {
  const { viewContextForPage, pageAddressOf, completeSession } =
    journeyContext(journeyId)
  const amendingSession = () => ({
    ...completeSession(),
    ...amendInProgressSession(amendedReference)
  })

  it(`lists the ${homeDashboardPageId} dashboard in the CHED format, searching for ${searchWord} and captioning the card found`, () => {
    const model = modelOf(
      hooks[homeDashboardPageId],
      viewContextForPage(homeDashboardPageId, {
        data: {},
        query: { search: searchWord }
      })
    )

    expect(model.notifications.map(({ reference }) => reference)).toEqual([
      searchedCard.reference
    ])
    expect(model.notifications[0].caption).toBe(searchedCard.caption)
    expect(model.searchState.resultsText).toContain(searchWord)
  })

  it('lists the actions in the CHED format', () => {
    const model = modelOf(
      hooks.actions,
      viewContextForPage('actions', { data: {} })
    )

    expect(model.list.notifications.length).toBeGreaterThan(0)
    expect(
      model.list.notifications.filter(
        ({ reference }) => !/^GB\.2026\.\d{7} - CHED[AP]$/.test(reference)
      )
    ).toEqual([])
  })

  it('opens the cancel amend page from a question page while amending, returning to that page', () => {
    const ctx = viewContextForPage('origin-of-the-import', {
      data: amendingSession()
    })

    hooks.context(ctx)

    expect(ctx.res.locals).toMatchObject({
      cancelAmendHref: `${pageAddressOf('cancel-amend')}?return=${encodeURIComponent(pageAddressOf('origin-of-the-import'))}`,
      cancelAmendOpensPage: true
    })
  })

  it('cancels the amend on the cancel amend page, returning to the review', () => {
    const data = amendingSession()

    const outcome = hooks['cancel-amend'].process(
      viewContextForPage('cancel-amend', { data })
    )

    expect(outcome).toEqual({
      redirect: `${pageAddressOf('review-notification')}?${new URLSearchParams({ reference: amendedReference })}`
    })
    expect(data.amendedNotificationReference).toBeUndefined()
  })
}

export const itMakesAndUsesItsTemplatesAndReturnsTransportersToItsAddressBook =
  (
    journeyId,
    hooks,
    { templateNotificationType, savedTemplate, usedTemplateChedType }
  ) => {
    const {
      viewContextForPage,
      pageAddressOf,
      pageWordsOf,
      saveTemplateUnderReference
    } = journeyContext(journeyId)
    const templateTypeName =
      pageWordsOf('create-template').notificationTypeNames[
        templateNotificationType
      ].toLowerCase()

    afterEach(() => {
      vi.restoreAllMocks()
    })

    it("lists no template, shows the page file's empty words and links Create new template with new=1", () => {
      const model = modelOf(
        hooks.templates,
        viewContextForPage('templates', { data: {} })
      )

      expect(model.templates).toEqual([])
      expect(model.noTemplatesText).toBe(pageWordsOf('templates').noTemplates)
      expect(model.createTemplateHref).toMatch(/[?&]new=1$/)
    })

    it(`starts a ${templateTypeName} template from the create template page and stays on it to name the template, asking no type`, () => {
      const data = {}
      quietInfoLog()

      const outcome = hooks['create-template'].load(
        viewContextForPage('create-template', { data, query: { new: '1' } })
      )

      expect(outcome).toEqual({ redirect: pageAddressOf('create-template') })
      expect(data.notificationType).toBe(templateNotificationType)
    })

    it.each(['view-template', 'delete-template', 'change-template-section'])(
      'redirects an example template on %s to the templates',
      (pageId) => {
        vi.spyOn(console, 'warn').mockImplementation(() => {})
        const ctx = viewContextForPage(pageId, {
          data: {},
          query: {
            template: exampleTemplates()[0].id,
            section: 'origin-of-the-import'
          }
        })

        expect(hooks[pageId].load(ctx)).toEqual({
          redirect: pageAddressOf('templates')
        })
      }
    )

    it(`starts a ${usedTemplateChedType} notification from a saved template and opens its review`, () => {
      const data = {}
      quietInfoLog()
      const template = saveTemplateUnderReference(
        data,
        savedTemplate.reference,
        { name: savedTemplate.name, answers: savedTemplate.answers }
      )

      const outcome = hooks['use-template'].load(
        viewContextForPage('use-template', {
          data,
          query: { template: template.id }
        })
      )

      expect(data.notificationReference).toMatch(
        new RegExp(`^GB\\.2026\\.\\d{7} - ${usedTemplateChedType}$`)
      )
      expect(outcome.redirect).toMatch(
        new RegExp(`^${pageAddressOf('review-notification')}`)
      )
    })

    it("cancels adding a transporter from the address book back to the address book, with the page file's cancel words", async () => {
      const data = { [ADDING_TRANSPORTER_FROM_ADDRESS_BOOK_KEY]: true }
      quietInfoLog()
      const ctx = viewContextForPage('transporter-add-commercial', {
        data,
        body: { action: 'cancel' }
      })

      const page = hooks['transporter-add-commercial']

      const model = modelOf(page, ctx)
      const { value } = await page.validate(ctx)
      const outcome = page.process(ctx, value)

      expect(model.cancelText).toBe(
        pageWordsOf('transporter-add-commercial').cancelToAddressBook
      )
      expect(outcome.redirect).toMatch(
        new RegExp(`^${pageAddressOf('address-book')}`)
      )
    })
  }

export const useFixedClock = (now = new Date(2026, 11, 17)) => {
  beforeEach(() => {
    vi.useFakeTimers({ now, toFake: ['Date'] })
  })
  afterEach(() => {
    vi.useRealTimers()
  })
}

const logDetailsOf = (details, ctx) => ({
  journeyId: ctx.journey.id,
  pageId: ctx.page.id,
  ...details
})

export const expectOneLog = (spy, message, details, ctx) => {
  expect(spy).toHaveBeenCalledTimes(1)
  expect(spy).toHaveBeenCalledWith(message, logDetailsOf(details, ctx))
}

export const expectOneLogAmongOthers = (spy, message, details, ctx) =>
  expect(spy.mock.calls.filter(([logged]) => logged === message)).toEqual([
    [message, logDetailsOf(details, ctx)]
  ])

export const expectUnlistedAnswerWarning = (warn, field, ctx) =>
  expectOneLog(warn, 'Unlisted answer ignored', { field }, ctx)

export const expectManualAddressWithNoCountyAndACountryToSelect = (
  model,
  fieldWords
) => {
  expect(model.addressFieldWords).toBe(fieldWords)
  expect(model.omitsCounty).toBe(true)
  expect(model.countryItems[0]).toEqual({
    value: '',
    text: fieldWords.selectCountry,
    selected: true
  })
}

export const recordedRoutes = () => {
  const registered = new Map()
  const record = (method) => (path, handler) =>
    registered.set(`${method} ${path}`, handler)
  return {
    router: { get: record('GET'), post: record('POST') },
    registered,
    handlerOf: (method, path) => registered.get(`${method} ${path}`)
  }
}

export const recordedResponse = () => {
  const response = {
    locals: {},
    cookies: [],
    clearedCookies: [],
    redirects: [],
    cookie: (name, value, options) =>
      response.cookies.push({ name, value, options }),
    clearCookie: (name, options) =>
      response.clearedCookies.push({ name, options }),
    redirect: (address) => response.redirects.push(address)
  }
  return response
}

export const createNotificationThrough = (
  notificationTypePage,
  journeyId,
  { query = {}, data = {} } = {}
) => {
  const journey = loadJourney(journeyId)
  const { router, handlerOf } = recordedRoutes()
  notificationTypePage.routes(router, journey)
  const res = recordedResponse()
  handlerOf('GET', `${journey.basePath}/create-notification`)(
    { query, session: { data } },
    res
  )
  return { data, res }
}

export const withLinkAddresses = (ctx, addressesByText) => ({
  ...ctx,
  page: {
    ...ctx.page,
    links: ctx.page.links.map((link) =>
      Object.hasOwn(addressesByText, link.text)
        ? { ...link, goto: addressesByText[link.text] }
        : link
    )
  }
})

export const requestWithCookie = (cookie = '') => ({
  headers: { cookie },
  query: {}
})
