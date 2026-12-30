import { afterEach, describe, expect, it } from 'vitest'
const {
  trackTempDirs,
  writeJourneyFiles,
  writeRepoFile
} = require('../../../test-support/content-folder')
const { TEST_HOOKS, unstyledClasses } = require('./unstyled-classes')

const { tempDir, removeAll } = trackTempDirs()

const STYLESHEET = 'app/assets/sass/converted-heroku.scss'
const TEMPLATE = 'app/views/a-journey/page.html'

const unstyledClassesOfConvertedJourney = ({
  template,
  stylesheet = '',
  script
}) => {
  const repoRoot = tempDir('repo')
  writeJourneyFiles(repoRoot, 'a-journey', {
    layout: 'converted-heroku',
    template
  })
  writeRepoFile(repoRoot, STYLESHEET, stylesheet)
  if (script) {
    writeRepoFile(repoRoot, 'app/assets/javascripts/a-script.js', script)
  }
  return unstyledClasses({ repoRoot })
}

afterEach(removeAll)

describe('#unstyledClasses over fixture folders', () => {
  it('reports a class the converted stylesheet styles nowhere, naming the template and the class', () => {
    expect(
      unstyledClassesOfConvertedJourney({
        template: '<h3 class="app-card__reference">GB.1</h3>',
        stylesheet: '.app-card__title { font-weight: 700; }'
      })
    ).toEqual([{ file: TEMPLATE, className: 'app-card__reference' }])
  })

  it('reports a class passed to a macro as well as one in a class attribute', () => {
    expect(
      unstyledClassesOfConvertedJourney({
        template: '{{ govukSelect({ classes: "app-form__country" }) }}'
      })
    ).toEqual([{ file: TEMPLATE, className: 'app-form__country' }])
  })

  it.each([
    [
      'a class a selector names',
      '<h3 class="app-card__reference">GB.1</h3>',
      '.app-page .app-card__reference { margin: 0; }'
    ],
    [
      'a block whose element a selector names',
      '<div class="app-card"><p class="app-card__title">A</p></div>',
      '.app-card__title { margin: 0; }'
    ],
    [
      'a block whose modifier a selector names',
      '<table class="app-table app-table--{{ type }}"></table>',
      '.app-table--private { width: 100%; }'
    ],
    [
      'the interpolated start of a class a selector names',
      '<strong class="app-tag--{{ status }}">New</strong>',
      '.app-tag--new { color: #0b0c0c; }'
    ],
    ['a data-module value', '<div data-module="app-search"></div>', '']
  ])('accounts for %s', (_, template, stylesheet) => {
    expect(unstyledClassesOfConvertedJourney({ template, stylesheet })).toEqual(
      []
    )
  })

  it('accounts for a class a client script names', () => {
    expect(
      unstyledClassesOfConvertedJourney({
        template: '<p class="app-search__status" aria-live="polite"></p>',
        script: "document.querySelector('.app-search__status')\n"
      })
    ).toEqual([])
  })

  it('accounts for each named test hook, each with its reason', () => {
    const hooks = Object.keys(TEST_HOOKS)

    expect(
      unstyledClassesOfConvertedJourney({
        template: `<div class="${hooks.join(' ')}"></div>`
      })
    ).toEqual([])
    expect(Object.values(TEST_HOOKS).every((reason) => reason.length > 0)).toBe(
      true
    )
  })
})

describe('#unstyledClasses over the live tree', () => {
  it('finds no app- class in a converted template that the converted stylesheet, a client script or a named test hook does not account for', () => {
    expect(unstyledClasses()).toEqual([])
  })
})
