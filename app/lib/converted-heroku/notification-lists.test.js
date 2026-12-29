import { describe, expect, it } from 'vitest'
import {
  journeyContext,
  modelOf,
  withLinkAddresses
} from '../../../test-support/converted-journey-context'

const {
  dashboardHomePage,
  notificationListPagesOf,
  sortItemsOf
} = require('./notification-lists')
const { CHED_REFERENCE_FORMAT } = require('./draft-reference')
const { readHerokuOnlyData } = require('./heroku-only-data')

const { dashboardActionsPage, dashboardChangesPage, dashboardInspectionPage } =
  notificationListPagesOf()

const { viewContextForPage, pageWordsOf } = journeyContext(
  'sign-in-to-dashboard'
)

const modelWithLinkAddressesOf = (
  page,
  pageId,
  { query, data, linkAddresses = {} } = {}
) =>
  modelOf(
    page,
    withLinkAddresses(
      viewContextForPage(pageId, { query, data }),
      linkAddresses
    )
  )

describe('the cross-type dashboard', () => {
  it('links the dashboard of each type with its tasks and updates, and leaves the plants links open', () => {
    const { sections } = modelWithLinkAddressesOf(
      dashboardHomePage,
      'dashboard-home'
    )

    expect(
      sections.map(({ id, dashboardHref, tasksHref, updatesHref }) => ({
        id,
        dashboardHref,
        tasksHref,
        updatesHref
      }))
    ).toEqual([
      {
        id: 'live-animals',
        dashboardHref: '/sign-in-to-dashboard/live-animals',
        tasksHref:
          '/sign-in-to-dashboard/dashboard-actions?category=live-animals',
        updatesHref:
          '/sign-in-to-dashboard/dashboard-changes?category=live-animals'
      },
      {
        id: 'germinal-products',
        dashboardHref: '/sign-in-to-dashboard/germinal-products',
        tasksHref:
          '/sign-in-to-dashboard/dashboard-actions?category=germinal-products',
        updatesHref:
          '/sign-in-to-dashboard/dashboard-changes?category=germinal-products'
      },
      {
        id: 'plants',
        dashboardHref: '#',
        tasksHref: '#',
        updatesHref: '#'
      }
    ])
  })

  it('opens Create new at the address its link declares', () => {
    const { createNotificationHref } = modelWithLinkAddressesOf(
      dashboardHomePage,
      'dashboard-home',
      {
        linkAddresses: {
          [pageWordsOf('dashboard-home').createNew]: '/elsewhere/create'
        }
      }
    )

    expect(createNotificationHref).toBe('/elsewhere/create')
  })

  it('opens View tasks, View updates and Use template at the addresses their links declare', () => {
    const words = pageWordsOf('dashboard-home')

    const { sections, templatesHref } = modelWithLinkAddressesOf(
      dashboardHomePage,
      'dashboard-home',
      {
        linkAddresses: {
          [words.cards.actionNeeded.link]: '/elsewhere/tasks',
          [words.cards.statusUpdates.link]: '/elsewhere/updates',
          [words.useTemplate]: '/elsewhere/templates'
        }
      }
    )

    expect(sections[0]).toMatchObject({
      tasksHref: '/elsewhere/tasks?category=live-animals',
      updatesHref: '/elsewhere/updates?category=live-animals'
    })
    expect(templatesHref).toBe('/elsewhere/templates')
  })
})

describe('the actions list', () => {
  it('lists only notifications that need action', () => {
    const { list } = modelWithLinkAddressesOf(
      dashboardActionsPage,
      'dashboard-actions'
    )

    expect(list.notifications.length).toBeGreaterThan(0)
    expect(list.notifications.every(({ needsAction }) => needsAction)).toBe(
      true
    )
  })

  it('lists only the notification type asked for and goes back to its dashboard', () => {
    const { list, backLink } = modelWithLinkAddressesOf(
      dashboardActionsPage,
      'dashboard-actions',
      { query: { category: 'germinal-products' } }
    )

    expect(
      list.notifications.every(
        ({ categoryLabel }) => categoryLabel === 'Germinal products'
      )
    ).toBe(true)
    expect(backLink).toBe('/sign-in-to-dashboard/germinal-products')
  })

  it('goes back to the cross-type dashboard without a notification type', () => {
    const { backLink } = modelWithLinkAddressesOf(
      dashboardActionsPage,
      'dashboard-actions'
    )

    expect(backLink).toBe('/sign-in-to-dashboard/dashboard-home')
  })

  it('goes back to the address its Back link declares without a notification type', () => {
    const { backLink } = modelWithLinkAddressesOf(
      dashboardActionsPage,
      'dashboard-actions',
      {
        linkAddresses: {
          [pageWordsOf('dashboard-actions').dashboard.back]: '/elsewhere/home'
        }
      }
    )

    expect(backLink).toBe('/elsewhere/home')
  })

  it('leaves out a deleted notification', () => {
    const { list } = modelWithLinkAddressesOf(
      dashboardActionsPage,
      'dashboard-actions'
    )
    const [first] = list.notifications

    const afterDelete = modelWithLinkAddressesOf(
      dashboardActionsPage,
      'dashboard-actions',
      {
        data: { deletedNotificationReferences: [first.reference] }
      }
    )

    expect(
      afterDelete.list.notifications.map(({ reference }) => reference)
    ).not.toContain(first.reference)
  })

  it('opens each View link at the address the page declares, with the reference', () => {
    const { list } = modelWithLinkAddressesOf(
      dashboardActionsPage,
      'dashboard-actions',
      {
        linkAddresses: {
          [pageWordsOf('dashboard-actions').dashboard.card.view]:
            '/elsewhere/view'
        }
      }
    )

    expect(list.notifications[0].viewHref).toBe(
      `/elsewhere/view?reference=${list.notifications[0].reference}`
    )
  })

  it('shows the results range and the sort items with the chosen one selected', () => {
    const { list } = modelWithLinkAddressesOf(
      dashboardActionsPage,
      'dashboard-actions',
      {
        query: { sort: 'newest' }
      }
    )

    expect(list.resultsText).toMatch(/^Show 1-\d+ of \d+ results$/)
    expect(list.sortItems.find(({ selected }) => selected).value).toBe('newest')
  })
})

describe('the actions list of a journey listing in the CHED reference format', () => {
  const chedListPages = notificationListPagesOf({
    referenceFormat: CHED_REFERENCE_FORMAT,
    showsCategoryCaption: true
  })

  it('lists the examples needing action under their CHED references, each captioned with its category', () => {
    const { list } = modelWithLinkAddressesOf(
      chedListPages.dashboardActionsPage,
      'dashboard-actions'
    )

    expect(list.notifications.length).toBeGreaterThan(0)
    expect(list.notifications.map(({ reference }) => reference)).toEqual(
      list.notifications.map(() =>
        expect.stringMatching(/^GB\.2026\.\d{7} - CHED[AP]$/)
      )
    )
    expect(list.notifications.map(({ caption }) => caption)).toEqual(
      list.notifications.map(({ categoryLabel }) => categoryLabel)
    )
  })
})

describe('the changes list', () => {
  it('groups the changed notifications under the section headings that have any', () => {
    const { sections } = modelWithLinkAddressesOf(
      dashboardChangesPage,
      'dashboard-changes'
    )

    expect(sections.map(({ heading }) => heading)).toEqual([
      'Passed inspection',
      'Needs inspection',
      'Delayed'
    ])
    expect(
      sections.every(({ notifications }) => notifications.length > 0)
    ).toBe(true)
  })
})

describe('the inspection list', () => {
  it('lists only notifications chosen for inspection and goes back to the cross-type dashboard', () => {
    const { list, backLink } = modelWithLinkAddressesOf(
      dashboardInspectionPage,
      'dashboard-inspection'
    )

    expect(list.notifications.length).toBeGreaterThan(0)
    expect(
      list.notifications.every(({ chosenForInspection }) => chosenForInspection)
    ).toBe(true)
    expect(backLink).toBe('/sign-in-to-dashboard/dashboard-home')
  })
})

describe('#sortItemsOf', () => {
  it('marks the option the sort asks for selected among the options given', () => {
    const { sortOptions } = journeyContext(
      'live-animals-research-round-1'
    ).pageWordsOf('dashboard')
    const asked = sortOptions.at(-1)

    expect(sortItemsOf(asked.value, sortOptions)).toEqual(
      sortOptions.map((option) => ({
        ...option,
        selected: option === asked
      }))
    )
  })

  it("marks the option the sort asks for selected among the dashboard notifications' own options when none are given", () => {
    const { sortItems } = readHerokuOnlyData('dashboard-notifications')

    expect(sortItemsOf('newest')).toEqual(
      sortItems.map((item) => ({ ...item, selected: item.value === 'newest' }))
    )
  })
})
