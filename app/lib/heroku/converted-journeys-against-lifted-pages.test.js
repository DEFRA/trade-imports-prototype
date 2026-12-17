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
