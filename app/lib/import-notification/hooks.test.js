import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  expectOneLogAmongOthers,
  expectOneLog,
  journeyContext,
  templateBeingMadeSession,
  withLinkAddresses
} from '../../../test-support/converted-journey-context'
import {
  ADDRESSES_AT_POSTCODE,
  POSTCODE_WITH_ADDRESSES
} from '../../../tests/e2e/helpers/postcode-lookup'

const hooks = require('./hooks')
const {
  completenessOf
} = require('../converted-heroku/notification-completeness')
const { REVIEW_OPTIONS } = require('../converted-heroku/notification-pages')
const {
  listedNotificationRecordOf
} = require('../converted-heroku/dashboard-notifications')

const {
  completeSession,
  contextForPage,
  pageAddressOf,
  pageWordsOf,
  sessionWithSubmittedNotifications
} = journeyContext('import-notification')

const cardsById = (sections) =>
  new Map(
    sections
      .flatMap(({ partsWithoutCards = [], cards = [] }) => [
        ...partsWithoutCards,
        ...cards
      ])
      .map((card) => [card.id, card])
  )

const keyValueRows = (rows) => rows.map(({ key, value }) => ({ key, value }))

const changeAddressesIn = (value) => {
  if (!value || typeof value !== 'object') {
    return []
  }
  const own = typeof value.changeHref === 'string' ? [value.changeHref] : []
  return [...own, ...Object.values(value).flatMap(changeAddressesIn)]
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('check your answers on the import notification', () => {
  const reviewModel = () => {
    const model = {}
    hooks['review-notification'].get(
      contextForPage('review-notification', { data: completeSession() }),
      model
    )
    return model
  }

  it('shows each answer the participant gave as a row of its card, and the addresses they have not given as missing', () => {
    const session = completeSession()
    const words = pageWordsOf('review-notification')
    const cards = cardsById(reviewModel().sections)
    const rowsOf = (cardId) => keyValueRows(cards.get(cardId).rows)
    const [speciesId] = session.selectedSpecies
    const [speciesBlock] = cards.get('review-commodity-cattle').speciesBlocks
    const [transitSubsection] = cards.get('review-arrival-details').subsections

    expect([...cards.keys()]).toEqual([
      'review-import-details',
      'review-animal-details',
      'review-import-reason',
      'review-commodity-details',
      'review-additional-animal-details',
      'review-commodity-cattle',
      'review-arrival-details',
      'review-transport-details',
      'review-uploaded-documents-1',
      'review-roles-and-addresses'
    ])
    expect(rowsOf('review-import-details')).toEqual([
      { key: words.origin.countryOfOrigin, value: session.countryOfOrigin },
      { key: words.origin.regionOfOriginCode, value: words.notApplicable },
      { key: words.origin.internalReference, value: words.notApplicable }
    ])
    expect(rowsOf('review-animal-details')).toEqual([
      { key: words.animalDetails.commodityCode, value: '0102 (Cattle)' },
      {
        key: words.animalDetails.species,
        value: 'Domestic Cattle (Bos taurus)'
      }
    ])
    expect(rowsOf('review-import-reason')).toEqual([
      { key: words.importReason.reason, value: session.importReason },
      {
        key: words.importReason.purpose,
        value: session.internalMarketPurpose
      }
    ])
    expect(
      cards.get('review-commodity-details').sections.map(({ title, rows }) => ({
        title,
        rows: keyValueRows(rows)
      }))
    ).toEqual([
      {
        title: 'Domestic Cattle',
        rows: [
          {
            key: words.commodityDetails.commodityCode,
            value: '0102 (Domestic Cattle)'
          },
          {
            key: words.commodityDetails.numberOfAnimals,
            value: session.numberOfAnimals[speciesId]
          },
          {
            key: words.commodityDetails.numberOfPackages,
            value: words.notApplicable
          }
        ]
      }
    ])
    expect(rowsOf('review-additional-animal-details')).toEqual([
      {
        key: words.additionalDetails.certifiedFor,
        value: session.certificationPurpose
      },
      { key: words.additionalDetails.unweaned, value: session.unweanedAnimals }
    ])
    expect(keyValueRows(speciesBlock.rows)).toEqual([
      {
        key: words.commodityCard.numberOfAnimals,
        value: session.numberOfAnimals[speciesId]
      },
      { key: words.commodityCard.numberOfPackages, value: words.notApplicable }
    ])
    expect(
      speciesBlock.identification.rows.map(({ values }) => values)
    ).toEqual(
      session.animalIdentifiers[speciesId].map((identifiers) => [
        identifiers.passport,
        identifiers['ear-tag']
      ])
    )
    expect(rowsOf('review-arrival-details')).toEqual([
      { key: words.arrival.portOfEntry, value: session.portOfEntry },
      { key: words.arrival.arrivalDate, value: session.arrivalDateAtPort },
      { key: words.arrival.meansOfTransport, value: session.meansOfTransport },
      {
        key: words.arrival.transportIdentification,
        value: session.transportIdentification
      },
      {
        key: words.arrival.transportDocumentReference,
        value: session.transportDocumentReference
      }
    ])
    expect(keyValueRows(transitSubsection.rows)).toEqual([
      {
        key: words.transitCountries.countries,
        value: session.transitCountries.join(', ')
      }
    ])
    expect(rowsOf('review-transport-details')).toEqual([
      { key: words.transporter.name, value: session.transporter.name },
      {
        key: words.transporter.address,
        value: {
          isAddress: true,
          lines: session.transporter.address.split(', ')
        }
      },
      { key: words.transporter.country, value: words.notApplicable },
      {
        key: words.transporter.approvalNumber,
        value: session.transporter.approvalNumber
      },
      { key: words.transporter.type, value: session.transporter.type }
    ])
    expect(rowsOf('review-uploaded-documents-1')).toEqual([
      { key: words.documents.reference, value: words.notApplicable }
    ])
    expect(
      cards
        .get('review-roles-and-addresses')
        .rows.map(({ value, isMissing }) => ({ value, isMissing }))
    ).toEqual(Array(6).fill({ value: '', isMissing: true }))
  })

  it('links each change to the page of this journey that asks it', () => {
    const changeAddresses = [
      ...new Set(changeAddressesIn(reviewModel().sections))
    ]

    expect(changeAddresses.sort()).toEqual(
      [
        'origin-of-the-import',
        'what-are-you-importing',
        'reason-for-import',
        'consignment-details',
        'animal-identification-details',
        'additional-animal-details',
        'arrival-details',
        'transit-countries',
        'transporter',
        'upload-documents',
        'roles-and-addresses'
      ]
        .map(pageAddressOf)
        .sort()
    )
  })
})

describe('the draft notification reference on the import notification', () => {
  it.each(['transporter-type', 'notification-hub'])(
    'is given on %s',
    (pageId) => {
      const ctx = contextForPage(pageId, { data: {} })

      hooks.context(ctx)

      expect(ctx.data.notificationReference).toMatch(/^GBN-AG-26-/)
    }
  )

  it('is not given on find-address with no section', () => {
    const ctx = contextForPage('find-address', { data: {} })

    hooks.context(ctx)

    expect(ctx.data.notificationReference).toBeUndefined()
  })
})

describe('the transporter type page on the import notification', () => {
  const blankTypeChosen = (data) =>
    hooks['transporter-type'].validate(
      contextForPage('transporter-type', {
        data: { ...data, transporterTypeFlow: true },
        body: { transporterType: '' }
      })
    )

  it('accepts a blank transporter type while a template is made', () => {
    expect(blankTypeChosen(templateBeingMadeSession()).ok).toBe(true)
  })

  it('refuses a blank transporter type out of the mode', () => {
    expect(blankTypeChosen({}).ok).toBe(false)
  })
})

describe('the dashboard the import notification returns to', () => {
  const movedDashboard = '/somewhere/else'

  it('is the declared dashboard link of the submitted page', () => {
    const ctx = withLinkAddresses(contextForPage('notification-submitted'), {
      Dashboard: movedDashboard
    })
    const model = {}

    hooks['notification-submitted'].get(ctx, model)

    expect(model.dashboardAddress).toBe(movedDashboard)
  })

  it('is the declared dashboard link of an add transporter page when the visitor cancels', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {})
    const ctx = withLinkAddresses(
      contextForPage('transporter-add-private', { body: { action: 'cancel' } }),
      { Dashboard: movedDashboard }
    )
    const page = hooks['transporter-add-private']

    const { value } = await page.validate(ctx)

    expect(page.process(ctx, value)).toEqual({ redirect: movedDashboard })
  })

  it.each([
    'delete-notification',
    'amend-notification',
    'cancel-amend',
    'copy-as-new',
    'make-template',
    'cancel-make-template'
  ])(
    'is the declared dashboard link of %s for a notification not found',
    (pageId) => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      const ctx = withLinkAddresses(
        contextForPage(pageId, {
          data: {},
          query: { reference: 'GBN-NO-SUCH-1' }
        }),
        { Dashboard: movedDashboard }
      )

      expect(hooks[pageId].load(ctx)).toEqual({ redirect: movedDashboard })
    }
  )

  it('is the declared dashboard link of the delete notification page once the notification is deleted', () => {
    vi.spyOn(console, 'info').mockImplementation(() => {})
    const ctx = withLinkAddresses(
      contextForPage('delete-notification', {
        data: sessionWithSubmittedNotifications(1),
        query: { reference: 'GBN-TEST-1' }
      }),
      { Dashboard: movedDashboard }
    )
    const page = hooks['delete-notification']

    expect(page.process(ctx, page.validate(ctx).value)).toEqual({
      redirect: movedDashboard
    })
  })
})

describe('the dashboards of the import notification', () => {
  it('opens each type dashboard of this journey from the home', () => {
    const model = {}

    hooks.home.get(contextForPage('home'), model)

    expect(
      model.sections.map(({ id, dashboardHref }) => ({ id, dashboardHref }))
    ).toEqual([
      { id: 'live-animals', dashboardHref: pageAddressOf('live-animals') },
      {
        id: 'germinal-products',
        dashboardHref: pageAddressOf('germinal-products')
      },
      { id: 'plants', dashboardHref: '#' }
    ])
  })

  it('reviews a notification submitted in this journey read only, with its actions addressed to this journey', () => {
    vi.spyOn(console, 'info').mockImplementation(() => {})
    const data = sessionWithSubmittedNotifications(1)
    const ctx = contextForPage('review-notification', {
      data,
      query: { reference: 'GBN-TEST-1' }
    })
    const model = {}

    hooks['review-notification'].load(ctx)
    hooks['review-notification'].get(ctx, model)

    const { actions } = pageWordsOf('review-notification').recordHeader
    expect(model.readOnly).toBe(true)
    expect(model.recordHeader.actions).toEqual([
      {
        text: actions.amend,
        href: `${pageAddressOf('amend-notification')}?reference=GBN-TEST-1`
      },
      {
        text: actions.makeTemplate,
        href: `${pageAddressOf('make-template')}?reference=GBN-TEST-1`
      },
      {
        text: actions.copyAsNew,
        href: `${pageAddressOf('copy-as-new')}?reference=GBN-TEST-1`
      },
      {
        text: actions.delete,
        href: `${pageAddressOf('delete-notification')}?reference=GBN-TEST-1`
      }
    ])
  })
})

describe('finding an address for a place of destination on the import notification', () => {
  const sectionQuery = { section: 'place-of-destination' }
  const sectionAddressOf = (pageId) =>
    `${pageAddressOf(pageId)}?section=place-of-destination`

  it('names the section in the heading and offers a cancel back to the overview', () => {
    const ctx = contextForPage('find-address', { query: sectionQuery })
    const model = {}

    hooks['find-address'].get(ctx, model)

    const words = ctx.page.content.text
    expect(hooks['find-address'].load(ctx)).toBeUndefined()
    expect(model).toMatchObject({
      heading: words.headings.sections['place-of-destination'],
      formAction: sectionAddressOf('find-address'),
      cancelHref: pageAddressOf('notification-hub'),
      cancelText: words.cancel.notification
    })
  })

  it('carries the postcode to the results page for the section', () => {
    const ctx = contextForPage('find-address', {
      query: sectionQuery,
      body: { findAddressPostcode: 'bb44af' }
    })
    const page = hooks['find-address']

    const result = page.process(ctx, page.validate(ctx).value)

    expect(ctx.data.findAddressPostcode).toBe(POSTCODE_WITH_ADDRESSES)
    expect(result).toEqual({
      redirect: sectionAddressOf('find-address-select')
    })
  })

  it('lists the addresses at the postcode and returns the chosen one to the section add address page', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {})
    const ctx = contextForPage('find-address-select', {
      data: { findAddressPostcode: POSTCODE_WITH_ADDRESSES },
      query: sectionQuery,
      body: { foundAddressId: '0' }
    })
    const page = hooks['find-address-select']
    const model = {}

    await page.get(ctx, model)
    const outcome = await page.validate(ctx)

    expect(model.postcode).toBe(POSTCODE_WITH_ADDRESSES)
    expect(model.addressItems.slice(1).map(({ text }) => text)).toEqual(
      ADDRESSES_AT_POSTCODE.map(
        (address) => `${address}, ${POSTCODE_WITH_ADDRESSES}`
      )
    )
    expect(page.process(ctx, outcome.value)).toEqual({
      redirect: sectionAddressOf('consignment-add-address')
    })
    expect(ctx.data.foundAddress.step).toBe('place-of-destination')
  })

  it('opens the address book add page and warns once when no section is named and no address book category is chosen', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = contextForPage('find-address')

    const result = hooks['find-address'].load(ctx)

    expect(result).toEqual({ redirect: pageAddressOf('address-book-add') })
    expectOneLog(
      warn,
      'Find address opened for a step not found by postcode, redirected to its step',
      { addressCategory: null, sectionId: null },
      ctx
    )
  })
})

describe('the transporter type flow from the dashboards and the shortcut', () => {
  it.each(['home', 'live-animals', 'germinal-products'])(
    'switches the transporter type flow on from %s with transporter-design=new',
    (pageId) => {
      vi.spyOn(console, 'info').mockImplementation(() => {})
      const data = {}

      hooks[pageId].load(
        contextForPage(pageId, { data, query: { 'transporter-design': 'new' } })
      )

      expect(data.transporterTypeFlow).toBe(true)
    }
  )

  it('loads the transporter example with the flow on and no transporter, and opens the overview', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const data = {}
    const ctx = contextForPage('transporter-shortcut', { data })
    const { answers } = listedNotificationRecordOf(
      {},
      pageWordsOf('transporter-shortcut'),
      'GBN-AG-26-7K8M2S'
    )

    expect(hooks['transporter-shortcut'].load(ctx)).toEqual({
      redirect: pageAddressOf('notification-hub')
    })
    expect(data.notificationReference).toBe('GBN-AG-26-7K8M2S')
    expect(data.transporterTypeFlow).toBe(true)
    expect(data.transporter).toBeNull()
    expect(data.countryOfOrigin).toBe(answers.countryOfOrigin)
    expect(data.arrivalDateAtPort).toBe(answers.arrivalDateAtPort)
    expectOneLogAmongOthers(
      info,
      'Transporter example loaded',
      { reference: 'GBN-AG-26-7K8M2S' },
      ctx
    )
  })

  it('loads the transporter example with its arrival details complete', () => {
    vi.spyOn(console, 'info').mockImplementation(() => {})
    const data = {}
    const ctx = contextForPage('transporter-shortcut', { data })

    hooks['transporter-shortcut'].load(ctx)

    expect(completenessOf(ctx, REVIEW_OPTIONS).arrival).toBe(true)
  })

  it('switches the flow on and opens the home, warning once, when the example is deleted', () => {
    vi.spyOn(console, 'info').mockImplementation(() => {})
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const data = { deletedNotificationReferences: ['GBN-AG-26-7K8M2S'] }
    const ctx = contextForPage('transporter-shortcut', { data })

    expect(hooks['transporter-shortcut'].load(ctx)).toEqual({
      redirect: pageAddressOf('home')
    })
    expect(data.transporterTypeFlow).toBe(true)
    expectOneLog(
      warn,
      'Transporter example not found, redirected to the home',
      { reference: 'GBN-AG-26-7K8M2S' },
      ctx
    )
  })
})
