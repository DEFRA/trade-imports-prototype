import { describe, expect, it } from 'vitest'
import {
  journeyContext,
  useFixedClock
} from '../../../test-support/converted-journey-context'
import { readHerokuOnlyData } from '../converted-heroku/heroku-only-data'

const { typeDashboardPage } = require('./dashboard')

const { contextForPage, pageWordsOf } = journeyContext('sign-in-to-dashboard')

const examples = readHerokuOnlyData('dashboard-notifications').notifications
const dashboardWords = (pageId) => pageWordsOf(pageId).dashboard

const dashboardContext = (pageId, { query = {}, data, locals = {} } = {}) => ({
  ...contextForPage(pageId, { query, data }),
  res: { locals }
})

const modelOf = (pageId, options) => {
  const model = {}
  typeDashboardPage.get(dashboardContext(pageId, options), model)
  return model
}

const referencesOf = (model) =>
  model.notifications.map(({ reference }) => reference)

useFixedClock(new Date(2026, 5, 1))

describe('a type dashboard', () => {
  it('lists only the notifications of its own type', () => {
    const live = modelOf('live-animals', { query: { tab: 'past' } })
    const germinal = modelOf('germinal-products', {
      query: { tab: 'past' }
    })

    expect(
      live.notifications.every(
        ({ categoryLabel }) => categoryLabel === 'Live animals'
      )
    ).toBe(true)
    expect(
      germinal.notifications.every(
        ({ categoryLabel }) => categoryLabel === 'Germinal products'
      )
    ).toBe(true)
    expect(live.dashboardPageHeading).toBe('Live animals')
    expect(germinal.dashboardPageHeading).toBe('Germinal products')
  })

  it('counts on each tab the notifications it lists', () => {
    const { tabItems } = modelOf('live-animals')

    expect(tabItems.map(({ count }) => count)).toEqual(
      tabItems.map(({ id }) => {
        const query = id === 'in-progress' ? {} : { tab: id }
        return modelOf('live-animals', { query }).notifications.length
      })
    )
  })

  it('opens on the in-progress tab and lists every tab with its words', () => {
    const model = modelOf('live-animals')

    expect(model.activeTab).toBe('in-progress')
    expect(model.tabItems.map(({ id, text }) => [id, text])).toEqual([
      ['in-progress', dashboardWords('live-animals').tabs['in-progress']],
      ['drafts', dashboardWords('live-animals').tabs.drafts],
      ['past', dashboardWords('live-animals').tabs.past]
    ])
    expect(model.notifications.length).toBeGreaterThan(0)
    expect(
      model.notifications.every(({ reviewVariant }) =>
        ['submitted', 'action-required'].includes(reviewVariant)
      )
    ).toBe(true)
  })

  it('lists only the draft notifications on the drafts tab', () => {
    const model = modelOf('live-animals', { query: { tab: 'drafts' } })

    expect(model.activeTab).toBe('drafts')
    expect(
      model.notifications.every(
        ({ reviewVariant }) => reviewVariant === 'draft'
      )
    ).toBe(true)
    expect(model.notificationSectionHeading).toBe(
      dashboardWords('live-animals').sections.drafts.heading
    )
  })

  it('searches across every tab when a status filter is set, naming the match count', () => {
    const model = modelOf('live-animals', { query: { status: 'past' } })

    expect(model.filtersActive).toBe(true)
    expect(
      model.notifications.every(
        ({ reviewVariant }) => reviewVariant === 'submission-complete'
      )
    ).toBe(true)
    expect(model.notificationSectionHeading).toBe(
      dashboardWords('live-animals').sections.filtered.heading
    )
    expect(model.filterMatchesText).toBe(
      dashboardWords('live-animals').manyMatches.replace(
        '{count}',
        String(
          examples.filter(
            ({ categoryLabel, reviewVariant }) =>
              categoryLabel === 'Live animals' &&
              reviewVariant === 'submission-complete'
          ).length
        )
      )
    )
  })

  it('narrows the filtered list to the notifications that need action', () => {
    const model = modelOf('live-animals', { query: { needsAction: '1' } })

    expect(model.needsActionFilter).toBe(true)
    expect(
      model.notifications.every(
        ({ reviewVariant }) => reviewVariant === 'action-required'
      )
    ).toBe(true)
  })

  it('ignores a status that is not one of the offered statuses', () => {
    const model = modelOf('live-animals', { query: { status: 'unknown' } })

    expect(model.filtersActive).toBe(false)
    expect(model.statusFilterItems.find(({ selected }) => selected).value).toBe(
      ''
    )
  })

  it('draws the creating and viewing addresses from the page links', () => {
    const ctx = dashboardContext('live-animals')
    const changedLinks = ctx.page.links.map((link) =>
      link.text === dashboardWords('live-animals').createNew
        ? { ...link, goto: '/elsewhere/create' }
        : link.text === dashboardWords('live-animals').card.view
          ? { ...link, goto: '/elsewhere/view' }
          : link
    )
    const model = {}

    typeDashboardPage.get(
      { ...ctx, page: { ...ctx.page, links: changedLinks } },
      model
    )

    expect(model.createNotificationHref).toBe(
      '/elsewhere/create?category=live-animals'
    )
    expect(model.notifications[0].viewHref).toBe(
      `/elsewhere/view?reference=${model.notifications[0].reference}`
    )
  })

  it('opens a notification being amended on the amend link, resuming it', () => {
    const ctx = dashboardContext('live-animals', { query: { tab: 'drafts' } })
    const amendGoto = ctx.page.links.find(
      ({ text }) => text === dashboardWords('live-animals').card.resumeAmend
    ).goto
    const model = {}

    typeDashboardPage.get(ctx, model)

    const amendCard = model.notifications.find(({ isAmend }) => isAmend)
    expect(amendCard.viewHref).toBe(
      `${amendGoto}?reference=${amendCard.reference}&resume=1`
    )
  })

  it('names the next service update and how many more there are', () => {
    const serviceUpdate = { id: 'one', heading: 'Heading', text: 'Text' }
    const model = modelOf('live-animals', {
      locals: { serviceUpdate, moreServiceUpdatesCount: 2 }
    })

    expect(model.moreServiceUpdatesText).toBe(
      dashboardWords('live-animals').serviceUpdate.moreMany.replace(
        '{count}',
        '2'
      )
    )
    expect(model.markServiceUpdateReadHref).toBe(
      '/sign-in-to-dashboard/hide-service-update?id=one'
    )
  })

  it('offers all service updates when there is none more to read', () => {
    const model = modelOf('live-animals', {
      locals: {
        serviceUpdate: { id: 'one', heading: 'Heading', text: 'Text' },
        moreServiceUpdatesCount: 0
      }
    })

    expect(model.moreServiceUpdatesText).toBe(
      dashboardWords('live-animals').serviceUpdate.viewAll
    )
  })

  it('leaves out a notification the session has deleted and shows the success banner once', () => {
    const deleted = referencesOf(
      modelOf('live-animals', { query: { tab: 'past' } })
    )[0]
    const data = {
      deletedNotificationReferences: [deleted],
      deletedNotificationReference: deleted
    }
    const first = modelOf('live-animals', { query: { tab: 'past' }, data })
    const again = modelOf('live-animals', { query: { tab: 'past' }, data })

    expect(referencesOf(first)).not.toContain(deleted)
    expect(first.successMessage).toBe(
      dashboardWords('live-animals').deleted.replace('{reference}', deleted)
    )
    expect(again.successMessage).toBeNull()
  })

  it('takes its status words from the page words', () => {
    const ctx = dashboardContext('live-animals', { query: { tab: 'drafts' } })
    const { dashboard } = ctx.page.content.text
    const model = {}

    typeDashboardPage.get(
      {
        ...ctx,
        page: {
          ...ctx.page,
          content: {
            text: {
              dashboard: {
                ...dashboard,
                status: { ...dashboard.status, draft: 'Started' }
              }
            }
          }
        }
      },
      model
    )

    expect(
      model.notifications.map(({ statusDisplay }) => statusDisplay.text)
    ).toContain('Started')
  })
})
