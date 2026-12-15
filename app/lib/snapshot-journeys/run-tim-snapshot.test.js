import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { trackTempDirs } = require('../../../test-support/content-folder')
const { runTimSnapshot, TIM_MISSING_MESSAGE } = require('./run-tim-snapshot')

const { tempDir, removeAll } = trackTempDirs()
const originalPath = process.env.PATH

const standInTim = (script) => {
  const dir = tempDir('bin')
  const file = path.join(dir, 'tim')
  fs.writeFileSync(file, `#!/bin/sh\n${script}\n`, { mode: 0o755 })
  process.env.PATH = dir
}

beforeEach(() => vi.spyOn(console, 'warn').mockImplementation(() => {}))

afterEach(() => {
  process.env.PATH = originalPath
  removeAll()
  vi.restoreAllMocks()
})

describe('taking a snapshot through tim', () => {
  it('answers tim result and passes the commit to tim', async () => {
    standInTim(`echo "{\\"ok\\":true,\\"result\\":{\\"argv\\":\\"$*\\"}}"`)

    const outcome = await runTimSnapshot({ journey: 'plants', commit: 'abc' })

    expect(outcome).toEqual({
      ok: true,
      result: { argv: 'prototype snapshot plants --at abc --json' }
    })
  })

  it('leaves out --at when no commit is given', async () => {
    standInTim(`echo "{\\"ok\\":true,\\"result\\":{\\"argv\\":\\"$*\\"}}"`)

    const outcome = await runTimSnapshot({ journey: 'plants', commit: '' })

    expect(outcome.result.argv).toBe('prototype snapshot plants --json')
  })

  it('answers the message tim refused with', async () => {
    standInTim(
      `echo '{"ok":false,"errors":[{"message":"plants already exists."}]}'\nexit 2`
    )

    const outcome = await runTimSnapshot({ journey: 'plants', commit: '' })

    expect(outcome).toEqual({ ok: false, message: 'plants already exists.' })
  })

  it('says how to put tim on the path when tim is not there', async () => {
    process.env.PATH = tempDir('empty')

    const outcome = await runTimSnapshot({ journey: 'plants', commit: '' })

    expect(outcome).toEqual({ ok: false, message: TIM_MISSING_MESSAGE })
  })

  it.each([
    ['an envelope that is not ok and names no error', '{"ok":false}'],
    ['an envelope with an empty error list', '{"ok":false,"errors":[]}']
  ])('says tim did not answer when it prints %s', async (_, printed) => {
    standInTim(`echo '${printed}'\nexit 2`)

    const outcome = await runTimSnapshot({ journey: 'plants', commit: '' })

    expect(outcome.ok).toBe(false)
    expect(outcome.message).toContain('tim did not answer')
  })

  it('says tim did not answer when it prints no JSON', async () => {
    standInTim('echo nonsense')

    const outcome = await runTimSnapshot({ journey: 'plants', commit: '' })

    expect(outcome.ok).toBe(false)
    expect(outcome.message).toContain('tim did not answer')
  })
})
