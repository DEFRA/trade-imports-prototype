const net = require('net')
const os = require('os')
const { test, expect, request } = require('@playwright/test')
const { overlaySetIds, runningOverlays } = require('./support')

const expectEveryOverlayRunning = () =>
  expect(runningOverlays().map((overlay) => overlay.set)).toEqual(
    overlaySetIds()
  )

const nonLoopbackAddress = () =>
  Object.values(os.networkInterfaces())
    .flat()
    .find((entry) => entry.family === 'IPv4' && !entry.internal)?.address

const connects = (host, port) =>
  new Promise((resolve) => {
    const socket = net.connect({ host, port, timeout: 3000 })
    socket.once('connect', () => {
      socket.destroy()
      resolve(true)
    })
    socket.once('error', () => resolve(false))
    socket.once('timeout', () => {
      socket.destroy()
      resolve(false)
    })
  })

test.describe('the real frontends behind the prototype password', () => {
  test('every path to a real frontend asks for the password first', async ({
    baseURL
  }) => {
    expectEveryOverlayRunning()
    const anonymous = await request.newContext({ baseURL })
    const paths = [
      ...runningOverlays().map((overlay) => overlay.setBase),
      '/auth/stub-sign-in',
      '/health'
    ]

    for (const path of paths) {
      const response = await anonymous.get(path, { maxRedirects: 0 })
      expect(response.headers().location, path).toContain(
        '/manage-prototype/password'
      )
    }
  })

  test('each real frontend refuses a connection to the machine address', async () => {
    expectEveryOverlayRunning()
    const address = nonLoopbackAddress()
    expect(address, 'a non-loopback IPv4 address to probe from').toBeTruthy()

    for (const overlay of runningOverlays()) {
      expect(await connects('127.0.0.1', overlay.port)).toBe(true)
      expect(await connects(address, overlay.port), overlay.id).toBe(false)
    }
  })
})
