import { describe, expect, it } from 'vitest'
const {
  readHerokuPagesVersions
} = require('../../../test-support/content-folder')
const hooks = require('./hooks')

describe('the index of versions page', () => {
  it('adds the versions, grouped by section, and what each includes', () => {
    const model = {}

    hooks.index.get({}, model)

    const versionsFile = readHerokuPagesVersions()
    expect(model.sections.map(({ heading }) => heading)).toEqual(
      versionsFile.sections.map(({ heading }) => heading)
    )
    expect(model.contents.map(({ title }) => title)).toEqual(
      versionsFile.contents.map(({ title }) => title)
    )
  })
})
