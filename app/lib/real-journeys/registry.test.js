import path from 'node:path'
import { describe, it, expect } from 'vitest'

const {
  readRegistry,
  normalGetBranchesOf,
  isLiveDataPage,
  hubOf,
  smokeOf,
  keptFileOf,
  keptExampleNotificationOf
} = require('./registry')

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

describe('the live-data pages of the real frontends registry', () => {
  it('counts the hub as a live-data page that no set lists, and lists check answers, for every set', () => {
    const registry = readRegistry()

    for (const { frontendKey, setId } of setsOf(registry)) {
      expect(
        registry.frontends[frontendKey].sets[setId].liveDataPages
      ).not.toContain('hub')
      expect(isLiveDataPage(registry, frontendKey, setId, 'hub')).toBe(true)
      expect(
        isLiveDataPage(registry, frontendKey, setId, 'notification-view')
      ).toBe(true)
      expect(hubOf(registry, frontendKey, setId)).toEqual({
        id: 'hub',
        slug: '',
        location: 'notification'
      })
    }
  })

  it('holds no live-data page for a page the set does not list', () => {
    expect(
      isLiveDataPage(
        readRegistry(),
        'plants',
        'high-risk-plants',
        'arrival-status'
      )
    ).toBe(false)
  })
})

const registryWithKeptFiles = {
  frontends: {
    shop: {
      sets: {
        kept: {
          smoke: 'fit/smoke.fit.spec.js',
          keptExampleNotification: 'kept-example.json',
          keptSeeder: 'kept-seeder.mjs'
        },
        bare: {}
      }
    }
  }
}

describe('the kept files of a registry set', () => {
  it('names the smoke file of a set that has one, and none for a set without', () => {
    expect(smokeOf(registryWithKeptFiles, 'shop', 'kept')).toBe(
      'fit/smoke.fit.spec.js'
    )
    expect(smokeOf(registryWithKeptFiles, 'shop', 'bare')).toBeUndefined()
  })

  it('joins the kept example notification to the registry directory, and names none for a set without', () => {
    expect(
      keptExampleNotificationOf(registryWithKeptFiles, 'shop', 'kept')
    ).toBe(path.join(__dirname, 'kept-example.json'))
    expect(
      keptExampleNotificationOf(registryWithKeptFiles, 'shop', 'bare')
    ).toBeUndefined()
  })

  it('joins any kept file named by its key to the registry directory', () => {
    expect(
      keptFileOf(registryWithKeptFiles, 'shop', 'kept', 'keptSeeder')
    ).toBe(path.join(__dirname, 'kept-seeder.mjs'))
    expect(
      keptFileOf(registryWithKeptFiles, 'shop', 'bare', 'keptSeeder')
    ).toBeUndefined()
  })
})
