import { describe, it, expect } from 'vitest'

const { readRegistry, normalGetBranchesOf } = require('./registry')

const setsOf = (registry) =>
  Object.entries(registry.frontends).flatMap(([frontendKey, frontend]) =>
    Object.keys(frontend.sets).map((setId) => ({ frontendKey, setId }))
  )

describe('the real frontends registry', () => {
  it('gives every set a spec prefix and normal GET branches naming a from page and a to page', () => {
    const registry = readRegistry()

    for (const { frontendKey, setId } of setsOf(registry)) {
      const branches = normalGetBranchesOf(registry, frontendKey, setId)
      expect(registry.frontends[frontendKey].sets[setId].specPrefix).toEqual(
        expect.any(String)
      )
      expect(branches.length).toBeGreaterThan(0)
      for (const branch of branches) {
        expect(branch).toEqual({
          from: expect.any(String),
          to: expect.any(String)
        })
      }
    }
  })

  it('lists no normal GET branches for a set the registry does not hold', () => {
    expect(
      normalGetBranchesOf(readRegistry(), 'plants', 'no-such-set')
    ).toEqual([])
  })
})
