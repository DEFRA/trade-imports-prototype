import { afterEach, describe, expect, it } from 'vitest'
import {
  loadJourneyAroundPage,
  removeLoadedJourneys
} from '../../../../test-support/content-folder'
import { renderContent } from '../router'

describe('a radios page with a divider option', () => {
  afterEach(() => removeLoadedJourneys())

  const radiosPage = () => {
    const journey = loadJourneyAroundPage('divided', {
      entry: ['field: pick', 'sessionKey: pick'],
      markdown: `---
type: radios
legend: Pick one of these
options:
  - label: First
    value: first
  - label: Second
    value: second
  - divider: or
  - label: Neither
    value: neither
errors:
  required: Pick one
bodyFirst: true
---

# Which one?
`
    })
    return { journey, page: journey.byId.get('under-test') }
  }

  it('keeps the divider out of the answers the page accepts', () => {
    const { page } = radiosPage()

    expect(page.content.options.map((option) => option.value)).toEqual([
      'first',
      'second',
      'neither'
    ])
  })

  it('shows the divider between the options it sits between', () => {
    const { journey, page } = radiosPage()

    const { items } = renderContent(page, {
      journey,
      data: {},
      body: {},
      query: {}
    })

    expect(items.map((item) => item.divider ?? item.value)).toEqual([
      'first',
      'second',
      'or',
      'neither'
    ])
  })

  it('shows the legend the page file gives', () => {
    const { journey, page } = radiosPage()

    const { legend } = renderContent(page, {
      journey,
      data: {},
      body: {},
      query: {}
    })

    expect(legend).toBe('Pick one of these')
  })
})
