import { describe, expect, it } from 'vitest'

const { withFastPacedWalk } = require('../../test-support/fast-paced-page-walk')
const { createPace } = require('./human-pace')
const { PACES } = require('./pace')

const pageWhoseTextRead = (rejection) => ({
  locator: () => ({
    first: () => ({ innerText: () => Promise.reject(rejection) })
  })
})

describe('choosing on a page', () => {
  it('clicks a button when asked to click', async () => {
    await withFastPacedWalk(
      `<button id="go" onclick="document.getElementById('result').textContent = 'clicked'">Go</button>
       <p id="result"></p>`,
      async ({ page, pace }) => {
        await pace.choose(page.locator('#go'), { click: true })

        expect(await page.locator('#result').textContent()).toBe('clicked')
      }
    )
  })

  it('checks a checkbox when given no options', async () => {
    await withFastPacedWalk(
      '<input type="checkbox" id="box">',
      async ({ page, pace }) => {
        await pace.choose(page.locator('#box'))

        expect(await page.locator('#box').isChecked()).toBe(true)
      }
    )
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
