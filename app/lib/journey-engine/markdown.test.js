import { describe, expect, it } from 'vitest'
import { expandEach, interpolate } from './markdown'

describe('markdown copy', () => {
  describe(':::each', () => {
    const data = {
      people: [{ email: 'a@example.com' }, { email: 'b@example.com' }]
    }

    it('repeats the block once for each item of the list', () => {
      const expanded = expandEach(
        ':::each person in people\n- {{ person.email }}\n:::\n',
        data
      )

      expect(expanded).toContain('- {{ people.0.email }}')
      expect(expanded).toContain('- {{ people.1.email }}')
    })

    it('drops the block when the list is empty', () => {
      const expanded = expandEach(
        'Before\n:::each person in people\n- {{ person.email }}\n:::\nAfter',
        { people: [] }
      )

      expect(expanded).toBe('Before\nAfter')
    })
  })

  describe('the list filter', () => {
    it('reads a checkboxes answer as "A, B and C"', () => {
      expect(
        interpolate('{{ matters | list }}', {
          matters: ['Access', 'Layout', 'Scale']
        })
      ).toBe('Access, Layout and Scale')
    })

    it('reads a single item as itself', () => {
      expect(interpolate('{{ matters | list }}', { matters: ['Access'] })).toBe(
        'Access'
      )
    })
  })
})
