import { afterEach, describe, expect, it } from 'vitest'
const {
  trackTempDirs,
  writeJourneyFiles,
  writeRepoFile
} = require('../../../test-support/content-folder')
const {
  STATE_HOOKS,
  TEST_HOOKS,
  unstyledClasses
} = require('./unstyled-classes')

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
  it('accounts for a class a client script looks up through a selector', () => {
    expect(
      unstyledClassesOfConvertedJourney({
        template: '<p class="app-search__status" aria-live="polite"></p>',
        script: "document.querySelector('.app-search__status')\n"
      })
    ).toEqual([])
  })

  it.each([
    [
      'toggles',
      "root.classList.toggle(\n  'app-card__dropzone--has-file',\n  true\n)\n"
    ],
    ['adds', "root.classList.add('app-card__dropzone--has-file')\n"],
    [
      'renders in a class attribute',
      'list.innerHTML = `<li class="app-card__dropzone--has-file">A</li>`\n'
    ]
  ])(
    'reports a class a client script %s that no stylesheet styles, naming the script',
    (_, script) => {
      expect(
        unstyledClassesOfConvertedJourney({
          template: '<div class="app-card__dropzone"></div>',
          stylesheet: '.app-card__dropzone { padding: 25px; }',
          script
        })
      ).toEqual([
        {
          file: 'app/assets/javascripts/a-script.js',
          className: 'app-card__dropzone--has-file'
        }
      ])
    }
  )

  it('accounts for a class a client script adds that another stylesheet styles', () => {
    const repoRoot = tempDir('repo')
    writeJourneyFiles(repoRoot, 'a-journey', {
      layout: 'converted-heroku',
      template: '<p>A</p>'
    })
    writeRepoFile(repoRoot, STYLESHEET, '')
    writeRepoFile(
      repoRoot,
      'app/assets/sass/_staff.scss',
      '.app-staff-header__item--open { color: #0b0c0c; }'
    )
    writeRepoFile(
      repoRoot,
      'app/assets/javascripts/a-script.js',
      "item.classList.toggle('app-staff-header__item--open', open)\n"
    )

    expect(unstyledClasses({ repoRoot })).toEqual([])
  })

  it('does not take a data-module value a client script looks up as a class it adds', () => {
    expect(
      unstyledClassesOfConvertedJourney({
        template: '<div data-module="app-search"></div>',
        script: 'document.querySelectorAll(\'[data-module="app-search"]\')\n'
      })
    ).toEqual([])
  })

  it('accounts for each named hook, each with its reason', () => {
    const hooks = { ...TEST_HOOKS, ...STATE_HOOKS }

    expect(
      unstyledClassesOfConvertedJourney({
        template: `<div class="${Object.keys(hooks).join(' ')}"></div>`,
        script: `el.classList.toggle('${Object.keys(STATE_HOOKS)[0]}', true)\n`
      })
    ).toEqual([])
    expect(Object.values(hooks).every((reason) => reason.length > 0)).toBe(true)
  })
})

describe('#unstyledClasses over the live tree', () => {
  it('finds no app- class in a converted template or added by a client script that a stylesheet, a script selector or a named hook does not account for', () => {
    expect(unstyledClasses()).toEqual([])
  })
})
