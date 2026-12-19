import { describe, expect, it } from 'vitest'
import { journeyContext } from '../../../test-support/converted-journey-context'

const { applyHeaderItems } = require('./header')

const { contextForPage, pageWordsOf } = journeyContext('sign-in-to-dashboard')

const words = pageWordsOf('choose').header
const { journey } = contextForPage('choose')
const addressOf = (pageId) => journey.byId.get(pageId).path

const itemsFor = (locals) => {
  const res = { locals }
  applyHeaderItems(journey, res, words)
  return res.locals.headerItems
}

const typeItems = [
  { text: words.dashboard, href: addressOf('live-animals') },
  { text: words.templates, href: addressOf('templates') },
  { text: words.addressBook, href: addressOf('address-book') }
]

describe('the service navigation items', () => {
  it('sets none while no import type is chosen', () => {
    expect(itemsFor({})).toBeUndefined()
  })

  it('sets the dashboard of the chosen type, templates and the address book', () => {
    expect(itemsFor({ importType: 'live-animals' })).toEqual(typeItems)
  })

  it('adds service updates with the number unread when they are on', () => {
    expect(
      itemsFor({
        importType: 'live-animals',
        serviceUpdatesOn: true,
        unreadServiceUpdates: [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
      })
    ).toEqual([
      ...typeItems,
      {
        text: `${words.serviceUpdates} (3)`,
        href: addressOf('service-updates')
      }
    ])
  })

  it('shows service updates without a number when none is unread', () => {
    expect(
      itemsFor({
        importType: 'live-animals',
        serviceUpdatesOn: true,
        unreadServiceUpdates: []
      })
    ).toEqual([
      ...typeItems,
      { text: words.serviceUpdates, href: addressOf('service-updates') }
    ])
  })

  it('leaves out service updates when they are off', () => {
    expect(
      itemsFor({
        importType: 'live-animals',
        unreadServiceUpdates: [{ id: 'a' }]
      })
    ).toEqual(typeItems)
  })
})
