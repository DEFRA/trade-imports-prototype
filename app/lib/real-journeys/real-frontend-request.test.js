import http from 'node:http'
import { afterEach, beforeEach, describe, it, expect } from 'vitest'
import { fetchReal, postReal, fetchViewModel } from './real-frontend-request'

let server
let overlay
let received

beforeEach(async () => {
  received = []
  server = http.createServer((req, res) => {
    let body = ''
    req.on('data', (chunk) => (body += chunk))
    req.on('end', () => {
      received.push({
        method: req.method,
        url: req.url,
        cookie: req.headers.cookie,
        viewModelHeader: req.headers['x-prototype-view-model'],
        body
      })
      if (req.url === '/json') {
        res.setHeader('Content-Type', 'application/json')
        res.end('{"rows":[1]}')
        return
      }
      if (req.url === '/json-error') {
        res.statusCode = 500
        res.setHeader('Content-Type', 'application/json')
        res.end('{"rows":[1]}')
        return
      }
      if (req.url === '/json-malformed') {
        res.setHeader('Content-Type', 'application/json')
        res.end('{"rows":')
        return
      }
      if (req.url === '/html') {
        res.setHeader('Content-Type', 'text/html')
        res.end('<p>page</p>')
        return
      }
      res.setHeader('Set-Cookie', ['a=1', 'b=2'])
      res.setHeader('Location', '/next')
      res.statusCode = 302
      res.end('moved')
    })
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  overlay = { port: server.address().port }
})
afterEach(() => new Promise((resolve) => server.close(resolve)))

describe('#fetchReal', () => {
  it('answers a redirect as it is, with every cookie, and sends the cookie header', async () => {
    const answer = await fetchReal(overlay, '/page?from=x', 'crumb=c1')

    expect(answer).toEqual({
      status: 302,
      location: '/next',
      contentType: '',
      setCookies: ['a=1', 'b=2'],
      text: 'moved'
    })
    expect(received).toEqual([
      { method: 'GET', url: '/page?from=x', cookie: 'crumb=c1', body: '' }
    ])
  })
})

describe('#postReal', () => {
  it('posts the form body with the cookie header', async () => {
    await postReal(overlay, '/page', 'crumb=c1', 'name=value')

    expect(received).toEqual([
      { method: 'POST', url: '/page', cookie: 'crumb=c1', body: 'name=value' }
    ])
  })
})

describe('#fetchViewModel', () => {
  it('sends the view-model header and the cookie and answers the parsed JSON', async () => {
    const answer = await fetchViewModel(overlay, '/json', 'crumb=c1')

    expect(answer).toEqual({ rows: [1] })
    expect(received).toEqual([
      {
        method: 'GET',
        url: '/json',
        cookie: 'crumb=c1',
        viewModelHeader: '1',
        body: ''
      }
    ])
  })

  it('answers nothing for an HTML page', async () => {
    expect(await fetchViewModel(overlay, '/html', 'crumb=c1')).toBeUndefined()
  })

  it('answers nothing for a redirect', async () => {
    expect(await fetchViewModel(overlay, '/moved', 'crumb=c1')).toBeUndefined()
  })

  it('answers nothing for a JSON answer with an error status', async () => {
    expect(
      await fetchViewModel(overlay, '/json-error', 'crumb=c1')
    ).toBeUndefined()
  })

  it('rejects a 200 JSON answer that cannot be parsed', async () => {
    await expect(
      fetchViewModel(overlay, '/json-malformed', 'crumb=c1')
    ).rejects.toThrow(SyntaxError)
  })
})
