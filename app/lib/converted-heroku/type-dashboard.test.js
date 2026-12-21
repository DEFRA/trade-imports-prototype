import fs from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import {
  journeyContext,
  useFixedClock,
  withLinkAddresses
} from '../../../test-support/converted-journey-context'

const { typeDashboardPageOf } = require('./type-dashboard')

const committedReadFileSync = fs.readFileSync

const withAddedLiveAnimalsDrafts = (file, ...rest) => {
  const contents = committedReadFileSync(file, ...rest)
  if (!String(file).endsWith('dashboard-notifications-testing3.json')) {
    return contents
  }
  const draft = JSON.parse(
    committedReadFileSync(String(file).replace('-testing3', ''), 'utf8')
  ).notifications.find(
    ({ categoryLabel, reviewVariant }) =>
      categoryLabel === 'Live animals' && reviewVariant === 'draft'
  )
  const addedDraftReferences = [1, 2, 3, 4, 5, 6].map(
    (number) => `GBN-AG-26-PAGE0${number}`
  )
  return JSON.stringify([
    ...JSON.parse(contents),
    ...addedDraftReferences.map((reference) => ({ ...draft, reference }))
  ])
}

vi.spyOn(fs, 'readFileSync').mockImplementation(withAddedLiveAnimalsDrafts)

const { contextForPage, pageWordsOf } = journeyContext(
  'cross-journey-dashboard'
)

const dashboardWords = () => pageWordsOf('live-animals').dashboard

const dashboardContext = (pageId, { query = {}, data = {} } = {}) => ({
  ...contextForPage(pageId, { query, data }),
  res: { locals: {} }
})

const modelOf = (page, ctx) => {
  const model = {}
  page.get(ctx, model)
  return model
}

const typeDashboardPage = typeDashboardPageOf()

const dashboardModelOf = (pageId, options) =>
  modelOf(typeDashboardPage, dashboardContext(pageId, options))

const referencesOf = (model) =>
  model.notifications.map(({ reference }) => reference)

useFixedClock(new Date(2026, 5, 1))

describe('a type dashboard', () => {
  it('lists only the notifications of its own type, headed with its type name', () => {
    const live = dashboardModelOf('live-animals', { query: { tab: 'past' } })
    const germinal = dashboardModelOf('germinal-products', {
      query: { tab: 'past' }
    })
    const names = pageWordsOf('live-animals').notificationTypeNames

    expect(
      live.notifications.every(
        ({ categoryLabel }) => categoryLabel === names['live-animals']
      )
    ).toBe(true)
    expect(
      germinal.notifications.every(
        ({ categoryLabel }) => categoryLabel === names['germinal-products']
      )
    ).toBe(true)
    expect(live.dashboardPageHeading).toBe(names['live-animals'])
    expect(germinal.dashboardPageHeading).toBe(names['germinal-products'])
  })

  it('counts on each tab the notifications it lists', () => {
    const { tabItems } = dashboardModelOf('germinal-products')

    expect(tabItems.map(({ count }) => count)).toEqual(
      tabItems.map(({ id }) => {
        const query = id === 'in-progress' ? {} : { tab: id }
        return dashboardModelOf('germinal-products', { query }).notifications
          .length
      })
    )
  })

  it('opens on the in-progress tab and lists every tab with its words', () => {
    const model = dashboardModelOf('live-animals')

    expect(model.activeTab).toBe('in-progress')
    expect(model.tabItems.map(({ id, text }) => [id, text])).toEqual([
      ['in-progress', dashboardWords().tabs['in-progress']],
      ['drafts', dashboardWords().tabs.drafts],
      ['past', dashboardWords().tabs.past]
    ])
    expect(model.notifications.length).toBeGreaterThan(0)
    expect(
      model.notifications.every(({ reviewVariant }) =>
        ['submitted', 'action-required'].includes(reviewVariant)
      )
    ).toBe(true)
  })

  it('lists only the draft notifications on the drafts tab', () => {
    const model = dashboardModelOf('live-animals', {
      query: { tab: 'drafts' }
    })

    expect(model.activeTab).toBe('drafts')
    expect(
      model.notifications.every(
        ({ reviewVariant }) => reviewVariant === 'draft'
      )
    ).toBe(true)
    expect(model.notificationSectionHeading).toBe(
      dashboardWords().sections.drafts.heading
    )
  })

  it('searches across every tab when a status filter is set, naming the match count', () => {
    const model = dashboardModelOf('live-animals', {
      query: { status: 'past' }
    })
    const pastCount = dashboardModelOf('live-animals', {
      query: { tab: 'past' }
    }).tabItems.find(({ id }) => id === 'past').count

    expect(model.filtersActive).toBe(true)
    expect(
      model.notifications.every(
        ({ reviewVariant }) => reviewVariant === 'submission-complete'
      )
    ).toBe(true)
    expect(model.notificationSectionHeading).toBe(
      dashboardWords().sections.filtered.heading
    )
    expect(model.filterMatchesText).toBe(
      dashboardWords().manyMatches.replace('{count}', String(pastCount))
    )
  })

  it('narrows the filtered list to the notifications that need action', () => {
    const model = dashboardModelOf('live-animals', {
      query: { needsAction: '1' }
    })

    expect(model.needsActionFilter).toBe(true)
    expect(model.notifications.length).toBeGreaterThan(0)
    expect(
      model.notifications.every(
        ({ reviewVariant }) => reviewVariant === 'action-required'
      )
    ).toBe(true)
  })

  it('ignores a status that is not one of the offered statuses', () => {
    const model = dashboardModelOf('live-animals', {
      query: { status: 'unknown' }
    })

    expect(model.filtersActive).toBe(false)
    expect(model.statusFilterItems.find(({ selected }) => selected).value).toBe(
      ''
    )
  })

  it('selects the sort the query asks for', () => {
    const model = dashboardModelOf('live-animals', {
      query: { sort: 'newest' }
    })

    expect(model.sortItems.find(({ selected }) => selected).value).toBe(
      'newest'
    )
  })

  it('draws the creating and viewing addresses from the page links', () => {
    const words = dashboardWords()
    const model = modelOf(
      typeDashboardPage,
      withLinkAddresses(dashboardContext('live-animals'), {
        [words.createNew]: '/elsewhere/create',
        [words.card.view]: '/elsewhere/view'
      })
    )

    expect(model.createNotificationHref).toBe(
      '/elsewhere/create?category=live-animals'
    )
    expect(model.notifications[0].viewHref).toBe(
      `/elsewhere/view?reference=${model.notifications[0].reference}`
    )
  })

  it('opens a notification being amended on the amend link, resuming it', () => {
    const words = dashboardWords()
    const model = modelOf(
      typeDashboardPage,
      withLinkAddresses(
        dashboardContext('live-animals', { query: { tab: 'drafts' } }),
        { [words.card.resumeAmend]: '/elsewhere/amend' }
      )
    )

    const amendCard = model.notifications.find(({ isAmend }) => isAmend)
    expect(amendCard.viewHref).toBe(
      `/elsewhere/amend?reference=${amendCard.reference}&resume=1`
    )
  })

  it('takes its status words from the page words', () => {
    const ctx = dashboardContext('live-animals', { query: { tab: 'drafts' } })
    const { dashboard } = ctx.page.content.text
    ctx.page.content = {
      text: {
        ...ctx.page.content.text,
        dashboard: {
          ...dashboard,
          status: { ...dashboard.status, draft: 'Started' }
        }
      }
    }

    const model = modelOf(typeDashboardPage, ctx)

    expect(
      model.notifications.map(({ statusDisplay }) => statusDisplay.text)
    ).toContain('Started')
  })
})

describe('a deleted notification on a type dashboard', () => {
  it('is left out, and the success banner names it once', () => {
    const [deleted] = referencesOf(
      dashboardModelOf('live-animals', { query: { tab: 'past' } })
    )
    const data = {
      deletedNotificationReferences: [deleted],
      deletedNotificationReference: deleted
    }

    const first = dashboardModelOf('live-animals', {
      query: { tab: 'past' },
      data
    })
    const again = dashboardModelOf('live-animals', {
      query: { tab: 'past' },
      data
    })

    expect(referencesOf(first)).not.toContain(deleted)
    expect(first.successMessage).toBe(
      dashboardWords().deleted.replace('{reference}', deleted)
    )
    expect(again.successMessage).toBeNull()
  })
})

describe('the pages of a type dashboard tab', () => {
  const draftsPage = (page) =>
    dashboardModelOf('live-animals', {
      query: { tab: 'drafts', ...(page ? { page } : {}) }
    })

  it('shows 8 of 9 drafts on the first page with a link to the next', () => {
    const model = draftsPage()

    expect(model.tabItems.find(({ id }) => id === 'drafts').count).toBe(9)
    expect(model.notifications).toHaveLength(8)
    expect(model.currentPage).toBe(1)
    expect(model.pagination.next).toEqual({
      href: '/cross-journey-dashboard/live-animals?tab=drafts&page=2',
      text: dashboardWords().next
    })
    expect(model.pagination.previous).toBeNull()
  })

  it('shows the ninth draft on the second page with a link back to the first', () => {
    const first = draftsPage()
    const second = draftsPage('2')

    expect(second.notifications).toHaveLength(1)
    expect(referencesOf(first)).not.toContain(referencesOf(second)[0])
    expect(second.currentPage).toBe(2)
    expect(second.pagination.previous).toEqual({
      href: '/cross-journey-dashboard/live-animals?tab=drafts',
      text: dashboardWords().previous
    })
    expect(second.pagination.next).toBeNull()
  })
})

describe('the options of a type dashboard', () => {
  it('has no summary and no back link with no options', () => {
    const model = dashboardModelOf('live-animals')

    expect(model).not.toHaveProperty('summary')
    expect(model).not.toHaveProperty('backLink')
  })

  it('has a summary of the type with showsSummary', () => {
    const model = modelOf(
      typeDashboardPageOf({ showsSummary: true }),
      dashboardContext('germinal-products')
    )

    expect(model.summary).toEqual({
      actionNeededCount: 1,
      statusUpdatedCount: 1,
      actionNeededHref:
        '/cross-journey-dashboard/actions?category=germinal-products',
      statusUpdatedHref:
        '/cross-journey-dashboard/changes?category=germinal-products'
    })
    expect(model).not.toHaveProperty('backLink')
  })

  it('has the declared Back link with showsBackLink', () => {
    const model = modelOf(
      typeDashboardPageOf({ showsBackLink: true }),
      withLinkAddresses(dashboardContext('germinal-products'), {
        [dashboardWords().back]: '/elsewhere/home'
      })
    )

    expect(model.backLink).toBe('/elsewhere/home')
    expect(model).not.toHaveProperty('summary')
  })
})
