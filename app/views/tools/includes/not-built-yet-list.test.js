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
})
