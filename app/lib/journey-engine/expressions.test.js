import { describe, expect, it } from 'vitest'
import { evaluate, validateCondition } from './expressions'

describe('conditions', () => {
  describe('includes', () => {
    const ctx = { data: { matters: ['layout', 'scale'] } }

    it('holds when any listed value was ticked', () => {
      expect(
        evaluate({ key: 'matters', includes: ['access', 'scale'] }, ctx)
      ).toBe(true)
    })

    it('does not hold when none of the listed values was ticked', () => {
      expect(evaluate({ key: 'matters', includes: ['access'] }, ctx)).toBe(
        false
      )
    })

    it('does not hold for an answer that was never given', () => {
      expect(evaluate({ key: 'missing', includes: ['layout'] }, ctx)).toBe(
        false
      )
    })

    it('is a valid operator', () => {
      expect(
        validateCondition({ key: 'matters', includes: ['layout'] }, 'when')
      ).toEqual([])
    })
  })

  describe('a condition with an operator that does not exist', () => {
    it('does not hold', () => {
      expect(
        evaluate({ key: 'choice', equlas: 'yes' }, { data: { choice: 'yes' } })
      ).toBe(false)
    })

    it('is reported with the place and the operator', () => {
      expect(
        validateCondition({ key: 'choice', equlas: 'yes' }, 'pages.start.when')
      ).toEqual([
        expect.stringContaining("pages.start.when: unknown operator 'equlas'")
      ])
    })
  })
})
