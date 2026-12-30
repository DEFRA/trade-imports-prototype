import { describe, expect, it } from 'vitest'

const { withFastPacedWalk } = require('../../test-support/fast-paced-page-walk')
const { goTo } = require('./steps')
const { walkOnward } = require('./walk-onward')

const ORIGIN = 'http://walk.test'

const pages = {
  '/start': `
    <main id="main-content">
      <form method="post">
        <button type="submit" formaction="/selected">Save and select</button>
        <button type="submit" formaction="/returned" class="govuk-button--secondary">Save and return</button>
      </form>
    </main>`,
  '/selected': '<main id="main-content"><h1>Selected</h1></main>',
  '/returned': '<main id="main-content"><h1>Returned</h1></main>'
}

const servePages = (page) =>
  page.route(`${ORIGIN}/**`, (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: pages[new URL(route.request().url()).pathname]
    })
  )

const stepWithoutCapture = async (walk, { action = async () => {} }) => {
  await action()
}

const pathReachedFromStart = (options) =>
  withFastPacedWalk('', async (walk) => {
    await servePages(walk.page)
    await goTo(walk, `${ORIGIN}/start`)
    await walkOnward(walk, {
      answersFor: () => ({}),
      step: stepWithoutCapture,
      ...options
    })
    return new URL(walk.page.url()).pathname
  })

describe('walking onward from a page with two buttons', () => {
  it('presses the button whose text is the press button text', async () => {
    expect(
      await pathReachedFromStart({ pressButtonText: 'Save and return' })
    ).toBe('/returned')
  })

  it('presses the primary button with no press button text', async () => {
    expect(await pathReachedFromStart({})).toBe('/selected')
  })
})
