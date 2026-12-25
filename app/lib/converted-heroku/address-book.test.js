import { describe, expect, it } from 'vitest'
import {
  MERGEABLE_PAIR_IDS,
  addressDesignsSession,
  journeyContext,
  mergeablePairSession
} from '../../../test-support/converted-journey-context'
import { addressBookEntries } from './address-book-entries'

const { addressBookPageOf } = require('./address-book')

const addressBookPage = addressBookPageOf()

const { contextForPage, withPageWords } = journeyContext('sign-in-to-dashboard')

const modelFor = (ctx) => {
  const model = {}
  addressBookPage.get(ctx, model)
  return model
}

describe('the address book page', () => {
  it('lists the newest snapshot records in book order, eight to a page', () => {
    const ctx = contextForPage('address-book')
    const bookOrder = addressBookEntries(ctx.data, ctx.page.content.text)
      .filter(({ types }) =>
        types.some((type) =>
          [
            'place-of-origin',
            'consignor',
            'consignor-or-exporter',
            'exporter'
          ].includes(type)
        )
      )
      .map(({ id }) => id)
    expect(bookOrder.length).toBeGreaterThan(8)

    const firstPage = modelFor(ctx)
    const secondPage = modelFor(
      contextForPage('address-book', { query: { page: '2' } })
    )

    expect(firstPage.rows).toHaveLength(8)
    expect(firstPage.rows.map(({ id }) => id)).toEqual(bookOrder.slice(0, 8))
    expect(secondPage.rows.map(({ id }) => id)).toEqual(bookOrder.slice(8))
  })

  it('opens on the origin and consignor tab and lists only its types', () => {
    const model = modelFor(contextForPage('address-book'))

    expect(model.categoryId).toBe('origin-and-consignor')
    expect(model.categoryTabs.find(({ selected }) => selected).id).toBe(
      'origin-and-consignor'
    )
    expect(
      model.rows.every(({ types }) =>
        types.some((type) =>
          ['place-of-origin', 'consignor', 'consignor-or-exporter'].includes(
            type
          )
        )
      )
    ).toBe(true)
  })

  it('lists only transporters on the transporter tab and offers only that type to filter by', () => {
    const model = modelFor(
      contextForPage('address-book', { query: { category: 'transporter' } })
    )

    expect(model.isTransporterCategory).toBe(true)
    expect(model.rows.length).toBeGreaterThan(0)
    expect(model.rows.every(({ types }) => types.includes('transporter'))).toBe(
      true
    )
    expect(model.typeItems.map(({ value }) => value)).toEqual([
      '',
      'transporter'
    ])
  })

  it('opens the first tab for a category the page does not have', () => {
    const model = modelFor(
      contextForPage('address-book', { query: { category: 'nowhere' } })
    )

    expect(model.categoryId).toBe('origin-and-consignor')
  })

  it('opens the first tab for a category named after an inherited object key', () => {
    const model = modelFor(
      contextForPage('address-book', { query: { category: 'constructor' } })
    )

    expect(model.categoryId).toBe('origin-and-consignor')
    expect(model.rows.length).toBeGreaterThan(0)
  })

  it('keeps the search text on every tab address', () => {
    const model = modelFor(
      contextForPage('address-book', { query: { search: 'farm' } })
    )

    expect(
      model.categoryTabs.every(({ href }) => href.includes('search=farm'))
    ).toBe(true)
  })

  it('opens each row at the address its view link declares', () => {
    const ctx = contextForPage('address-book')
    ctx.page.links = ctx.page.links.map((link) =>
      link.text === 'View' ? { ...link, goto: '/elsewhere' } : link
    )
    const [row] = modelFor(ctx).rows

    expect(row.viewHref).toBe(`/elsewhere?addressId=${row.id}`)
  })

  it('shows the type filter with the page words options and keeps the chosen type selected', () => {
    const ctx = contextForPage('address-book', { query: { type: 'consignor' } })
    const { typeItems } = modelFor(ctx)

    expect(typeItems.find(({ selected }) => selected).value).toBe('consignor')
    expect(typeItems[0].text).toBe(ctx.page.content.text.allTypes)
  })

  it('shows the success banner once and then clears it', () => {
    const ctx = contextForPage('address-book')
    ctx.data.addressBookSuccessMessage = { kind: 'deleted', name: 'Acme' }

    expect(modelFor(ctx).successMessage).toBe('Acme address deleted.')
    expect(modelFor(ctx).successMessage).toBe('')
  })

  it('takes the banner words from the page words', () => {
    const base = contextForPage('address-book')
    const ctx = withPageWords(base, 'address-book', (words) => ({
      ...words,
      banner: { ...words.banner, deleted: 'Gone: {name}' }
    }))
    ctx.page.content.text = ctx.journey.byId.get('address-book').content.text
    ctx.data.addressBookSuccessMessage = { kind: 'deleted', name: 'Acme' }

    expect(modelFor(ctx).successMessage).toBe('Gone: Acme')
  })
})

describe('the address book page of a journey with import types', () => {
  it('captions the page with the chosen import type and offers its change link', () => {
    const changeLink = { href: '/change', text: 'Change' }
    const model = {}

    addressBookPageOf({
      chosenImportTypeOf: () => ({ id: 'live-animals', name: 'Live animals' }),
      changeImportTypeLinkOf: () => changeLink
    }).get(contextForPage('address-book'), model)

    expect(model.typeCaption).toBe('Live animals')
    expect(model.changeImportType).toEqual(changeLink)
  })

  it('shows no type caption or change link without the import type options', () => {
    const model = modelFor(contextForPage('address-book'))

    expect(model.typeCaption).toBeUndefined()
    expect(model.changeImportType).toBeUndefined()
  })
})

describe('the address book page offering the address designs', () => {
  const importJourney = journeyContext('import-notification')
  const designPage = addressBookPageOf({ offersAddressDesigns: true })

  const designModelOf = (page, data) => {
    const model = {}
    page.get(importJourney.contextForPage('address-book', { data }), model)
    return model
  }

  it('shows the list design the session chose', () => {
    const model = designModelOf(
      designPage,
      addressDesignsSession({ listDesign: 'combined' })
    )

    expect(model.listDesign.hasTransportersTab).toBe(false)
    expect(model.categoryTabs).toBeUndefined()
  })

  it("lists each record on its own when built without the option, whatever the session's designs", () => {
    const model = designModelOf(
      addressBookPageOf(),
      addressDesignsSession({
        listDesign: 'combined',
        addressTypes: true,
        ...mergeablePairSession()
      })
    )

    expect(model.listDesign).toBeUndefined()
    expect(model.rows.map(({ id }) => id)).toEqual(
      expect.arrayContaining(MERGEABLE_PAIR_IDS)
    )
  })
})
