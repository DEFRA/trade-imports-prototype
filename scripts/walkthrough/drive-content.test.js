import { describe, expect, it } from 'vitest'

const { endsWalk } = require('./drive-content')

const journey = {
  pages: [
    { path: '/start', next: [{ goto: '/confirmation' }] },
    { path: '/confirmation', next: [] },
    { path: '/closing' },
    { path: '/review', next: [{ goto: '/start' }], endsWalkthrough: true }
  ]
}

describe('the page a walk ends on', () => {
  it('is /review, a page that has next rules and says the walkthrough ends on it', () => {
    expect(endsWalk(journey, '/review')).toBe(true)
  })

  it.each(['/confirmation', '/closing'])(
    'is %s, a page with no next rules',
    (pathname) => {
      expect(endsWalk(journey, pathname)).toBe(true)
    }
  )

  it.each(['/start', '/elsewhere'])(
    'is not %s, a page that has next rules or one the journey does not list',
    (pathname) => {
      expect(endsWalk(journey, pathname)).toBe(false)
    }
  )
})
