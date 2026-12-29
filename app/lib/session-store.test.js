import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import sessionStore from './session-store'

const { AtomicFileStore, removeExpiredSessions } = sessionStore

describe('session store', () => {
  let dir
  let store

  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'session-store-'))
    store = new AtomicFileStore({ path: dir })
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(async () => {
    vi.restoreAllMocks()
    await fs.rm(dir, { recursive: true, force: true })
  })

  function setSession(sessionId, session) {
    return new Promise((resolve, reject) => {
      store.set(sessionId, session, (err) => (err ? reject(err) : resolve()))
    })
  }

  function getSession(sessionId) {
    return new Promise((resolve, reject) => {
      store.get(sessionId, (err, session) =>
        err ? reject(err) : resolve(session)
      )
    })
  }

  it('gives a read that starts during the first write the written session', async () => {
    const written = setSession('fresh', { cookie: {}, data: { copy: 'test' } })
    const read = getSession('fresh')
    await written

    expect(await read).toEqual({ cookie: {}, data: { copy: 'test' } })
  })

  it('gives a read of a session never written nothing', async () => {
    expect(await getSession('unknown')).toBeNull()
  })

  it('leaves no temporary file when the rename fails', async () => {
    await fs.mkdir(path.join(dir, 'blocked.json'))

    await expect(setSession('blocked', { cookie: {} })).rejects.toThrow()

    const leftovers = (await fs.readdir(dir)).filter((file) =>
      file.endsWith('.tmp')
    )
    expect(leftovers).toEqual([])
  })

  it('removes a temporary file older than a minute', async () => {
    const abandoned = path.join(dir, 'gone.json.1.2.abc.tmp')
    await fs.writeFile(abandoned, '{')
    const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000)
    await fs.utimes(abandoned, twoMinutesAgo, twoMinutesAgo)

    await removeExpiredSessions(dir)

    expect(await fs.readdir(dir)).toEqual([])
  })

  it('keeps a temporary file that is still being written', async () => {
    const inFlight = path.join(dir, 'busy.json.1.2.abc.tmp')
    await fs.writeFile(inFlight, '{')

    await removeExpiredSessions(dir)

    expect(await fs.readdir(dir)).toEqual(['busy.json.1.2.abc.tmp'])
  })

  it('calls the callback once when the callback throws', async () => {
    const callback = vi.fn(() => {
      throw new Error('callback failed')
    })

    await expect(
      store.set('thrower', { cookie: {} }, callback)
    ).rejects.toThrow('callback failed')

    expect(callback).toHaveBeenCalledTimes(1)
  })

  it('removes an expired session and keeps a live one', async () => {
    const past = new Date(Date.now() - 1000).toISOString()
    await setSession('old', { cookie: { expires: past } })

    await setSession('new', { cookie: {} })

    await vi.waitFor(async () => {
      expect(await fs.readdir(dir)).toEqual(['new.json'])
    })
  })

  it('always leaves a whole file for a concurrent reader', async () => {
    const filename = path.join(dir, 'busy.json')
    await setSession('busy', { cookie: {}, data: { text: 'x'.repeat(10) } })
    let writing = true
    const writes = (async () => {
      for (let round = 1; round <= 40; round++) {
        await setSession('busy', {
          cookie: {},
          data: { text: 'x'.repeat(round * 5000) }
        })
      }
      writing = false
    })()

    const unparsable = []
    while (writing) {
      const text = await fs.readFile(filename, 'utf8')
      try {
        JSON.parse(text)
      } catch {
        unparsable.push(text.length)
      }
    }
    await writes

    expect(unparsable).toEqual([])
  })
})
