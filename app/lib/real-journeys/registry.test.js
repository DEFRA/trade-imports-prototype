import { describe, it, expect } from 'vitest'

const { readRegistry, frontendOf } = require('./registry')

const setsOf = (registry) =>
  Object.fromEntries(
    Object.values(registry.frontends).flatMap((frontend) =>
      Object.entries(frontend.sets)
    )
  )

describe('the real frontends registry', () => {
  it('lists the three journeys a snapshot can be taken from, each with its flow file, spec prefix and 40-character pin', () => {
    const sets = setsOf(readRegistry())

    expect(Object.keys(sets).sort()).toEqual([
      'germinal-products',
      'high-risk-plants',
      'live-animals'
    ])
    for (const set of Object.values(sets)) {
      expect(Object.keys(set).sort()).toEqual(
        expect.arrayContaining(['flow', 'pin', 'specPrefix'])
      )
      expect(set.pin).toMatch(/^[0-9a-f]{40}$/)
    }
    expect(sets['germinal-products'].branch).toEqual(expect.any(String))
    expect(sets['high-risk-plants'].branch).toBeUndefined()
  })

  it('gives the clone address of the frontend a key names', () => {
    const registry = readRegistry()

    expect(frontendOf(registry, 'plants').cloneUrl).toBe(
      'https://github.com/DEFRA/trade-imports-plants-frontend.git'
    )
    expect(frontendOf(registry, 'animals').cloneUrl).toBe(
      'https://github.com/DEFRA/trade-imports-animals-frontend.git'
    )
  })
})
