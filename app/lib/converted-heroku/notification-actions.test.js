import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  expectOneLog,
  journeyContext,
  withLinkAddresses
} from '../../../test-support/converted-journey-context'
import { dashboardNotificationExample } from './heroku-only-data'
import { listedExamples } from './notification-examples'

const {
  speciesGroupsOf,
  notificationActionPagesOf
} = require('./notification-actions')

const homeAddress = '/home'
const deletedAddress = '/typed'

const { deleteNotificationPage, amendNotificationPage } =
  notificationActionPagesOf({
    unknownReferenceAddressOf: () => homeAddress,
    deletedNotificationAddressOf: () => deletedAddress
  })

const { contextForPage, pageWordsOf } = journeyContext('sign-in-to-dashboard')

const dashboardWords = () => pageWordsOf('live-animals').dashboard
const [example] = listedExamples({}, dashboardWords(), 'Live animals')

const contextFor = (pageId, reference, { data } = {}) => ({
  ...contextForPage(pageId, { query: { reference }, data }),
  res: { locals: {} }
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('deleting a notification', () => {
  it('shows the named notification and the address to delete it', () => {
    const model = {}

    deleteNotificationPage.get(
      contextFor('delete-notification', example.reference),
      model
    )

    expect(model.summaryRows.map(({ value }) => value.text)).toEqual([
      example.reference,
      'Sheep (Ovis Aries), Goat (Capra Hircus)',
      '3',
      example.origin
    ])
    expect(model.deleteAction).toBe(
      `/sign-in-to-dashboard/delete-notification?reference=${example.reference}`
    )
  })

  it('redirects to the address given for an unknown reference and warns once with the reference', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = contextFor('delete-notification', 'GBN-NONE')

    expect(deleteNotificationPage.load(ctx)).toEqual({ redirect: homeAddress })
    expectOneLog(
      warn,
      'Notification not found, redirected to the dashboard',
      { reference: 'GBN-NONE' },
      ctx
    )
  })

  it('stores the deletion, logs once and returns to the address given for a deleted notification', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const data = {}
    const ctx = contextFor('delete-notification', example.reference, { data })
    const { value } = deleteNotificationPage.validate(ctx)

    const outcome = deleteNotificationPage.process(ctx, value)

    expect(data.deletedNotificationReferences).toEqual([example.reference])
    expect(data.deletedNotificationReference).toBe(example.reference)
    expect(outcome).toEqual({ redirect: deletedAddress })
    expectOneLog(
      info,
      'Notification deleted',
      { reference: example.reference },
      ctx
    )
  })

  it('redirects to the address given for an unknown reference when the reference is already deleted', () => {
    const data = { deletedNotificationReferences: [example.reference] }

    const ctx = contextFor('delete-notification', example.reference, { data })

    expect(deleteNotificationPage.load(ctx)).toEqual({ redirect: homeAddress })
  })

  it('stores nothing for an unknown reference on confirming and warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const data = {}
    const ctx = contextFor('delete-notification', 'GBN-NONE', { data })
    const { value } = deleteNotificationPage.validate(ctx)

    const outcome = deleteNotificationPage.process(ctx, value)

    expect(data.deletedNotificationReferences).toBeUndefined()
    expect(outcome).toEqual({ redirect: homeAddress })
    expectOneLog(
      warn,
      'Notification not found, redirected to the dashboard',
      { reference: 'GBN-NONE' },
      ctx
    )
  })

  it('follows the declared cancel link when its address changes', () => {
    const ctx = contextFor('delete-notification', example.reference)
    ctx.page.links = [{ goto: '/elsewhere/review', text: 'No, cancel' }]
    const model = {}

    deleteNotificationPage.get(ctx, model)

    expect(model.backLink).toBe(
      `/elsewhere/review?reference=${example.reference}`
    )
  })
})

describe('amending a notification', () => {
  it('shows the named notification with the declared confirm and cancel addresses', () => {
    const words = pageWordsOf('amend-notification')
    const model = {}

    amendNotificationPage.get(
      withLinkAddresses(contextFor('amend-notification', example.reference), {
        [words.confirm]: '/elsewhere/amend',
        [words.cancel]: '/elsewhere/review'
      }),
      model
    )

    expect(model.summaryRows[0].value.text).toBe(example.reference)
    expect(model.amendAction).toBe(
      `/elsewhere/amend?reference=${example.reference}`
    )
    expect(model.backLink).toBe(
      `/elsewhere/review?reference=${example.reference}`
    )
  })

  it('redirects to the address given for an unknown reference and warns once with the reference', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = contextFor('amend-notification', 'GBN-NONE')

    expect(amendNotificationPage.load(ctx)).toEqual({ redirect: homeAddress })
    expectOneLog(
      warn,
      'Notification not found, redirected to the dashboard',
      { reference: 'GBN-NONE' },
      ctx
    )
  })
})

describe('the species of a notification', () => {
  it('leaves out an unknown species id and warns once with the reference and the id', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = contextFor('delete-notification', example.reference)
    const { selectedSpecies } = dashboardNotificationExample(example)

    const groups = speciesGroupsOf(ctx, {
      reference: example.reference,
      selectedSpecies: ['no-such-species', ...selectedSpecies]
    })

    expect([...groups.keys()].length).toBeGreaterThan(0)
    expect(groups).toEqual(
      speciesGroupsOf(ctx, { reference: example.reference, selectedSpecies })
    )
    expect(warn).toHaveBeenCalledWith(
      'Species not found, left out of the commodity row',
      {
        journeyId: ctx.journey.id,
        pageId: ctx.page.id,
        reference: example.reference,
        speciesId: 'no-such-species'
      }
    )
  })
})
