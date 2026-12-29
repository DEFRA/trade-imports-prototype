const fs = require('fs/promises')
const path = require('path')
const FileStore = require('govuk-prototype-kit/lib/session-file-store')

const ABANDONED_TEMPORARY_AGE_MS = 60 * 1000

const noop = () => {}

function base64Strings(key, value) {
  return typeof value === 'string'
    ? Buffer.from(value).toString('base64')
    : value
}

function base64Decoded(key, value) {
  return typeof value === 'string'
    ? Buffer.from(value, 'base64').toString()
    : value
}

function isExpired(session) {
  const expires = session && session.cookie && session.cookie.expires
  return Boolean(expires) && new Date(expires).valueOf() < Date.now()
}

async function writeAtomically(filename, session) {
  const temporary = `${filename}.${process.pid}.${Date.now()}.${Math.random()
    .toString(36)
    .slice(2)}.tmp`
  try {
    await fs.writeFile(temporary, JSON.stringify(session, base64Strings))
    await fs.rename(temporary, filename)
  } catch (err) {
    await fs.rm(temporary, { force: true })
    throw err
  }
}

async function listDirectory(dir) {
  try {
    return await fs.readdir(dir)
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.warn('Could not read session folder %s', dir, err)
    }
    return []
  }
}

async function readSession(filename) {
  const text = await fs.readFile(filename, 'utf8')
  try {
    return JSON.parse(text, base64Decoded)
  } catch (err) {
    console.warn('Session file %s is not valid JSON, left alone', filename, err)
    return undefined
  }
}

async function removeIfExpired(filename) {
  if (isExpired(await readSession(filename))) {
    await fs.rm(filename, { force: true })
  }
}

async function removeIfAbandoned(filename) {
  const { mtimeMs } = await fs.stat(filename)
  if (Date.now() - mtimeMs > ABANDONED_TEMPORARY_AGE_MS) {
    await fs.rm(filename, { force: true })
  }
}

async function removeIfStale(dir, file) {
  const filename = path.join(dir, file)
  try {
    if (file.endsWith('.tmp')) {
      await removeIfAbandoned(filename)
    } else if (file.endsWith('.json')) {
      await removeIfExpired(filename)
    }
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.warn('Could not clean up session file %s', filename, err)
    }
  }
}

async function removeExpiredSessions(dir) {
  const files = await listDirectory(dir)
  await Promise.all(files.map((file) => removeIfStale(dir, file)))
}

const readSessionFile = FileStore.prototype.get
const writesInFlight = new Map()

async function writeSession(dir, filename, session) {
  await fs.mkdir(dir, { recursive: true })
  await writeAtomically(filename, session)
}

function trackWrite(filename, write) {
  const settled = Promise.allSettled([write])
  writesInFlight.set(filename, settled)
  settled.then(() => {
    if (writesInFlight.get(filename) === settled) {
      writesInFlight.delete(filename)
    }
  })
}

class AtomicFileStore extends FileStore {
  async set(sessionId, session, callback = noop) {
    const filename = path.join(this.path, `${sessionId}.json`)
    const write = writeSession(this.path, filename, session)
    trackWrite(filename, write)
    let failure
    try {
      await write
    } catch (err) {
      failure = err
    }
    if (failure) {
      callback(failure)
    } else {
      callback()
    }
    try {
      await removeExpiredSessions(this.path)
    } catch (err) {
      console.warn('Could not remove expired sessions in %s', this.path, err)
    }
  }

  async get(sessionId, callback = noop) {
    await writesInFlight.get(path.join(this.path, `${sessionId}.json`))
    return readSessionFile.call(this, sessionId, callback)
  }
}

function useAtomicFileStore() {
  FileStore.prototype.set = AtomicFileStore.prototype.set
  FileStore.prototype.get = AtomicFileStore.prototype.get
}

module.exports = { AtomicFileStore, removeExpiredSessions, useAtomicFileStore }
