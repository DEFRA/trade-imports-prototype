import { describe, expect, it } from 'vitest'

const { resolveBackLink } = require('./back-link')
const { loadJourney } = require('./loader')

const backLinkOf = (journeyId, pageId) => {
  const journey = loadJourney(journeyId)
  return resolveBackLink(journey.byId.get(pageId), journey, {})
}

describe('the Back link of a page with no back rule', () => {
  it('goes to the page whose next rule leads to it', () => {
    expect(backLinkOf('page-type-examples', 'done')).toBe(
      '/page-type-examples/check-answers'
    )
  })

  it('goes to the task list whose task row opens it', () => {
    expect(backLinkOf('page-type-examples', 'arrival-date')).toBe(
      '/page-type-examples/tasks'
    )
  })

  it('goes to the task list for an add-another list page, not to the item page that returns to the list', () => {
    expect(backLinkOf('page-type-examples', 'transporters')).toBe(
      '/page-type-examples/tasks'
    )
  })

  it('goes to the page whose action button opens it', () => {
    expect(backLinkOf('review-juggling-applications', 'decision')).toBe(
      '/review-juggling-applications/application'
    )
  })

  it('goes to the page whose link action opens it', () => {
    expect(backLinkOf('renew-juggling-licence', 'one-login-create-email')).toBe(
      '/renew-juggling-licence/one-login-start'
    )
  })
})

describe('the Back link of a page reached only by a link in another page', () => {
  it.each(['renew-juggling-licence', 'sign-in-to-dashboard'])(
    'goes from the create sign in details page to the sign in page in %s',
    (journeyId) => {
      expect(backLinkOf(journeyId, 'government-gateway-email')).toBe(
        `/${journeyId}/government-gateway-sign-in`
      )
    }
  )
})

describe('the heroku-intro checker and notification type pages', () => {
  it('give the marketing standards question a Back link to the notification type question', () => {
    expect(
      backLinkOf('heroku-intro', 'check-notification-type-marketing-standards')
    ).toBe('/heroku-intro/check-notification-type')
  })

  it.each(['checker-answers', 'checker-answers2'])(
    'send %s on to the import notification start page',
    (pageId) => {
      const journey = loadJourney('heroku-intro')

      expect(journey.byId.get(pageId).next.map(({ goto }) => goto)).toEqual([
        'import-notification-start'
      ])
    }
  )
})
