import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

const { trackTempDirs } = require('../../test-support/content-folder')
const { copyMedia } = require('./demo/media')
const { slugOf } = require('./plan')
const {
  copyTraceSets,
  handoffTraceFolderOf,
  INDEX_FILE,
  traceFileOf,
  traceFolderOf
} = require('./trace-sets')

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
      folderOf: (journeyId) => traceFolderOf(journeyId, COMMIT),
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

    const [copiedTrace] = copyTraceSets({
      report,
      folderOf: (journeyId) => traceFolderOf(journeyId, COMMIT),
      tracesRoot
    })
    const found = copyMedia({ report, siteDir })('a journey', slug)

    expect(path.basename(copiedTrace, '.zip')).toBe('odd-name')
    expect(path.basename(path.dirname(found.video))).toBe('odd-name')
  })

  it('lists each trace in an index.json with its file, spec, test, status and pages reached', () => {
    const source = path.join(tempDir('results'), 'trace.zip')
    fs.writeFileSync(source, 'trace bytes')
    const report = reportWithTrace(source, {
      journeyId: 'a-journey',
      slug: 'a-story'
    })
    report.suites[0].specs[0].tests[0].annotations.push(
      { type: 'Page reached', description: '/a-journey/start' },
      { type: 'Page reached', description: '/a-journey/end' }
    )
    const tracesRoot = tempDir('traces')

    copyTraceSets({
      report,
      folderOf: (journeyId) => handoffTraceFolderOf(journeyId, '2026-10-23'),
      tracesRoot
    })

    expect(
      JSON.parse(
        fs.readFileSync(
          path.join(tracesRoot, 'a-journey-handoff-2026-10-23', 'index.json'),
          'utf8'
        )
      )
    ).toEqual([
      {
        file: 'a-story.zip',
        spec: 'a-journey',
        test: 'A journey › A story',
        status: 'passed',
        pages: ['/a-journey/start', '/a-journey/end']
      }
    ])
  })

  it('keeps a handoff walk apart from a commit walk of the same journey', () => {
    expect({
      handoffFolder: handoffTraceFolderOf(
        'apply-juggling-licence',
        '2026-10-23'
      ),
      differsFromCommitFolder:
        handoffTraceFolderOf('apply-juggling-licence', '2026-10-23') !==
        traceFolderOf('apply-juggling-licence', COMMIT)
    }).toEqual({
      handoffFolder: 'apply-juggling-licence-handoff-2026-10-23',
      differsFromCommitFolder: true
    })
  })

  it('lists a story that did not pass as failed in index.json', () => {
    const source = path.join(tempDir('results'), 'trace.zip')
    fs.writeFileSync(source, 'trace bytes')
    const report = reportWithTrace(source, {
      journeyId: 'a-journey',
      slug: 'a-story'
    })
    report.suites[0].specs[0].tests[0].status = 'unexpected'
    const tracesRoot = tempDir('traces')

    copyTraceSets({
      report,
      folderOf: (journeyId) => traceFolderOf(journeyId, COMMIT),
      tracesRoot
    })

    const index = JSON.parse(
      fs.readFileSync(
        path.join(tracesRoot, 'a-journey-abcdef0', INDEX_FILE),
        'utf8'
      )
    )
    expect(index.map(({ status }) => status)).toEqual(['failed'])
  })

  it('gives each journey its own folder with an index.json listing only its own traces', () => {
    const results = tempDir('results')
    const firstTrace = path.join(results, 'first.zip')
    const secondTrace = path.join(results, 'second.zip')
    fs.writeFileSync(firstTrace, 'first bytes')
    fs.writeFileSync(secondTrace, 'second bytes')
    const first = reportWithTrace(firstTrace, {
      journeyId: 'first-journey',
      slug: 'first-story'
    })
    const second = reportWithTrace(secondTrace, {
      journeyId: 'second-journey',
      slug: 'second-story'
    })
    const tracesRoot = tempDir('traces')

    copyTraceSets({
      report: { suites: [...first.suites, ...second.suites] },
      folderOf: (journeyId) => traceFolderOf(journeyId, COMMIT),
      tracesRoot
    })

    const filesIndexed = (folder) =>
      JSON.parse(
        fs.readFileSync(path.join(tracesRoot, folder, INDEX_FILE), 'utf8')
      ).map(({ file }) => file)
    expect({
      folders: fs.readdirSync(tracesRoot).sort(),
      first: filesIndexed('first-journey-abcdef0'),
      second: filesIndexed('second-journey-abcdef0')
    }).toEqual({
      folders: ['first-journey-abcdef0', 'second-journey-abcdef0'],
      first: ['first-story.zip'],
      second: ['second-story.zip']
    })
  })

  it('copies nothing for a story that recorded no trace', () => {
    const report = reportWithTrace('/nowhere', { journeyId: 'a', slug: 'b' })
    report.suites[0].specs[0].tests[0].results[0].attachments = []

    expect(
      copyTraceSets({
        report,
        folderOf: (journeyId) => traceFolderOf(journeyId, COMMIT),
        tracesRoot: tempDir('traces')
      })
    ).toEqual([])
  })
})
