import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

const { trackTempDirs } = require('../../test-support/content-folder')
const { listenOnPortThenClose } = require('../../test-support/port')
const { removeOutputsOfThisRun, serverFor, walkthrough } = require('./run')
const { traceFolderOf } = require('./trace-sets')

const COMMIT = 'abcdef0123456789abcdef0123456789abcdef01'

const { tempDir, removeAll } = trackTempDirs()

afterEach(() => removeAll())

const quietly = async (body) => {
  const info = console.info
  const lines = []
  console.info = (line) => lines.push(line)
  try {
    return { status: await body(), lines }
  } finally {
    console.info = info
  }
}

describe('npm run walkthrough', () => {
  it('prints its usage and exits 0 for --help', async () => {
    const { status, lines } = await quietly(() => walkthrough(['--help']))

    expect(status).toBe(0)
    expect(lines.join('\n')).toContain('Usage: npm run walkthrough')
  })

  it('names an option it does not know and exits 1', async () => {
    const { status, lines } = await quietly(() => walkthrough(['--nonsense']))

    expect(status).toBe(1)
    expect(lines.join('\n')).toContain('"--nonsense" is not an option')
  })

  it('reports a handoff tag git does not have on stderr and exits 1 without walking', async () => {
    const errors = []
    const error = console.error
    console.error = (line) => errors.push(line)
    let status
    try {
      status = await walkthrough([
        '--handoff',
        'handoff/apply-juggling-licence/2099-01-01'
      ])
    } finally {
      console.error = error
    }

    expect({ status, errors }).toEqual({
      status: 1,
      errors: [
        expect.stringContaining(
          'Git has no tag handoff/apply-juggling-licence/2099-01-01'
        )
      ]
    })
  })

  it('names a journey that is not there and exits 1 without walking', async () => {
    const { status, lines } = await quietly(() =>
      walkthrough(['--journey', 'no-such-journey'])
    )

    expect(status).toBe(1)
    expect(lines.join('\n')).toContain('no-such-journey')
  })
})

describe('the outputs a run removes', () => {
  it('are its own results, report and trace sets, leaving the site and other journeys alone', () => {
    const walkthroughsDir = tempDir('walkthroughs')
    const keep = [
      path.join(walkthroughsDir, 'site', 'index.html'),
      path.join(
        walkthroughsDir,
        'traces',
        traceFolderOf('other-journey', COMMIT),
        'a.zip'
      )
    ]
    const remove = [
      path.join(walkthroughsDir, 'results', 'video.webm'),
      path.join(walkthroughsDir, 'report.json'),
      path.join(
        walkthroughsDir,
        'traces',
        traceFolderOf('walked-journey', COMMIT),
        'b.zip'
      )
    ]
    for (const file of [...keep, ...remove]) {
      fs.mkdirSync(path.dirname(file), { recursive: true })
      fs.writeFileSync(file, 'x')
    }

    removeOutputsOfThisRun([{ id: 'walked-journey' }], {
      walkthroughsDir,
      commit: COMMIT
    })

    expect(keep.map((file) => fs.existsSync(file))).toEqual([true, true])
    expect(remove.map((file) => fs.existsSync(file))).toEqual([
      false,
      false,
      false
    ])
  })
})

describe('the server a run walks against', () => {
  it('is on a port that has been released, so a server can listen on it', async () => {
    const { port } = await serverFor()

    expect(Number.isInteger(port)).toBe(true)
    await listenOnPortThenClose(port)
  })
})
