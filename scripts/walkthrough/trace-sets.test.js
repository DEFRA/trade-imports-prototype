import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

const { trackTempDirs } = require('../../test-support/content-folder')
const { copyMedia } = require('./demo/media')
const { slugOf } = require('./plan')
const { copyTraceSets, traceFileOf, traceFolderOf } = require('./trace-sets')

const TRACE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/
const COMMIT = 'abcdef0123456789abcdef0123456789abcdef01'

const { tempDir, removeAll } = trackTempDirs()

afterEach(() => removeAll())

const reportWithTrace = (from, { journeyId, slug }) => ({
  suites: [
    {
      title: 'A journey',
      specs: [
        {
          title: 'A story',
          tests: [
            {
              status: 'expected',
              annotations: [
                { type: 'Journey', description: journeyId },
                { type: 'Slug', description: slug }
              ],
              results: [{ attachments: [{ name: 'trace', path: from }] }]
            }
          ]
        }
      ]
    }
  ]
})

describe('a trace set', () => {
  it('is a folder named for the journey and the short commit, holding a zip named for each story', () => {
    const source = path.join(tempDir('results'), 'trace.zip')
    fs.writeFileSync(source, 'trace bytes')
    const tracesRoot = tempDir('traces')

    const copied = copyTraceSets({
      report: reportWithTrace(source, {
        journeyId: 'apply-juggling-licence',
        slug: 'standard-walk-through'
      }),
      commit: COMMIT,
      tracesRoot
    })

    expect(copied).toEqual([
      path.join(
        tracesRoot,
        'apply-juggling-licence-abcdef0',
        'standard-walk-through.zip'
      )
    ])
    expect(fs.readFileSync(copied[0], 'utf8')).toBe('trace bytes')
  })

  it('has folder and file names that match the file name pattern tim reads', () => {
    expect(traceFolderOf('design-release-2.1', COMMIT)).toMatch(TRACE_NAME)
    expect(traceFolderOf('has spaces & marks', COMMIT)).toMatch(TRACE_NAME)
    expect(traceFileOf('A story: with / marks')).toMatch(TRACE_NAME)
  })

  it('names a story the same in its trace set and in its media folder', () => {
    const results = tempDir('results')
    const trace = path.join(results, 'trace.zip')
    const video = path.join(results, 'walk.webm')
    fs.writeFileSync(trace, 'trace bytes')
    fs.writeFileSync(video, 'webm')
    const slug = slugOf(' --Odd Name!-- ')
    const report = reportWithTrace(trace, { journeyId: 'a journey', slug })
    report.suites[0].specs[0].tests[0].results[0].attachments.push({
      name: 'video',
      contentType: 'video/webm',
      path: video
    })
    const tracesRoot = tempDir('traces')
    const siteDir = tempDir('site')

    const [copiedTrace] = copyTraceSets({ report, commit: COMMIT, tracesRoot })
    const found = copyMedia({ report, siteDir })('a journey', slug)

    expect(path.basename(copiedTrace, '.zip')).toBe('odd-name')
    expect(path.basename(path.dirname(found.video))).toBe('odd-name')
  })

  it('copies nothing for a story that recorded no trace', () => {
    const report = reportWithTrace('/nowhere', { journeyId: 'a', slug: 'b' })
    report.suites[0].specs[0].tests[0].results[0].attachments = []

    expect(
      copyTraceSets({ report, commit: COMMIT, tracesRoot: tempDir('traces') })
    ).toEqual([])
  })
})
