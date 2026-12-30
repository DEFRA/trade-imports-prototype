import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  FIRST_NOTIFICATION_PAGE_IDS,
  hookedPageIdsOf,
  journeyContext,
  modelOf,
  quietInfoLog,
  itSavesAndReturnsToItsOwnOverview
} from '../../../test-support/converted-journey-context'

const hooks = require('./hooks')
const { CHED_REFERENCE_FORMAT } = require('../converted-heroku/draft-reference')
const { readHerokuOnlyData } = require('../converted-heroku/heroku-only-data')

const {
  contextWith,
  pageAddressOf,
  pageLinksOf,
  pageWordsOf,
  sessionWithSubmittedNotifications,
  viewContextForPage
} = journeyContext('live-animals-research-round-1')

const declaredLinkGotoOf = (pageId, linkText) =>
  pageLinksOf(pageId).find(({ text }) => text === linkText).goto

const inProgressExamples = () =>
  readHerokuOnlyData('dashboard-notifications').notifications.filter(
    ({ reviewVariant }) =>
      ['submitted', 'action-required'].includes(reviewVariant)
  )

afterEach(() => {
  vi.restoreAllMocks()
})

describe('the live animals research round 1 hooks', () => {
  it('writes a CHEDA draft reference on a page of a notification with none', () => {
    const ctx = contextWith({ data: {} })

    hooks.context(ctx)

    expect(ctx.data.notificationReference).toMatch(
      new RegExp(`^${CHED_REFERENCE_FORMAT.source}$`)
    )
    expect(ctx.data.notificationReference).toMatch(/ - CHEDA$/)
  })

  it("returns to the journey's own dashboard page when the add private transporter page is cancelled", async () => {
    quietInfoLog()
    const ctx = viewContextForPage('transporter-add-private', {
      body: { action: 'cancel' }
    })

    const { value } = await hooks['transporter-add-private'].validate(ctx)
    const outcome = hooks['transporter-add-private'].process(ctx, value)

    expect(outcome).toEqual({ redirect: pageAddressOf('dashboard') })
  })

  itSavesAndReturnsToItsOwnOverview('live-animals-research-round-1', hooks)

  it('opens the address the contact address page declares under its add a new branch address words, returning to the contact address', () => {
    const ctx = viewContextForPage('contact-address-for-consignment')

    const model = modelOf(hooks['contact-address-for-consignment'], ctx)

    expect(model.addAddressHref).toBe(
      `${declaredLinkGotoOf(
        'contact-address-for-consignment',
        pageWordsOf('contact-address-for-consignment').addBranchAddress
      )}?from=contact-address`
    )
  })

  it('opens the address the address picker declares under its Add a new address words, with the section', () => {
    const ctx = viewContextForPage('consignment-address-select', {
      query: { section: 'place-of-destination' }
    })

    const model = modelOf(hooks['consignment-address-select'], ctx)

    expect(model.addAddressHref).toBe(
      `${declaredLinkGotoOf(
        'consignment-address-select',
        pageWordsOf('consignment-address-select').addAddress
      )}?from=place-of-destination`
    )
  })

  it("lists the visitor's submitted notification and then the examples of every type that are submitted or need action on the dashboard, each with its consignee, consignor and IPAFFS tag, with the page file's results text and sort options", () => {
    const ipaffsTagClassByStatus = {
      Submitted: 'app-ipaffs-tag--submitted',
      'Submitted action required': 'app-ipaffs-tag--draft'
    }
    const words = pageWordsOf('dashboard')
    const data = sessionWithSubmittedNotifications(1)
    const [submitted] = data.submittedNotifications
    const { consignees, consignors } = readHerokuOnlyData(
      'ipaffs-dashboard-parties'
    )
    const examples = inProgressExamples()
    const ctx = viewContextForPage('dashboard', {
      data,
      query: { sort: 'newest' }
    })

    const model = modelOf(hooks.dashboard, ctx)

    expect(
      model.notifications.map(
        ({ reference, consignee, consignor, statusText, statusTagClass }) => ({
          reference,
          consignee,
          consignor,
          statusText,
          statusTagClass
        })
      )
    ).toEqual([
      {
        reference: submitted.reference,
        consignee: consignees[0],
        consignor: consignors[0],
        statusText: pageWordsOf('declaration').record.statusSubmitted,
        statusTagClass: 'app-ipaffs-tag--submitted'
      },
      ...examples.map((example) => ({
        reference: example.reference,
        consignee: example.consignee,
        consignor: example.consignor,
        statusText: example.statusText,
        statusTagClass: ipaffsTagClassByStatus[example.statusText]
      }))
    ])
    expect(model.resultsText).toBe(
      words.results.some.replace('{total}', String(examples.length + 1))
    )
    expect(model.sortItems).toEqual(
      words.sortOptions.map((option) => ({
        ...option,
        selected: option.value === 'newest'
      }))
    )
  })

  it("shows the page file's no results text on a dashboard with nothing listed", () => {
    const ctx = viewContextForPage('dashboard', {
      data: {
        deletedNotificationReferences: inProgressExamples().map(
          ({ reference }) => reference
        )
      }
    })

    const model = modelOf(hooks.dashboard, ctx)

    expect(model.notifications).toEqual([])
    expect(model.resultsText).toBe(pageWordsOf('dashboard').results.none)
  })

  it('holds the hooks of the first notification pages', () => {
    expect(hookedPageIdsOf(hooks)).toEqual(FIRST_NOTIFICATION_PAGE_IDS)
  })
})
