import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  loadJourneyAroundPage,
  removeLoadedJourneys
} from '../../../../test-support/content-folder'
import { validatePage } from '../validation'
import { storeRevealed } from './index'

const OTHER_OPTION = (extra = '') => `  - label: Other
    value: other
    reveal:
      - name: other-reason
        sessionKey: otherReason
        label: Say what
        ${extra}
        errors:
          required: Enter the reason
          format: Enter a full postcode`

describe('reveal on radios and checkboxes', () => {
  const load = (type, options, extraPages = {}) =>
    loadJourneyAroundPage('reveals', {
      entry: ['field: reason'],
      extraPages,
      markdown: `---
type: ${type}
options:
  - label: Commercial
    value: commercial
${options}
errors:
  required: Choose an option
---

# Why
`
    }).byId.get('under-test')

  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
    removeLoadedJourneys()
  })

  it('refuses a revealed field with no session key, naming the page and option', () => {
    const options = `  - label: Other
    value: other
    reveal:
      - name: other-reason
        label: Say what`

    expect(() => load('radios', options)).toThrow(
      /pages\.under-test\.options\[1\]\.reveal\[0\]: revealed field 'other-reason' needs a 'sessionKey'/
    )
  })

  describe('checking the revealed fields', () => {
    const page = () => load('radios', OTHER_OPTION())

    it('asks for a revealed field only when its option is chosen', () => {
      expect(validatePage(page(), { reason: 'commercial' }).ok).toBe(true)
      expect(validatePage(page(), { reason: 'other' })).toEqual({
        ok: false,
        errors: [{ field: 'other-reason', message: 'Enter the reason' }],
        values: { reason: 'other' }
      })
    })

    it('gives the group error and no per-field list when nothing is chosen', () => {
      expect(validatePage(page(), {})).toEqual({
        ok: false,
        error: 'Choose an option'
      })
    })

    it('stores each revealed answer under its own key', () => {
      const result = validatePage(page(), {
        reason: 'other',
        'other-reason': 'Breeding'
      })
      const data = {}

      storeRevealed(result, data)

      expect(data).toEqual({ otherReason: 'Breeding' })
    })

    it('clears the revealed keys of the options not chosen', () => {
      const result = validatePage(page(), { reason: 'commercial' })
      const data = { otherReason: 'Breeding' }

      storeRevealed(result, data)

      expect(data).toEqual({})
    })

    it('checks a revealed postcode with the postcode rule of a form field', () => {
      const postcode = load('radios', OTHER_OPTION('autocomplete: postal-code'))

      expect(
        validatePage(postcode, { reason: 'other', 'other-reason': 'nope' })
          .errors
      ).toEqual([{ field: 'other-reason', message: 'Enter a full postcode' }])
      expect(
        validatePage(postcode, { reason: 'other', 'other-reason': 'sw1a1aa' })
          .revealed.values
      ).toEqual({ otherReason: 'SW1A 1AA' })
    })

    it('checks the revealed fields of every checked box', () => {
      const boxes = load('checkboxes', OTHER_OPTION())

      expect(
        validatePage(boxes, { reason: ['commercial', 'other'] }).errors
      ).toEqual([{ field: 'other-reason', message: 'Enter the reason' }])
    })
  })

  it('refuses a copy variant that changes a revealed field or its session key', () => {
    const variant = `---
type: radios
options:
  - label: Commercial
    value: commercial
  - label: Other
    value: other
    reveal:
      - name: other-reason
        sessionKey: somewhereElse
        label: Say what
---

# Why
`

    expect(() =>
      load('radios', OTHER_OPTION(), { 'under-test~b': variant })
    ).toThrow(
      /a variant keeps each option's revealed fields and their session keys/
    )
  })
})
