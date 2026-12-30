import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

const { trackTempDirs } = require('../../../test-support/content-folder')
const { readVerdict } = require('../verdict')
const { copyMedia } = require('./media')
const { buildDemoModel } = require('./model')
const { renderDemoPage } = require('./render')

const { tempDir, removeAll } = trackTempDirs()

afterEach(() => removeAll())

const COMMIT = 'abcdef0123456789abcdef0123456789abcdef01'

const specOf = ({ title, status = 'expected', annotations, attachments }) => ({
  title,
  tests: [
    {
      status,
      annotations,
      results: [{ duration: 10, errors: [], attachments }]
    }
  ]
})

const reportWith = (...specs) => ({
  suites: [{ title: 'Journey one', specs, suites: [] }]
})

const walkedAnnotations = (slug, extra = []) => [
  { type: 'Journey', description: 'journey-one' },
  { type: 'Slug', description: slug },
  ...extra
]

const siteFrom = (report) => {
  const siteDir = path.join(tempDir('site'), 'site')
  const verdict = readVerdict(report)
  const mediaOf = copyMedia({ report, siteDir })
  const model = buildDemoModel({
    verdict,
    commit: COMMIT,
    builtOn: '14 December 2026',
    mediaOf
  })
  const file = renderDemoPage({ model, siteDir })
  return { siteDir, model, html: fs.readFileSync(file, 'utf8') }
}

describe('the demo page', () => {
  it('shows each story with its outcome, its video and its pictures from the site folder', () => {
    const results = tempDir('results')
    const picture = path.join(results, 'p.jpg')
    const video = path.join(results, 'v.webm')
    fs.writeFileSync(picture, 'jpeg')
    fs.writeFileSync(video, 'webm')
    const report = reportWith(
      specOf({
        title: 'Standard walk through',
        annotations: walkedAnnotations('standard-walk-through'),
        attachments: [
          { name: '01 Start', contentType: 'image/jpeg', path: picture },
          { name: 'video', contentType: 'video/webm', path: video }
        ]
      })
    )

    const { siteDir, html } = siteFrom(report)

    expect(html).toContain('Walked at commit abcdef0 on 14 December 2026.')
    expect(html).toContain('1 of 1 stories walked.')
    expect(html).toContain(
      'src="media/journey-one/standard-walk-through/walk.webm"'
    )
    expect(
      fs.existsSync(
        path.join(siteDir, 'media/journey-one/standard-walk-through/walk.webm')
      )
    ).toBe(true)
    expect(html).toContain(
      'href="media/journey-one/standard-walk-through/01-01-start.jpg"'
    )
  })

  it('says in plain words why a story failed', () => {
    const report = reportWith(
      specOf({
        title: 'Refused story',
        status: 'unexpected',
        annotations: walkedAnnotations('refused-story', [
          { type: 'Failed', description: 'refused | Years: Enter a number' }
        ]),
        attachments: []
      })
    )

    const { html, model } = siteFrom(report)

    expect(model.journeys[0].walkedCount).toBe(0)
    expect(html).toContain(
      'failed because a page refused its answers: Years: Enter a number'
    )
  })

  it('links nothing outside the site', () => {
    const { html } = siteFrom(
      reportWith(
        specOf({
          title: 'Story',
          annotations: walkedAnnotations('story'),
          attachments: []
        })
      )
    )

    expect(html).not.toMatch(/https?:\/\//)
  })
})

describe('the demo page styles', () => {
  const siteOfOneStory = () =>
    siteFrom(
      reportWith(
        specOf({
          title: 'Story',
          annotations: walkedAnnotations('story'),
          attachments: []
        })
      )
    )

  it('draws the page with the GOV.UK Frontend stylesheet it copies into the site', () => {
    const { siteDir, html } = siteOfOneStory()

    expect(html).toContain(
      '<link rel="stylesheet" href="govuk-frontend.min.css">'
    )
    expect(html).toContain('<body class="govuk-template__body">')
    expect(
      fs.readFileSync(path.join(siteDir, 'govuk-frontend.min.css'), 'utf8')
    ).toContain('.govuk-header')
  })

  it('points every font and image of the copied stylesheet at a file in the site, beside the stylesheet', () => {
    const { siteDir } = siteOfOneStory()
    const assetUrls = [
      ...fs
        .readFileSync(path.join(siteDir, 'govuk-frontend.min.css'), 'utf8')
        .matchAll(/url\(([^)]+)\)/g)
    ].map(([, url]) => url)

    expect(assetUrls.length).toBeGreaterThan(0)
    expect(
      assetUrls.filter(
        (url) => url.startsWith('/') || !fs.existsSync(path.join(siteDir, url))
      )
    ).toEqual([])
  })
})
