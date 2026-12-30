import fs from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import {
  journeyContext,
  modelOf,
  useFixedClock,
  withLinkAddresses
} from '../../../test-support/converted-journey-context'

const { typeDashboardPageOf } = require('./type-dashboard')
const { CHED_REFERENCE_FORMAT } = require('./draft-reference')
const { filled } = require('./filled-text')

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

const { viewContextForPage, pageWordsOf } = journeyContext(
  'cross-journey-dashboard'
)

const dashboardWords = () => pageWordsOf('live-animals').dashboard

const dashboardContext = (pageId, { query = {}, data = {} } = {}) =>
  viewContextForPage(pageId, { query, data })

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

describe('the notifications heading of a type dashboard', () => {
  it.each([
    ['germinal-products-research-round-1', 'live-animals'],
    ['germinal-products-research-round-1', 'germinal-products'],
    ['live-animals-research-round-2', 'germinal-products'],
    ['live-animals-research-round-2', 'live-animals']
  ])(
    'names the dashboard own type in %s on %s, where the words name a type',
    (journeyId, pageId) => {
      const roundContext = journeyContext(journeyId)
      const model = modelOf(
        typeDashboardPage,
        roundContext.viewContextForPage(pageId, { query: {}, data: {} })
      )

      expect(model.notificationsHeading).toBe(
        roundContext.pageWordsOf(pageId).notificationTypeNames[pageId]
      )
    }
  )

  it('keeps the journey words when they name no type', () => {
    expect(dashboardModelOf('germinal-products').notificationsHeading).toBe(
      dashboardWords().notifications
    )
  })

  it('lists the address of every type dashboard in the journey', () => {
    expect(dashboardModelOf('germinal-products').typeDashboardPaths).toEqual([
      '/cross-journey-dashboard/live-animals',
      '/cross-journey-dashboard/germinal-products'
    ])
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

describe('a type dashboard that searches, captions its cards and lists in the CHED format', () => {
  const round2 = journeyContext('live-animals-research-round-2')
  const searchingDashboardPage = typeDashboardPageOf({
    searches: true,
    showsCategoryCaption: true,
    referenceFormat: CHED_REFERENCE_FORMAT
  })
  const round2DashboardWords = () =>
    round2.pageWordsOf('live-animals').dashboard

  const searchingModelOf = (pageId, query = {}) =>
    modelOf(
      searchingDashboardPage,
      round2.viewContextForPage(pageId, { query, data: {} })
    )

  it('heads the live animals dashboard with the heading its words give the type, and the germinal products one with its type name', () => {
    expect(searchingModelOf('live-animals').dashboardPageHeading).toBe(
      round2DashboardWords().typeHeadings['live-animals']
    )
    expect(searchingModelOf('germinal-products').dashboardPageHeading).toBe(
      round2.pageWordsOf('germinal-products').notificationTypeNames[
        'germinal-products'
      ]
    )
  })

  it('lists, across every tab, exactly the notifications holding every word of the search, and counts them on each tab', () => {
    const model = searchingModelOf('live-animals', {
      search: 'Republic Ireland'
    })

    expect(referencesOf(model)).toEqual([
      'GB.2026.7963913 - CHEDA',
      'GB.2026.7963918 - CHEDA',
      'GB.2026.7963924 - CHEDA'
    ])
    expect(model.tabItems.map(({ count }) => count)).toEqual([2, 0, 1])
    expect(model.notificationSectionHeading).toBe(
      round2DashboardWords().sections.searched.heading
    )
  })

  it.each([
    ['none', 'Zebra', 'noResults', 0],
    ['one', 'Alpaca', 'oneResult', 1],
    ['many', 'Republic Ireland', 'manyResults', 3]
  ])(
    'counts %s found in a sentence quoting the search',
    (_, search, sentenceKey, count) => {
      const { searchState } = searchingModelOf('live-animals', { search })

      expect(searchState.resultsText).toBe(
        filled(round2DashboardWords().search[sentenceKey], { search, count })
      )
    }
  )

  it('clears the search to the dashboard address keeping the sort and tab', () => {
    const { searchState } = searchingModelOf('live-animals', {
      search: 'Alpaca',
      tab: 'past',
      sort: 'newest'
    })

    expect(searchState.clearHref).toBe(
      `${round2.pageAddressOf('live-animals')}?tab=past&sort=newest`
    )
  })

  it('gives a dashboard with no search a Clear search address and no results sentence', () => {
    expect(searchingModelOf('live-animals').searchState).toEqual({
      clearHref: round2.pageAddressOf('live-animals'),
      resultsText: null
    })
  })

  it('captions each card with its category', () => {
    const { notifications } = searchingModelOf('germinal-products', {
      tab: 'past'
    })

    expect(notifications.map(({ caption }) => caption)).toEqual(
      notifications.map(
        () =>
          round2.pageWordsOf('germinal-products').notificationTypeNames[
            'germinal-products'
          ]
      )
    )
  })
})

describe('a type dashboard that does not search', () => {
  it('lists the tab as it is whatever the query searches for, with no search state', () => {
    const searched = dashboardModelOf('live-animals', {
      query: { search: 'Republic Ireland' }
    })

    expect(referencesOf(searched)).toEqual(
      referencesOf(dashboardModelOf('live-animals'))
    )
    expect(searched).not.toHaveProperty('searchState')
  })
})
