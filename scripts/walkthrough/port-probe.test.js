import net from 'node:net'
import { describe, it } from 'vitest'

const { pickFreePort } = require('./port-probe')

describe('pickFreePort', () => {
  it('chooses a port a server can then listen on', async () => {
    const port = await pickFreePort()

    const server = net.createServer()
    await new Promise((resolve, reject) => {
      server.once('error', reject)
      server.listen(port, '127.0.0.1', resolve)
    })
    await new Promise((resolve) => server.close(resolve))
  })
})
