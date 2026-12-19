import { expect } from 'vitest'
import { express } from './kit-dependencies'
import { viewEngine } from './view-engine'

/**
 * Serves `router` on a real express app listening on a free local port,
 * rendering through the real views, and answers its origin. The server is
 * added to `servers` for `cleanUp` to close.
 */
export async function startToolsApp({ router, layoutDir, servers }) {
  const environment = viewEngine({
    layoutDir,
    govukMacros: {
      govukNotificationBanner: 'notification-banner',
      govukErrorSummary: 'error-summary',
      govukInput: 'input',
      govukButton: 'button',
      govukBackLink: 'back-link',
      govukTag: 'tag',
      govukRadios: 'radios',
      govukCheckboxes: 'checkboxes',
      govukDetails: 'details',
      govukTabs: 'tabs'
    }
  })
  const app = express()
  app.use((req, res, next) => {
    res.render = (view, context) =>
      res.type('html').send(environment.render(`${view}.html`, context))
    next()
  })
  app.use(router)
  const server = await new Promise((resolve) => {
    const listening = app.listen(0, '127.0.0.1', () => resolve(listening))
  })
  servers.push(server)
  return `http://127.0.0.1:${server.address().port}`
}

/**
 * Stops `console.warn` writing and answers the lines it was given, each as
 * its arguments. Undo it with `vi.restoreAllMocks()`.
 */
export function recordWarnings(vi) {
  const warned = []
  vi.spyOn(console, 'warn').mockImplementation((...lines) => warned.push(lines))
  return warned
}

/**
 * Checks a response is the journey error page for `journeyId` and that
 * `warned` holds exactly the loader's line, which carries the load error the
 * page shows, then the request's refusal line, which carries no error.
 */
export function expectJourneyLoadRefused({
  response,
  $,
  warned,
  path,
  journeyId
}) {
  expect(response.status).toBe(404)
  expect($('h1').text()).toBe(`Could not load journey "${journeyId}"`)
  expect(warned).toEqual([
    [
      expect.stringMatching(new RegExp(`^⚠ journey '${journeyId}' refused`)),
      expect.any(Error)
    ],
    [`Refused a request on ${path}: journey ${journeyId} did not load`]
  ])
  expect($('pre').text()).toBe(warned[0][1].message)
}
