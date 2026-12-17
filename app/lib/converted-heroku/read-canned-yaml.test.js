import { afterEach, describe, expect, it, vi } from 'vitest'

const {
  readHerokuPagesVersions
} = require('../../../test-support/content-folder')
const { readCannedYaml } = require('./read-canned-yaml')

afterEach(() => vi.restoreAllMocks())

describe('#readCannedYaml', () => {
  it('reads a YAML file that sits beside the journey', () => {
    const { sections } = readCannedYaml({
      journeyId: 'heroku-pages',
      pageId: 'index',
      fileName: 'versions.yaml'
    })

    expect(sections[0].heading).toBe(
      readHerokuPagesVersions().sections[0].heading
    )
  })

  it('logs the journey, page, file and error, then throws, when the file is missing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    expect(() =>
      readCannedYaml({
        journeyId: 'heroku-pages',
        pageId: 'index',
        fileName: 'missing.yaml'
      })
    ).toThrow(/ENOENT/)
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('could not read'),
      'heroku-pages',
      'index',
      expect.stringContaining('missing.yaml'),
      expect.objectContaining({ code: 'ENOENT' })
    )
  })
})
