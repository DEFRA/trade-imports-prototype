import { describe, expect, it } from 'vitest'
import {
  journeyContext,
  withLinkAddresses
} from '../../../test-support/converted-journey-context'

const {
  dashboardHomePage,
  dashboardActionsPage,
  dashboardChangesPage,
  dashboardInspectionPage
} = require('./notification-lists')

const { contextForPage, pageWordsOf } = journeyContext('sign-in-to-dashboard')

const modelOf = (page, pageId, { query, data, linkAddresses = {} } = {}) => {
  const model = {}
  page.get(
    {
      ...withLinkAddresses(
        contextForPage(pageId, { query, data }),
        linkAddresses
      ),
      res: { locals: {} }
    },
    model
  )
  return model
}

describe('the cross-type dashboard', () => {
  it('links the dashboard of each type with its tasks and updates, and leaves the plants links open', () => {
    const { sections } = modelOf(dashboardHomePage, 'dashboard-home')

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
    const { createNotificationHref } = modelOf(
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

    const { sections, templatesHref } = modelOf(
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
    const { list } = modelOf(dashboardActionsPage, 'dashboard-actions')

    expect(list.notifications.length).toBeGreaterThan(0)
    expect(list.notifications.every(({ needsAction }) => needsAction)).toBe(
      true
    )
  })

  it('lists only the notification type asked for and goes back to its dashboard', () => {
    const { list, backLink } = modelOf(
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
    const { backLink } = modelOf(dashboardActionsPage, 'dashboard-actions')

    expect(backLink).toBe('/sign-in-to-dashboard/dashboard-home')
  })

  it('goes back to the address its Back link declares without a notification type', () => {
    const { backLink } = modelOf(dashboardActionsPage, 'dashboard-actions', {
      linkAddresses: {
        [pageWordsOf('dashboard-actions').dashboard.back]: '/elsewhere/home'
      }
    })

    expect(backLink).toBe('/elsewhere/home')
  })

  it('leaves out a deleted notification', () => {
    const { list } = modelOf(dashboardActionsPage, 'dashboard-actions')
    const [first] = list.notifications

    const afterDelete = modelOf(dashboardActionsPage, 'dashboard-actions', {
      data: { deletedNotificationReferences: [first.reference] }
    })

    expect(
      afterDelete.list.notifications.map(({ reference }) => reference)
    ).not.toContain(first.reference)
  })

  it('opens each View link at the address the page declares, with the reference', () => {
    const { list } = modelOf(dashboardActionsPage, 'dashboard-actions', {
      linkAddresses: {
        [pageWordsOf('dashboard-actions').dashboard.card.view]:
          '/elsewhere/view'
      }
    })

    expect(list.notifications[0].viewHref).toBe(
      `/elsewhere/view?reference=${list.notifications[0].reference}`
    )
  })

  it('shows the results range and the sort items with the chosen one selected', () => {
    const { list } = modelOf(dashboardActionsPage, 'dashboard-actions', {
      query: { sort: 'newest' }
    })

    expect(list.resultsText).toMatch(/^Show 1-\d+ of \d+ results$/)
    expect(list.sortItems.find(({ selected }) => selected).value).toBe('newest')
  })
})

describe('the changes list', () => {
  it('groups the changed notifications under the section headings that have any', () => {
    const { sections } = modelOf(dashboardChangesPage, 'dashboard-changes')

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
    const { list, backLink } = modelOf(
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
