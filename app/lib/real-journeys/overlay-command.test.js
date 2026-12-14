const fs = require('fs')
const path = require('path')
import { describe, it, expect, afterEach } from 'vitest'
const { trackTempDirs } = require('../../../test-support/content-folder')
const { git, initRepo, commitFiles } = require('../../../test-support/git-repo')
const {
  standInRegistry
} = require('../../../test-support/stand-in-data-frontend')
const { runOverlayCommand } = require('./overlay-command')

const FLOW = 'flow/flow.js'
const { tempDir, track, removeAll } = trackTempDirs()

const frontendOrigin = () => {
  const repo = initRepo()
  track(repo)
  commitFiles(repo, { 'package.json': '{}' }, 'first')
  return repo
}

const registryFor = (origin, set = {}) =>
  standInRegistry({
    cloneUrl: origin,
    sets: { 'a-set': { flow: FLOW, ...set } }
  })

const run = (registry, overlaysDir) =>
  runOverlayCommand({
    registry,
    setId: 'a-set',
    overlaysDir,
    print: () => {}
  })

const manifestIn = (overlaysDir) =>
  JSON.parse(
    fs.readFileSync(path.join(overlaysDir, 'a-set', 'overlay.json'), 'utf8')
  )

afterEach(removeAll)

describe('#runOverlayCommand', () => {
  it('pins a set on main to the head of main', () => {
    const origin = frontendOrigin()
    const head = commitFiles(origin, { [FLOW]: 'x' }, 'set arrives')
    const overlaysDir = tempDir('overlays')

    run(registryFor(origin), overlaysDir)

    expect(manifestIn(overlaysDir)).toEqual({
      frontend: 'animals',
      set: 'a-set',
      pin: head
    })
  })

  it('pins the branch head while the set is absent from main, then main once it lands', () => {
    const origin = frontendOrigin()
    git(origin, ['checkout', '--quiet', '-b', 'stand-in-branch'])
    const branchHead = commitFiles(origin, { [FLOW]: 'x' }, 'on the branch')
    git(origin, ['checkout', '--quiet', 'main'])
    const overlaysDir = tempDir('overlays')
    const registry = registryFor(origin, { branch: 'stand-in-branch' })

    run(registry, overlaysDir)
    const pinnedWhileUnmerged = manifestIn(overlaysDir).pin
    const squashed = commitFiles(origin, { [FLOW]: 'x' }, 'squash merge')
    run(registry, overlaysDir)

    expect(pinnedWhileUnmerged).toBe(branchHead)
    expect(manifestIn(overlaysDir).pin).toBe(squashed)
  })

  it('re-pins an existing overlay keeping its other keys and its one folder', () => {
    const origin = frontendOrigin()
    const olderPin = commitFiles(origin, { [FLOW]: 'x' }, 'older')
    const head = commitFiles(origin, { other: 'y' }, 'newer')
    const overlaysDir = tempDir('overlays')
    fs.mkdirSync(path.join(overlaysDir, 'a-set'))
    fs.writeFileSync(
      path.join(overlaysDir, 'a-set', 'overlay.json'),
      JSON.stringify({
        frontend: 'animals',
        set: 'a-set',
        pin: olderPin,
        homepage: { name: 'A set' }
      })
    )

    const result = run(registryFor(origin), overlaysDir)

    expect(result.previousPin).toBe(olderPin)
    expect(manifestIn(overlaysDir)).toEqual({
      frontend: 'animals',
      set: 'a-set',
      pin: head,
      homepage: { name: 'A set' }
    })
    expect(fs.readdirSync(overlaysDir)).toEqual(['a-set'])
  })

  it('leaves the manifest bytes alone when the pin is already current', () => {
    const origin = frontendOrigin()
    const overlaysDir = tempDir('overlays')
    const registry = registryFor(origin)
    run(registry, overlaysDir)
    const file = path.join(overlaysDir, 'a-set', 'overlay.json')
    const before = fs.readFileSync(file, 'utf8')

    const result = run(registry, overlaysDir)

    expect(result.changed).toBe(false)
    expect(fs.readFileSync(file, 'utf8')).toBe(before)
  })
})
