import { afterEach, describe, expect, it } from 'vitest'

const { macroRenderer } = require('../../../../test-support/macro-renderer')

const { renderMacro, removeAll } = macroRenderer()

afterEach(removeAll)

const render = (notBuiltYet) =>
  renderMacro('tools/includes/not-built-yet-list.html', 'notBuiltYetList', {
    notBuiltYet
  })

const worked = (items) => ({
  workedOutAt: '2026-12-16T10:00:00.000Z',
  commit: 'abcdef0123456789',
  shortCommit: 'abcdef0',
  items
})

const originRequirements = [{ id: 'REQ-1', title: 'Origin' }]

const afterMove = ({ built, builtDifferently }) => ({
  ...worked([{ kind: 'new-page', page: 'origin', requirements: [] }]),
  lastMove: {
    shortFrom: '1111111',
    shortTo: '2222222',
    built,
    builtDifferently
  }
})

const textsOf = ($, selector) =>
  $(selector)
    .toArray()
    .map((element) => $(element).text().replace(/\s+/g, ' ').trim())

describe('the Not built yet list on a journey page', () => {
  it('says the list is not worked out for a journey with none', () => {
    expect(render(null).text().trim()).toBe('Not worked out yet.')
  })

  it('gives when it was worked out, the short commit and the item count', () => {
    const $ = render(worked([{ kind: 'new-page', page: 'origin' }]))

    expect($('p').text().replace(/\s+/g, ' ').trim()).toBe(
      'Worked out 2026-12-16T10:00:00.000Z against commit abcdef0. 1 item.'
    )
  })

  it('groups the items under their page, each with its requirements as id then title', () => {
    const $ = render(
      worked([
        { kind: 'new-page', page: 'origin', requirements: originRequirements },
        {
          kind: 'new-option',
          page: 'weight',
          field: 'unit',
          option: 'kg',
          requirements: []
        },
        { kind: 'new-field', page: 'origin', field: 'region', requirements: [] }
      ])
    )

    const groups = $('h3')
      .toArray()
      .map((heading) => [
        $(heading).text(),
        $(heading)
          .next('ul')
          .find('li')
          .toArray()
          .map((item) => $(item).text().replace(/\s+/g, ' ').trim())
      ])
    expect(groups).toEqual([
      ['origin', ['new-page [REQ-1: Origin]', 'new-field, field region']],
      ['weight', ['new-option, field unit, option kg']]
    ])
  })

  it('shows the old words before the new ones for a changed string, and marks a removal a person checks', () => {
    const $ = render(
      worked([
        {
          kind: 'changed-string',
          page: 'origin',
          where: 'heading',
          from: 'Where from',
          to: 'Where is it from',
          requirements: []
        },
        {
          kind: 'removed-field',
          page: 'origin',
          field: 'region',
          needsCheck: true,
          requirements: []
        }
      ])
    )

    expect(
      $('li')
        .toArray()
        .map((item) => $(item).text().replace(/\s+/g, ' ').trim())
    ).toEqual([
      'changed-string, heading: Where from to Where is it from',
      'removed-field, field region (a person should check this)'
    ])
  })

  it("lists the last move's built items and built differently entries, each on one line with its page", () => {
    const $ = render(
      afterMove({
        built: [
          {
            kind: 'changed-string',
            page: 'origin',
            where: 'heading',
            from: 'Where from',
            to: 'Where is it from',
            requirements: originRequirements
          }
        ],
        builtDifferently: [
          {
            page: 'crossing',
            where: 'heading',
            kind: 'bothChanged',
            requirements: originRequirements
          },
          { where: 'pages', kind: 'designerRemoved', requirements: [] },
          {
            page: 'arrival',
            where: 'page',
            kind: 'gone',
            requirements: originRequirements
          }
        ]
      })
    )

    expect(textsOf($, 'h3')).toEqual([
      'origin',
      'Built, moved from 1111111 to 2222222',
      'Built differently, moved from 1111111 to 2222222'
    ])
    expect(textsOf($, 'h3:contains("Built,") + ul li')).toEqual([
      'origin: changed-string, heading: Where from to Where is it from [REQ-1: Origin]'
    ])
    expect(textsOf($, 'h3:contains("Built differently") + ul li')).toEqual([
      'crossing, heading: you and engineering both changed it [REQ-1: Origin]',
      'journey.yaml, pages: you removed it and engineering changed it',
      'arrival, page: engineering removed it and you changed it [REQ-1: Origin]'
    ])
  })

  it('says so in one line when a move built nothing and built nothing differently', () => {
    const $ = render(afterMove({ built: [], builtDifferently: [] }))

    expect(textsOf($, 'h3 + p')).toEqual([
      'Nothing became built in that move.',
      'Nothing was built differently in that move.'
    ])
  })

  it('shows no Built or Built differently heading for a list no move worked out', () => {
    const $ = render(worked([{ kind: 'new-page', page: 'origin' }]))

    expect(textsOf($, 'h3')).toEqual(['origin'])
  })
})
