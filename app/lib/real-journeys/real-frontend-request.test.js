import http from 'node:http'
import { afterEach, beforeEach, describe, it, expect } from 'vitest'
import { fetchReal, postReal } from './real-frontend-request'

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
        body
      })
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
