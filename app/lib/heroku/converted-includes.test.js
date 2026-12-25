import { afterEach, describe, expect, it } from 'vitest'

const { trackTempDirs } = require('../../../test-support/content-folder')
const { viewEngine } = require('../../../test-support/view-engine')
const {
  includeCases
} = require('../../../test-support/converted-include-cases')

const { tempDir, removeAll } = trackTempDirs()

const markupOf = (html) =>
  html.replace(/\s+/g, ' ').replace(/> </g, '><').replace(/ >/g, '>').trim()

afterEach(removeAll)

describe('the converted Heroku includes against the Heroku partials they were taken from', () => {
  it.each(includeCases.map((testCase) => [testCase.name, testCase]))(
    'render the same markup as the partial for %s',
    (
      _,
      {
        template,
        herokuTemplate,
        context,
        herokuContext,
        asHerokuMarkup = (html) => html
      }
    ) => {
      const environment = viewEngine({ layoutDir: tempDir('layout') })

      expect(
        markupOf(asHerokuMarkup(environment.renderString(template, context)))
      ).toBe(markupOf(environment.renderString(herokuTemplate, herokuContext)))
    }
  )
})
