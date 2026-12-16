import { describe, expect, it } from 'vitest'

const { endsJourney } = require('./drive-content')

const journey = {
  pages: [
    { path: '/start', next: [{ goto: '/confirmation' }] },
    { path: '/confirmation', next: [] },
    { path: '/closing' }
  ]
}

describe('the page a walk ends on', () => {
  it.each(['/confirmation', '/closing'])(
    'is %s, a page with no next rules',
    (pathname) => {
      expect(endsJourney(journey, pathname)).toBe(true)
    }
  )

  it.each(['/start', '/elsewhere'])(
    'is not %s, a page that has next rules or one the journey does not list',
    (pathname) => {
      expect(endsJourney(journey, pathname)).toBe(false)
    }
  )
})
