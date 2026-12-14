import { describe, it, expect, afterEach } from 'vitest'

const path = require('path')
const {
  startKitLikeApp,
  browserAt
} = require('../../../test-support/kit-session-app')
const {
  trackTempDirs,
  writeContentFolder,
  writeJourney
} = require('../../../test-support/content-folder')
const { loadJourney } = require('../journey-engine/loader')
const { dispatch } = require('../journey-engine/router')
const { convertVersion, convertedVersionOf } = require('./converted-versions')
const { mockSignIn } = require('../mock-sign-in')
const dashboardTemplates = require('./lifted/data/dashboard-templates')

require('../cross-journey-dashboard/hooks')
require('../sign-in-to-dashboard/hooks')

const crossJourney = convertedVersionOf('cross-journey-dashboard')
const signIn = convertedVersionOf('sign-in-to-dashboard')

const JOURNEY_ID = 'converted-test'
const FORM = 'application/x-www-form-urlencoded'
const { tempDir, track, removeAll } = trackTempDirs()
const closers = []
const templateId = dashboardTemplates[0].id

const contentPage = (heading) => `---\ntype: content\n---\n\n# ${heading}\n`

const journeyYaml = `id: ${JOURNEY_ID}
name: Converted test
basePath: /entry
start: start
pages:
  - id: start
    next: choice
  - id: choice
    field: choice
    sessionKey: chosenOption
    next: done
  - id: done
  - id: delete-template
    handler: custom
    next: done
  - id: show-thing
  - id: one-login-password
    field: one-login-password
    sessionKey: signInEmail
    next: done
`

const pages = {
  start: '---\ntype: start\n---\n\n# Start\n',
  choice: `---
type: radios
options:
  - label: Yes
    value: yes
errors:
  required: Select an option
---

# Pick one
`,
  done: contentPage('Done'),
  'delete-template': contentPage('Delete template'),
  'show-thing': contentPage('Show thing'),
  'one-login-password': `---
type: radios
options:
  - label: Jo
    value: jo@example.com
errors:
  required: Select an option
---

# Who are you
`
}

const shownOf = (options) => ({
  heading: options.content?.heading,
  serviceName: options.serviceName,
  serviceUrl: options.serviceUrl,
  isEntryVersion: options.isEntryVersion,
  pageName: options.pageName,
  confirmText: options.confirmText,
  backLink: options.backLink,
  thingId: options.thingId
})

const startConvertedApp = async (contentDir) => {
  const converted = convertVersion({
    journeyId: JOURNEY_ID,
    basePath: '/entry',
    contentDir,
    table: [
      {
        path: '/templates/:templateId/delete',
        page: 'delete-template',
        methods: ['GET', 'POST']
      },
      { path: '/things/:thingId', page: 'show-thing' }
    ]
  })
  const hooks = converted.withHooks({
    ...mockSignIn(),
    'delete-template': converted.viaHeroku(),
    'show-thing': {
      get(ctx, model) {
        model.thingId = ctx.req.query.thingId
      }
    }
  })
  const app = await startKitLikeApp(undefined, {
    mount(kit) {
      kit.engine('html', (file, options, done) =>
        done(null, JSON.stringify(shownOf(options)))
      )
      kit.set('views', path.join(__dirname, '../../views'))
      kit.set('view engine', 'html')
      const router =
        require('../../../test-support/kit-dependencies').express.Router()
      hooks.routes(router, loadJourney(JOURNEY_ID, { contentDir }))
      router.use('/entry', (req, res, next) =>
        dispatch(
          loadJourney(JOURNEY_ID, { contentDir }),
          '/entry',
          hooks,
          req,
          res,
          next
        )
      )
      kit.use(router)
      kit.use((req, res) =>
        res.json({
          unanswered: true,
          rootIntact: '_entry' in req.session.data,
          enteredVersion: Boolean(res.locals.isEntryVersion)
        })
      )
    }
  })
  closers.push(app.close)
  return browserAt(app.origin)
}

const newBrowser = async (extraPages = {}) => {
  const contentDir = writeContentFolder({
    [JOURNEY_ID]: { yaml: journeyYaml, pages: { ...pages, ...extraPages } }
  })
  track(contentDir)
  return { browser: await startConvertedApp(contentDir), contentDir }
}

const sessionOf = async (browser) =>
  (await (await browser.get('/kit/data')).json()).data

afterEach(async () => {
  await Promise.all(closers.splice(0).map((close) => close()))
  removeAll()
})

describe('what a converting journey answers', () => {
  it('answers the version base path through its table', () => {
    expect(crossJourney.answers({ method: 'GET', relativePath: '/' })).toBe(
      true
    )
  })

  it('answers a page of the journey', () => {
    expect(
      crossJourney.answers({ method: 'GET', relativePath: '/live-animals' })
    ).toBe(true)
  })

  it('leaves a path that is no page, table entry or hook route to Heroku', () => {
    expect(
      crossJourney.answers({ method: 'GET', relativePath: '/notification-hub' })
    ).toBe(false)
  })

  it('answers a table entry only for the methods it lists', () => {
    expect(signIn.answers({ method: 'GET', relativePath: '/sign-in' })).toBe(
      true
    )
    expect(signIn.answers({ method: 'POST', relativePath: '/sign-in' })).toBe(
      false
    )
  })

  it('answers a route its hooks register, with its parameter filled in', () => {
    expect(
      signIn.answers({ method: 'GET', relativePath: '/go/live-animals' })
    ).toBe(true)
    expect(signIn.answers({ method: 'GET', relativePath: '/sign-out' })).toBe(
      true
    )
  })

  it('answers a shared sign-in page the journey lists', () => {
    expect(
      signIn.answers({ method: 'GET', relativePath: '/defra-register' })
    ).toBe(true)
  })
})

describe('a converted journey inside its Heroku version', () => {
  it('reads and writes the version data under the version key', async () => {
    const { browser } = await newBrowser()

    await browser.post('/entry/choice', 'choice=yes', FORM)

    const data = await sessionOf(browser)
    expect(data._entry.chosenOption).toBe('yes')
    expect(data.chosenOption).toBeUndefined()
  })

  it('puts the root back before the session is saved', async () => {
    const { browser } = await newBrowser()

    const response = await browser.post('/entry/choice', 'choice=yes', FORM)

    expect(response.status).toBe(303)
    const data = await sessionOf(browser)
    expect(Object.keys(data)).toContain('_entry')
    expect(data._entry._isEntryVersion).toBe(true)
  })

  it('passes a path it does not answer on with the session unchanged', async () => {
    const { browser } = await newBrowser()
    await browser.post('/entry/choice', 'choice=yes', FORM)
    const before = await sessionOf(browser)

    const unanswered = await (
      await browser.get('/entry/notification-hub')
    ).json()

    expect(unanswered).toEqual({
      unanswered: true,
      rootIntact: true,
      enteredVersion: false
    })
    expect(await sessionOf(browser)).toEqual(before)
  })

  it('answers a page added after start-up', async () => {
    const { browser, contentDir } = await newBrowser()
    expect(
      (await (await browser.get('/entry/added-later')).json()).unanswered
    ).toBe(true)

    writeJourney(contentDir, JOURNEY_ID, {
      yaml: `${journeyYaml}  - id: added-later\n`,
      pages: { ...pages, 'added-later': contentPage('Added later') }
    })

    const shown = await (await browser.get('/entry/added-later')).json()
    expect(shown).toMatchObject({
      heading: 'Added later',
      isEntryVersion: true
    })
  })

  it('rewrites a parameterised Heroku path to its page with the parameter as a query value', async () => {
    const { browser } = await newBrowser()

    const shown = await (await browser.get('/entry/things/abc-123')).json()

    expect(shown).toMatchObject({ heading: 'Show thing', thingId: 'abc-123' })
  })

  it('shows the model a Heroku handler rendered, with the version prefix on its paths', async () => {
    const { browser } = await newBrowser()

    const shown = await (
      await browser.get(`/entry/templates/${templateId}/delete`)
    ).json()

    expect(shown).toMatchObject({
      heading: 'Delete template',
      pageName: 'Delete this template?',
      confirmText: 'Confirm that you want to delete this template.',
      backLink: `/entry/templates/${templateId}`
    })
  })

  it('sends the browser where a Heroku handler redirected, inside the version data', async () => {
    const { browser } = await newBrowser()

    const response = await browser.post(
      `/entry/templates/${templateId}/delete`,
      '',
      FORM
    )

    expect(response.status).toBe(303)
    expect(response.headers.get('location')).toBe('/entry/templates')
    const data = await sessionOf(browser)
    expect(data._entry.deletedTemplateIds).toContain(templateId)
  })

  it('runs the sign-in hooks inside the version data, and signing out forgets the account there', async () => {
    const { browser } = await newBrowser()

    await browser.post(
      '/entry/one-login-password',
      'one-login-password=jo%40example.com',
      FORM
    )
    expect((await sessionOf(browser))._entry.account.email).toBe(
      'jo@example.com'
    )
    expect((await sessionOf(browser)).account).toBeUndefined()

    const response = await browser.get('/entry/sign-out')

    expect(response.headers.get('location')).toBe('/entry/start')
    const data = await sessionOf(browser)
    expect(data._entry.account).toBeUndefined()
  })

  it("gives the page Heroku's service name and URL", async () => {
    const { browser } = await newBrowser()

    const shown = await (await browser.get('/entry/start')).json()

    expect(shown).toMatchObject({
      serviceName: 'Import notification service',
      serviceUrl: '/index'
    })
  })
})
