import { describe, expect, it } from 'vitest'

const { createPace } = require('./human-pace')
const { PACES } = require('./pace')

const pageWhoseTextRead = (rejection) => ({
  locator: () => ({
    first: () => ({ innerText: () => Promise.reject(rejection) })
  })
})

describe('lingering on a page', () => {
  it('carries on when the page moved on while its text was read', async () => {
    const moved = new Error('Execution context was destroyed')
    const pace = createPace(pageWhoseTextRead(moved), PACES.fast)

    await expect(pace.linger()).resolves.toBeUndefined()
  })

  it('rejects when the text read fails for any other reason', async () => {
    const broken = new Error('Unexpected failure')
    const pace = createPace(pageWhoseTextRead(broken), PACES.fast)

    await expect(pace.linger()).rejects.toBe(broken)
  })
})
