import { describe, it } from 'vitest'

const { listenOnPortThenClose } = require('../../test-support/port')
const { pickFreePort } = require('./port-probe')

describe('pickFreePort', () => {
  it('chooses a port a server can then listen on', async () => {
    const port = await pickFreePort()

    await listenOnPortThenClose(port)
  })
})
