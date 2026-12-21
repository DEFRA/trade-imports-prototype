import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const { loadJourney } = require('../journey-engine/loader')

const VIEWS = path.join(__dirname, '..', '..', 'views', 'heroku')

const htmlIdsIn = (folder) =>
  fs
    .readdirSync(folder)
    .filter((file) => file.endsWith('.html') && !file.startsWith('_'))
    .map((file) => file.replace(/\.html$/, ''))

const pageIdsOf = (journeyId) =>
  loadJourney(journeyId).pages.map(({ id }) => id)

describe('the lifted pages of every converted Heroku journey, against the journeys that own them', () => {
  it('holds every lifted intro and checker page in the heroku-intro journey', () => {
    expect(pageIdsOf('heroku-intro').sort()).toEqual(
      htmlIdsIn(path.join(VIEWS, 'intro')).sort()
    )
  })

  it('holds the lifted index of versions and the postcode lookup in the heroku-pages journey', () => {
    const liftedIds = htmlIdsIn(VIEWS)

    expect(pageIdsOf('heroku-pages').sort()).toEqual(
      ['index', 'postcode-lookup'].filter((id) => liftedIds.includes(id))
    )
  })

  it('has a lifted page for each page of heroku-first-notification', () => {
    expect(htmlIdsIn(VIEWS)).toEqual(
      expect.arrayContaining(pageIdsOf('heroku-first-notification'))
    )
  })

  it.each(['heroku-intro', 'heroku-pages', 'heroku-first-notification'])(
    'sets the converted layout for every page of %s',
    (journeyId) => {
      const { pages } = loadJourney(journeyId)

      expect(new Set(pages.map(({ layout }) => layout))).toEqual(
        new Set(['converted-heroku'])
      )
    }
  )
})

describe('the lifted entry pages, against the sign-in-to-dashboard journey', () => {
  const ENTRY_VIEWS = path.join(VIEWS, 'entry')

  const coveredViews = () => {
    const { pages } = loadJourney('sign-in-to-dashboard')
    const templateViews = pages
      .filter(({ template }) => template)
      .map(({ template }) => path.basename(template))
    const pageIds = pages.map(({ id }) => id)
    return [...new Set([...templateViews, ...pageIds, 'sign-in'])].filter(
      (view) => htmlIdsIn(ENTRY_VIEWS).includes(view)
    )
  }
  const stillLiftedViews = () =>
    htmlIdsIn(ENTRY_VIEWS).filter((view) => !coveredViews().includes(view))

  it('names as still lifted no page the journey owns', () => {
    const { pages } = loadJourney('sign-in-to-dashboard')
    const ownedNames = pages.flatMap(({ id, template }) => [
      id,
      ...(template ? [path.basename(template)] : [])
    ])

    stillLiftedViews().forEach((view) => expect(ownedNames).not.toContain(view))
  })

  it('leaves lifted only the entry views the entry version never renders', () => {
    expect(stillLiftedViews().sort()).toEqual([
      'contact-address-for-consignment',
      'permanent-address'
    ])
  })

  it('covers the dashboard and notification action pages the journey adds', () => {
    expect(coveredViews()).toEqual(
      expect.arrayContaining([
        'dashboard-home',
        'dashboard-actions',
        'dashboard-changes',
        'dashboard-inspection',
        'delete-notification',
        'amend-notification'
      ])
    )
  })

  it('has a page for each root view the entry address book renders, none of which the entry folder holds', () => {
    const entryAddressBookViews = [
      'address-book-add',
      'address-book-lookup',
      'address-book-view',
      'find-address',
      'find-address-select'
    ]

    expect(htmlIdsIn(VIEWS)).toEqual(
      expect.arrayContaining(entryAddressBookViews)
    )
    expect(
      htmlIdsIn(ENTRY_VIEWS).filter((view) =>
        entryAddressBookViews.includes(view)
      )
    ).toEqual([])
    expect(pageIdsOf('sign-in-to-dashboard')).toEqual(
      expect.arrayContaining(entryAddressBookViews)
    )
  })
})

describe('the layouts of the sign-in-to-dashboard journey', () => {
  const SIGN_IN_LAYOUTS = [
    'one-login',
    'government-gateway',
    'defra-id',
    'defra-account',
    'email'
  ]

  it('puts every page that is not a shared sign-in page on the converted layout', () => {
    const { pages } = loadJourney('sign-in-to-dashboard')

    expect(
      new Set(
        pages
          .filter(({ layout }) => !SIGN_IN_LAYOUTS.includes(layout))
          .map(({ layout }) => layout)
      )
    ).toEqual(new Set(['converted-heroku']))
  })
})
