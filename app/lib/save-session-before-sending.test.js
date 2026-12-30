import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { setTimeout as sleep } from 'node:timers/promises'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import sendingModule from './save-session-before-sending'

const { saveSessionBeforeRedirectAndRender } = sendingModule

const kitRequire = createRequire(
  createRequire(import.meta.url).resolve('govuk-prototype-kit/package.json')
)
const express = kitRequire('express')
const session = kitRequire('express-session')

const SAVE_DELAY_MS = 50

function slowStore(events) {
  const store = new session.MemoryStore()
  const set = store.set.bind(store)
  store.set = async (sessionId, sessionData, callback) => {
    await sleep(SAVE_DELAY_MS)
    events.push('session saved')
    set(sessionId, sessionData, callback)
  }
  return store
}

function appSavingThroughSlowStore(events, viewsDir) {
  const app = express()
  app.engine('txt', (file, options, callback) =>
    callback(null, fs.readFileSync(file, 'utf8'))
  )
  app.set('views', viewsDir)
  app.set('view engine', 'txt')
  app.use(
    session({
      secret: 'test',
      resave: false,
      saveUninitialized: false,
      store: slowStore(events)
    })
  )
  app.use(saveSessionBeforeRedirectAndRender)
  app.get('/start', (req, res) => {
    req.session.data = { snapshot: 'loaded' }
    res.redirect('/hub')
  })
  app.get('/page', (req, res) => {
    req.session.data = { copy: 'variant' }
    res.render('page')
  })
  return app
}

function responseOf(port, address, events) {
  return new Promise((resolve, reject) => {
    http
      .get(`http://localhost:${port}${address}`, (response) => {
        events.push('response headers received')
        let body = ''
        response.on('data', (chunk) => {
          body += chunk
        })
        response.on('end', () => resolve({ status: response.statusCode, body }))
      })
      .on('error', reject)
  })
}

describe('saveSessionBeforeRedirectAndRender', () => {
  let server
  let viewsDir

  beforeEach(() => {
    viewsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'save-session-views-'))
    fs.writeFileSync(path.join(viewsDir, 'page.txt'), 'the page')
  })

  afterEach(async () => {
    await new Promise((resolve) => server.close(resolve))
    fs.rmSync(viewsDir, { recursive: true, force: true })
  })

  async function requested(address) {
    const events = []
    server = appSavingThroughSlowStore(events, viewsDir).listen(0)
    await new Promise((resolve) => server.once('listening', resolve))
    const response = await responseOf(server.address().port, address, events)
    return { ...response, events }
  }

  it('sends the redirect only once the session it changed is saved', async () => {
    const { status, events } = await requested('/start')

    expect(status).toBe(302)
    expect(events).toEqual(['session saved', 'response headers received'])
  })

  it('sends a rendered page only once the session it changed is saved', async () => {
    const { status, body, events } = await requested('/page')

    expect(status).toBe(200)
    expect(body).toBe('the page')
    expect(events).toEqual(['session saved', 'response headers received'])
  })
})
