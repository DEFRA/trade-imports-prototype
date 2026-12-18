import { describe, expect, it } from 'vitest'
import {
  completeSession,
  pageAddressOf,
  pageWordsOf,
  contextForPage
} from '../../../test-support/heroku-first-notification-context'

const {
  parseCopyAction,
  sectionStates,
  storeAddressInSection
} = require('./address-sections')

describe('where each section is added and changed', () => {
  const statesOf = (data) =>
    sectionStates(
      contextForPage('roles-and-addresses').journey,
      data,
      pageWordsOf('roles-and-addresses').sections
    )

  it('opens the picker with the section for each address section', () => {
    const states = statesOf({})

    expect(
      states.filter(({ id }) => id !== 'cph').map(({ id, href }) => [id, href])
    ).toEqual(
      [
        'place-of-origin',
        'consignor-or-exporter',
        'consignee',
        'importer',
        'place-of-destination'
      ].map((id) => [
        id,
        `${pageAddressOf('consignment-address-select')}?section=${id}`
      ])
    )
  })

  it('opens the CPH number page for the CPH section, to add and to change', () => {
    const cph = statesOf(completeSession()).find(({ id }) => id === 'cph')

    expect(cph.href).toBe(pageAddressOf('cph-number'))
    expect(cph.changeHref).toBe(pageAddressOf('cph-number'))
  })
})

describe('parsing a same-as action', () => {
  it.each([
    ['same-as-place-of-origin:consignor-or-exporter', 'place-of-origin'],
    ['same-as-consignee:importer', 'consignee'],
    ['same-as-consignee:place-of-destination', 'consignee']
  ])('reads %s as a copy from %s', (action, sourceSectionId) => {
    expect(parseCopyAction(action)).toEqual({
      sectionId: action.split(':')[1],
      sourceSectionId
    })
  })

  it.each([
    'same-as-importer:consignee',
    'same-as-cph:consignee',
    'same-as-consignee',
    'continue',
    ''
  ])('reads %j as no copy', (action) => {
    expect(parseCopyAction(action)).toBeUndefined()
  })
})

describe('storing an address in a section', () => {
  it('writes the name, lines and country with the id, and no other field', () => {
    const answers = {}

    storeAddressInSection(answers, 'consignee', {
      id: 'tech-imports-ltd',
      name: 'Tech Imports Ltd',
      addressLines: ['1 High Street', 'Leeds'],
      country: 'United Kingdom',
      email: 'tech@example.com'
    })

    expect(answers).toEqual({
      consigneeAddressId: 'tech-imports-ltd',
      consigneeAddress: {
        name: 'Tech Imports Ltd',
        addressLines: ['1 High Street', 'Leeds'],
        country: 'United Kingdom'
      }
    })
  })
})
