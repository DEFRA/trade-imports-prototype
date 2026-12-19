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

require('../../routes/heroku')
require('../cross-journey-dashboard/hooks')

const crossJourney = convertedVersionOf('cross-journey-dashboard')

const JOURNEY_ID = 'converted-test'
const FORM = 'application/x-www-form-urlencoded'
const { tempDir, track, removeAll } = trackTempDirs()
const closers = []
const templateId = dashboardTemplates[0].id

const contentPage = (heading) => `---\ntype: content\n---\n\n# ${heading}\n`

const journeyYaml = `id: ${JOURNEY_ID}
name: Converted test
basePath: /cross-journey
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
  isCrossJourneyVersion: options.isCrossJourneyVersion,
  pageName: options.pageName,
  confirmText: options.confirmText,
  backLink: options.backLink,
  thingId: options.thingId
})

const startConvertedApp = async (contentDir) => {
  const converted = convertVersion({
    journeyId: JOURNEY_ID,
    basePath: '/cross-journey',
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
      routes() {
        return { PIECE: '/cross-journey/pieces/:pieceId' }
      },
      get(ctx, model) {
        model.thingId = ctx.req.query.thingId
      }
    }
  })
  const app = await startKitLikeApp({
    mount(kit) {
      kit.engine('html', (file, options, done) =>
        done(null, JSON.stringify(shownOf(options)))
      )
      kit.set('views', path.join(__dirname, '../../views'))
      kit.set('view engine', 'html')
      const router =
        require('../../../test-support/kit-dependencies').express.Router()
      hooks.routes(router, loadJourney(JOURNEY_ID, { contentDir }))
      router.use('/cross-journey', (req, res, next) =>
        dispatch(
          loadJourney(JOURNEY_ID, { contentDir }),
          '/cross-journey',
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
          rootIntact: '_crossJourney' in req.session.data,
          enteredVersion: Boolean(res.locals.isCrossJourneyVersion)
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

async function startedFixtureVersion() {
  await newBrowser()
  return convertedVersionOf(JOURNEY_ID)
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

  it('answers a table entry only for the methods it lists', async () => {
    const fixture = await startedFixtureVersion()

    expect(
      fixture.answers({ method: 'GET', relativePath: '/things/abc' })
    ).toBe(true)
    expect(
      fixture.answers({ method: 'POST', relativePath: '/things/abc' })
    ).toBe(false)
  })

  it('answers a route its hooks register, with its parameter filled in', async () => {
    const fixture = await startedFixtureVersion()

    expect(
      fixture.answers({ method: 'GET', relativePath: '/pieces/abc' })
    ).toBe(true)
    expect(fixture.answers({ method: 'GET', relativePath: '/sign-out' })).toBe(
      true
    )
  })

  it('answers a page the journey lists', async () => {
    const fixture = await startedFixtureVersion()

    expect(
      fixture.answers({
        method: 'GET',
        relativePath: '/one-login-password'
      })
    ).toBe(true)
  })
})

describe('a converted journey inside its Heroku version', () => {
  it('reads and writes the version data under the version key', async () => {
    const { browser } = await newBrowser()

    await browser.post('/cross-journey/choice', 'choice=yes', FORM)

    const data = await sessionOf(browser)
    expect(data._crossJourney.chosenOption).toBe('yes')
    expect(data.chosenOption).toBeUndefined()
  })

  it('puts the root back before the session is saved', async () => {
    const { browser } = await newBrowser()

    const response = await browser.post(
      '/cross-journey/choice',
      'choice=yes',
      FORM
    )

    expect(response.status).toBe(303)
    const data = await sessionOf(browser)
    expect(Object.keys(data)).toContain('_crossJourney')
    expect(data._crossJourney._isCrossJourneyVersion).toBe(true)
  })

  it('passes a path it does not answer on with the session unchanged', async () => {
    const { browser } = await newBrowser()
    await browser.post('/cross-journey/choice', 'choice=yes', FORM)
    const before = await sessionOf(browser)

    const unanswered = await (
      await browser.get('/cross-journey/notification-hub')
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
      (await (await browser.get('/cross-journey/added-later')).json())
        .unanswered
    ).toBe(true)

    writeJourney(contentDir, JOURNEY_ID, {
      yaml: `${journeyYaml}  - id: added-later\n`,
      pages: { ...pages, 'added-later': contentPage('Added later') }
    })

    const shown = await (await browser.get('/cross-journey/added-later')).json()
    expect(shown).toMatchObject({
      heading: 'Added later',
      isCrossJourneyVersion: true
    })
  })

  it('rewrites a parameterised Heroku path to its page with the parameter as a query value', async () => {
    const { browser } = await newBrowser()

    const shown = await (
      await browser.get('/cross-journey/things/abc-123')
    ).json()

    expect(shown).toMatchObject({ heading: 'Show thing', thingId: 'abc-123' })
  })

  it('shows the model a Heroku handler rendered, with the version prefix on its paths', async () => {
    const { browser } = await newBrowser()

    const shown = await (
      await browser.get(`/cross-journey/templates/${templateId}/delete`)
    ).json()

    expect(shown).toMatchObject({
      heading: 'Delete template',
      pageName: 'Delete this template?',
      confirmText: 'Confirm that you want to delete this template.',
      backLink: `/cross-journey/templates/${templateId}`
    })
  })

  it('sends the browser where a Heroku handler redirected, inside the version data', async () => {
    const { browser } = await newBrowser()

    const response = await browser.post(
      `/cross-journey/templates/${templateId}/delete`,
      '',
      FORM
    )

    expect(response.status).toBe(303)
    expect(response.headers.get('location')).toBe('/cross-journey/templates')
    const data = await sessionOf(browser)
    expect(data._crossJourney.deletedTemplateIds).toContain(templateId)
  })

  it('runs the sign-in hooks inside the version data, and signing out forgets the account there', async () => {
    const { browser } = await newBrowser()

    await browser.post(
      '/cross-journey/one-login-password',
      'one-login-password=jo%40example.com',
      FORM
    )
    expect((await sessionOf(browser))._crossJourney.account.email).toBe(
      'jo@example.com'
    )
    expect((await sessionOf(browser)).account).toBeUndefined()

    const response = await browser.get('/cross-journey/sign-out')

    expect(response.headers.get('location')).toBe('/cross-journey/start')
    const data = await sessionOf(browser)
    expect(data._crossJourney.account).toBeUndefined()
  })

  it("gives the page Heroku's service name and URL", async () => {
    const { browser } = await newBrowser()

    const shown = await (await browser.get('/cross-journey/start')).json()

    expect(shown).toMatchObject({
      serviceName: 'Import notification service',
      serviceUrl: '/index'
    })
  })
})
