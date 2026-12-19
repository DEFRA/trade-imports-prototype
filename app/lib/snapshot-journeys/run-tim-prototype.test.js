import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { trackTempDirs } = require('../../../test-support/content-folder')
const {
  standInTim,
  noTimOnPath
} = require('../../../test-support/stand-in-tim')
const { runTimPrototype, TIM_MISSING_MESSAGE } = require('./run-tim-prototype')

const { tempDir, removeAll } = trackTempDirs()
let restorePath

const request = { args: ['snapshot', 'plants'], description: 'take plants' }

beforeEach(() => vi.spyOn(console, 'warn').mockImplementation(() => {}))

afterEach(() => {
  restorePath()
  removeAll()
  vi.restoreAllMocks()
})

describe('running a tim prototype command', () => {
  it('answers the result of any subcommand, passing its arguments and --json', async () => {
    restorePath = standInTim({
      tempDir,
      script: `echo "{\\"ok\\":true,\\"result\\":{\\"argv\\":\\"$*\\"}}"`
    })

    const outcome = await runTimPrototype({
      args: ['copy', 'plants', 'plants-trial'],
      description: 'copy plants'
    })

    expect(outcome).toEqual({
      ok: true,
      result: { argv: 'prototype copy plants plants-trial --json' }
    })
  })

  it('answers the message tim refused with', async () => {
    restorePath = standInTim({
      tempDir,
      script: `echo '{"ok":false,"errors":[{"message":"plants already exists."}]}'\nexit 2`
    })

    const outcome = await runTimPrototype(request)

    expect(outcome).toEqual({ ok: false, message: 'plants already exists.' })
  })

  it('says how to put tim on the path when tim is not there', async () => {
    restorePath = noTimOnPath({ tempDir })

    const outcome = await runTimPrototype(request)

    expect(outcome).toEqual({ ok: false, message: TIM_MISSING_MESSAGE })
  })

  it.each([
    ['an envelope that is not ok and names no error', '{"ok":false}'],
    ['an envelope with an empty error list', '{"ok":false,"errors":[]}']
  ])('says tim did not answer when it prints %s', async (_, printed) => {
    restorePath = standInTim({ tempDir, script: `echo '${printed}'\nexit 2` })

    const outcome = await runTimPrototype(request)

    expect(outcome.ok).toBe(false)
    expect(outcome.message).toContain('tim did not answer')
  })

  it('says tim did not answer when it prints no JSON', async () => {
    restorePath = standInTim({ tempDir, script: 'echo nonsense' })

    const outcome = await runTimPrototype(request)

    expect(outcome.ok).toBe(false)
    expect(outcome.message).toContain('tim did not answer')
  })
})
