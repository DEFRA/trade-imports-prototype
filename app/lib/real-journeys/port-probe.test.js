import net from 'node:net'
import { describe, it, expect } from 'vitest'

const { isAnswering, pickFreePort } = require('./port-probe')

describe('pickFreePort', () => {
  it('chooses a port nothing answers on, which a server can then listen on', async () => {
    const port = await pickFreePort()

    expect(await isAnswering(port)).toBe(false)
    const server = net.createServer()
    await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve))
    expect(await isAnswering(port)).toBe(true)
    await new Promise((resolve) => server.close(resolve))
  })
})
