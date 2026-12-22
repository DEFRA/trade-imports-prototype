const fs = require('fs')
const path = require('path')
import { describe, it, expect, afterEach, vi } from 'vitest'
const {
  makeTempDir,
  removeTempDir
} = require('../../../test-support/content-folder')
const { listOverlays } = require('./manifest')

const registry = {
  frontends: { plants: { sets: { 'high-risk-plants': {}, other: {} } } }
}
const FULL_PIN = 'a'.repeat(40)

const dirs = []
const overlaysWith = (folders) => {
  const dir = makeTempDir('overlays')
  dirs.push(dir)
  for (const [folder, manifest] of Object.entries(folders)) {
    fs.mkdirSync(path.join(dir, folder), { recursive: true })
    fs.writeFileSync(
      path.join(dir, folder, 'overlay.json'),
      JSON.stringify(manifest)
    )
  }
  return dir
}

afterEach(() => {
  dirs.splice(0).forEach(removeTempDir)
  vi.restoreAllMocks()
})

describe('#listOverlays', () => {
  it('accepts a manifest pinned to a full commit', () => {
    const dir = overlaysWith({
      'high-risk-plants': {
        frontend: 'plants',
        set: 'high-risk-plants',
        pin: FULL_PIN
      }
    })

    expect(listOverlays(registry, dir)).toEqual([
      {
        id: 'high-risk-plants',
        folder: 'high-risk-plants',
        frontend: 'plants',
        set: 'high-risk-plants',
        pin: FULL_PIN,
        homepage: undefined
      }
    ])
  })

  it('carries the Node version a manifest names', () => {
    const dir = overlaysWith({
      'high-risk-plants': {
        frontend: 'plants',
        set: 'high-risk-plants',
        pin: FULL_PIN,
        node: '26.15.1'
      }
    })

    const [overlay] = listOverlays(registry, dir)

    expect(overlay.node).toBe('26.15.1')
  })

  it.each(['26', 'v26.15.1', 'latest'])(
    'refuses the Node version %s naming the folder and the version',
    (node) => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      const dir = overlaysWith({
        'high-risk-plants': {
          frontend: 'plants',
          set: 'high-risk-plants',
          pin: FULL_PIN,
          node
        }
      })

      const [overlay] = listOverlays(registry, dir)

      expect(overlay.error).toContain('high-risk-plants')
      expect(overlay.error).toContain(`not ${node}`)
      expect(overlay.frontend).toBeUndefined()
    }
  )

  it.each(['main', 'latest', 'feat/some-branch', 'abc1234'])(
    'refuses the pin %s naming the folder and the pin',
    (pin) => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      const dir = overlaysWith({
        'high-risk-plants': { frontend: 'plants', set: 'high-risk-plants', pin }
      })

      const [overlay] = listOverlays(registry, dir)

      expect(overlay.error).toContain('high-risk-plants')
      expect(overlay.error).toContain(pin)
      expect(overlay.frontend).toBeUndefined()
    }
  )

  it('refuses the second folder of a set naming both folders', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const manifest = { frontend: 'plants', set: 'other', pin: FULL_PIN }
    const dir = overlaysWith({ 'a-first': manifest, 'b-second': manifest })

    const [first, second] = listOverlays(registry, dir)

    expect(first.error).toBeUndefined()
    expect(second.error).toContain('a-first')
    expect(second.error).toContain('b-second')
  })

  it('refuses a set the registry does not hold', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const dir = overlaysWith({
      unknown: { frontend: 'plants', set: 'unknown', pin: FULL_PIN }
    })

    expect(listOverlays(registry, dir)[0].error).toContain('unknown')
  })
})
