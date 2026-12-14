import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { express } = require('../../test-support/kit-dependencies')
const nunjucks = require('nunjucks')
const { trackTempDirs } = require('../../test-support/content-folder')
const { cleanUp } = require('../../test-support/clean-up')
const { createWalkthroughsRouter } = require('./walkthroughs')

const { tempDir, removeAll } = trackTempDirs()
const servers = []

const VIEWS_DIR = path.join(__dirname, '..', 'views')

const viewEngine = () => {
  const layoutDir = tempDir('layout')
  fs.mkdirSync(path.join(layoutDir, 'layouts'))
  fs.writeFileSync(
    path.join(layoutDir, 'layouts', 'main.html'),
    '{% block pageTitle %}{% endblock %}{% block content %}{% endblock %}'
  )
  return new nunjucks.Environment(
    new nunjucks.FileSystemLoader([layoutDir, VIEWS_DIR]),
    { autoescape: true }
  )
}

const startApp = async (siteDir) => {
  const environment = viewEngine()
  const app = express()
  app.use((req, res, next) => {
    res.render = (view, context) =>
      res.type('html').send(environment.render(`${view}.html`, context))
    next()
  })
  app.use(createWalkthroughsRouter(siteDir))
  const server = await new Promise((resolve) => {
    const listening = app.listen(0, '127.0.0.1', () => resolve(listening))
  })
  servers.push(server)
  return `http://127.0.0.1:${server.address().port}`
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(async () => {
  await cleanUp({ removeAll, servers })
  vi.restoreAllMocks()
})

describe('the walkthroughs route', () => {
  it('answers the index of the site and a video under it', async () => {
    const siteDir = tempDir('site')
    fs.mkdirSync(path.join(siteDir, 'media'))
    fs.writeFileSync(path.join(siteDir, 'index.html'), '<p>the demo page</p>')
    fs.writeFileSync(path.join(siteDir, 'media', 'a.webm'), 'video bytes')
    const origin = await startApp(siteDir)

    const index = await fetch(`${origin}/walkthroughs/`)
    const video = await fetch(`${origin}/walkthroughs/media/a.webm`)

    expect(await index.text()).toBe('<p>the demo page</p>')
    expect(await video.text()).toBe('video bytes')
  })

  it('answers the no walkthroughs page when the site folder is empty', async () => {
    const origin = await startApp(tempDir('site'))

    const response = await fetch(`${origin}/walkthroughs/`)

    expect(response.status).toBe(200)
    expect(await response.text()).toContain('No walkthroughs yet')
  })

  it('answers the no walkthroughs page on every request and warns once with the folder it checked', async () => {
    const siteDir = tempDir('site')
    const origin = await startApp(siteDir)

    const first = await fetch(`${origin}/walkthroughs/`)
    const second = await fetch(`${origin}/walkthroughs/`)

    expect(await first.text()).toContain('No walkthroughs yet')
    expect(await second.text()).toContain('No walkthroughs yet')
    expect(console.warn).toHaveBeenCalledOnce()
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining(siteDir))
  })
})
