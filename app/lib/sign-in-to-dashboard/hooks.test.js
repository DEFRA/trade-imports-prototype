import { describe, it, expect, vi, afterEach } from 'vitest'

const heroku = require('../../routes/heroku')
const hooks = require('./hooks')

const knownUpdateId = heroku.ENTRY_SERVICE_UPDATES[0].id

const routesOf = (hook) => {
  const handlers = {}
  hook.routes({
    get: (path, handler) => (handlers[`GET ${path}`] = handler),
    post: (path, handler) => (handlers[`POST ${path}`] = handler),
    use: () => {}
  })
  return handlers
}

const responseRecording = () => {
  const response = { cookies: [], redirectedTo: null }
  response.cookie = (name, value) => response.cookies.push({ name, value })
  response.redirect = (url) => (response.redirectedTo = url)
  response.locals = {}
  return response
}

const markReadWith = (id, cookie = '') => {
  const res = responseRecording()
  routesOf(hooks['service-updates'])['POST /entry/mark-service-update-read'](
    { headers: { cookie }, body: { id } },
    res
  )
  return res
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('marking a service update read', () => {
  it('leaves the saved updates unchanged for an unknown update id and logs it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const res = markReadWith('no-such-update')

    expect(res.cookies).toEqual([])
    expect(res.redirectedTo).toBe('/entry/service-updates')
    expect(warn).toHaveBeenCalledWith(
      'Unknown service update id %s, nothing marked read',
      'no-such-update'
    )
  })

  it('saves a known update id as read', () => {
    const res = markReadWith(knownUpdateId)

    expect(res.cookies).toEqual([
      expect.objectContaining({
        name: heroku.ENTRY_HIDDEN_SERVICE_UPDATES_COOKIE,
        value: knownUpdateId
      })
    ])
  })

  it('changes nothing for an update that is already read and logs it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const res = markReadWith(
      knownUpdateId,
      `${heroku.ENTRY_HIDDEN_SERVICE_UPDATES_COOKIE}=${knownUpdateId}`
    )

    expect(res.cookies).toEqual([])
    expect(warn).toHaveBeenCalledWith(
      'Service update %s already read, nothing changed',
      knownUpdateId
    )
  })
})

describe('the import type pages', () => {
  it('render a page whose types list omits some import types', () => {
    const page = {
      id: 'choose-2',
      content: {
        text: { types: { 'live-animals': { text: 'Only this one' } } }
      }
    }
    const model = {}

    hooks['choose-2'].get({ req: { headers: {} }, page }, model)

    expect(model.typeItems.map((item) => item.text)).toEqual([
      'Only this one',
      heroku.ENTRY_TYPES['germinal-products'].text,
      heroku.ENTRY_TYPES['high-risk-plants'].text,
      heroku.ENTRY_TYPES['marine-fish'].text
    ])
  })
})

describe('hiding the next sign-in notice', () => {
  it('returns to the choose page and logs when the page it came from is unknown', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const res = responseRecording()

    routesOf(hooks.choose)['GET /entry/hide-next-sign-in-notice'](
      { query: { from: 'somewhere-else' } },
      res
    )

    expect(res.redirectedTo).toBe('/entry/choose')
    expect(warn).toHaveBeenCalledWith(
      'Unknown choose page %s, returning to choose',
      'somewhere-else'
    )
  })
})
