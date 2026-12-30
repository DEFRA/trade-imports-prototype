import { afterEach, describe, expect, it } from 'vitest'
import { load } from 'cheerio'

const { trackTempDirs } = require('../../../../../test-support/content-folder')
const {
  shownText,
  viewEngine
} = require('../../../../../test-support/view-engine')

const PARTIALS = 'includes/converted-heroku/notification-pages'

const { tempDir, removeAll } = trackTempDirs()

const rendered = (partial, context) =>
  load(
    viewEngine({ layoutDir: tempDir('layout') }).renderString(
      `{% include "${PARTIALS}/${partial}.html" %}`,
      context
    )
  )

const headerWords = {
  actionsMenu: 'Header actions word',
  warningFallback: 'Header warning fallback word',
  importReference: {
    title: 'Import reference title word',
    warning: 'Import reference warning word',
    notificationReference: 'Notification reference key word',
    copied: 'Copied word',
    copiedStatus: 'Copied status word',
    copyFailed: 'Copy failed word',
    copy: 'Copy word',
    copyHidden: 'Copy hidden word'
  }
}

const recordHeader = {
  form: 'record',
  reference: 'DRAFT.GB.2026.0000001',
  offersCopy: true,
  statusModifier: 'action-needed',
  status: { text: 'Status word', kind: 'notification', reference: '' },
  actions: [
    { text: 'Delete word', href: '/journey/delete-notification' },
    { text: 'Amend word', href: '/journey/amend-notification' }
  ],
  warning: 'Record warning word',
  dateLabel: 'Date label word',
  dateValue: '1 January 2026'
}

const reviewWords = {
  cardText: { change: 'Change word', error: 'Error word', missing: 'Missing' },
  species: { animalDetails: 'Animal details word' },
  commodityCard: { identificationDetails: 'Identification details word' }
}

const commodityCard = {
  kind: 'commodity',
  id: 'commodity-card',
  title: 'Commodity card word',
  speciesBlocks: [
    {
      speciesLabel: 'Species label word',
      rows: [{ key: 'Row key word', value: 'Row value word' }],
      identification: {
        headers: ['Animal', 'Microchip word'],
        change: {
          href: '/journey/animal-identification-details',
          belowHeading: false
        },
        rows: [{ label: 'Animal 1', values: ['Chip value word'] }]
      }
    }
  ]
}

afterEach(removeAll)

describe('the record header partial', () => {
  const header = (model) =>
    rendered('_record-header', {
      content: { text: { recordHeader: headerWords } },
      recordHeader: model
    })

  it('shows the reference, the status tag with its modifier, the warning and the date from its model', () => {
    const page = header(recordHeader)

    expect(shownText(page('h1'))).toBe(recordHeader.reference)
    expect(shownText(page('.app-status-tag--action-needed'))).toBe(
      recordHeader.status.text
    )
    expect(shownText(page('.govuk-warning-text').first())).toContain(
      recordHeader.warning
    )
    expect(shownText(page('.app-record-header__date'))).toBe(
      `${recordHeader.dateLabel} ${recordHeader.dateValue}`
    )
    expect(
      page('.app-import-reference__copy-button').attr('data-copy-text')
    ).toBe(recordHeader.reference)
  })

  it('takes the actions menu and import reference words from the page text', () => {
    const page = header(recordHeader)

    expect(page('.moj-button-menu').attr('data-button-text')).toBe(
      headerWords.actionsMenu
    )
    expect(shownText(page('.app-import-reference__title'))).toBe(
      headerWords.importReference.title
    )
    expect(shownText(page('.app-import-reference__key'))).toBe(
      headerWords.importReference.notificationReference
    )
  })

  it('shows only the import reference warning when the record has none of its own', () => {
    const page = header({ ...recordHeader, warning: undefined })

    expect(
      page('.govuk-warning-text')
        .map((_, warning) => shownText(page(warning)))
        .get()
    ).toEqual([
      `! ${headerWords.warningFallback} ${headerWords.importReference.warning}`
    ])
  })

  describe('in the as-built form', () => {
    const asBuiltRecordHeader = {
      ...recordHeader,
      form: 'as-built',
      offersCopy: false,
      status: {
        text: 'Heading status word',
        kind: 'notification',
        reference: ''
      },
      statusModifier: undefined,
      actions: undefined,
      warning: undefined,
      actionButtons: [
        { text: 'Copy as new word', href: '#' },
        { text: 'Delete word', href: '#', isWarning: true }
      ],
      importReferenceRows: [
        { key: 'Customs document code word', value: 'Customs code value word' }
      ]
    }

    it('heads the page with the reference and its blue status tag, and offers the actions as buttons, the last a warning', () => {
      const page = header(asBuiltRecordHeader)

      expect(shownText(page('h1'))).toBe(
        `${recordHeader.reference} Heading status word`
      )
      expect(shownText(page('h1 .govuk-tag--blue'))).toBe('Heading status word')
      expect(
        page('.govuk-button-group .govuk-button')
          .map((_, button) => ({
            text: shownText(page(button)),
            href: page(button).attr('href'),
            isWarning: page(button).hasClass('govuk-button--warning')
          }))
          .get()
      ).toEqual([
        { text: 'Copy as new word', href: '#', isWarning: false },
        { text: 'Delete word', href: '#', isWarning: true }
      ])
    })

    it('shows the date and the import reference rows from its model, the notification reference first, with no copy button', () => {
      const page = header(asBuiltRecordHeader)

      expect(shownText(page('.app-record-header__date'))).toBe(
        `${recordHeader.dateLabel} ${recordHeader.dateValue}`
      )
      expect(
        page('.app-import-reference__row')
          .map((_, referenceRow) => shownText(page(referenceRow)))
          .get()
      ).toEqual([
        `${headerWords.importReference.notificationReference} ${recordHeader.reference}`,
        'Customs document code word Customs code value word'
      ])
      expect(
        page('.app-import-reference')
          .children()
          .map((_, child) => child.tagName)
          .get()
      ).toEqual(['h2', 'div', 'div', 'div'])
      expect(
        page('.app-import-reference__row')
          .first()
          .children()
          .map((_, child) => child.tagName)
          .get()
      ).toEqual(['p', 'p'])
    })

    it('puts the date straight after the heading when read only', () => {
      const page = header({ ...asBuiltRecordHeader, actionButtons: [] })

      expect(page('h1').next().hasClass('app-record-header__date')).toBe(true)
    })
  })
})

describe('the review sections partial', () => {
  const sections = (model) =>
    rendered('_review-sections', { reviewWords, sections: model })

  it('shows each section heading and its error from the model', () => {
    const page = sections([
      {
        id: 'documents',
        heading: 'Section heading word',
        error: 'Section error word',
        cards: []
      }
    ])

    expect(shownText(page('#review-section-documents'))).toBe(
      'Section heading word'
    )
    expect(
      shownText(page('.app-review-notification-page__section-error'))
    ).toBe('Section error word')
  })

  it('shows a commodity card as a block per species with its identification table and change link', () => {
    const page = sections([
      { id: 'goods', heading: 'Goods word', cards: [commodityCard] }
    ])

    expect(shownText(page('.app-review-card__group-heading'))).toBe(
      'Species label word'
    )
    expect(shownText(page('.app-review-card__animal-details-heading'))).toBe(
      reviewWords.commodityCard.identificationDetails
    )
    expect(
      page('.app-review-card__animal-table th')
        .map((_, cell) => shownText(page(cell)))
        .get()
    ).toEqual(['Animal', 'Microchip word'])
    expect(
      page('.app-review-card__animal-table tbody td')
        .map((_, cell) => shownText(page(cell)))
        .get()
    ).toEqual(['Animal 1', 'Chip value word'])
    expect(page('.app-review-card__animal-table thead a').attr('href')).toBe(
      '/journey/animal-identification-details'
    )
  })

  it('shows a species with no identification as its error under the identification heading', () => {
    const [block] = commodityCard.speciesBlocks
    const page = sections([
      {
        id: 'goods',
        heading: 'Goods word',
        cards: [
          {
            ...commodityCard,
            speciesBlocks: [
              {
                ...block,
                identification: undefined,
                identificationError: 'Identification error word'
              }
            ]
          }
        ]
      }
    ])

    expect(page('.app-review-card__animal-table')).toHaveLength(0)
    expect(
      shownText(page('.app-review-card__animal-details .govuk-error-message'))
    ).toBe('Identification error word')
  })

  it('puts a species change link with its hidden words under the identification heading, and a row change link with its hidden words', () => {
    const [block] = commodityCard.speciesBlocks
    const page = sections([
      {
        id: 'goods',
        heading: 'Goods word',
        cards: [
          {
            ...commodityCard,
            speciesBlocks: [
              {
                ...block,
                rows: [
                  {
                    key: 'Row key word',
                    value: 'Row value word',
                    change: {
                      href: '/journey/consignment-details',
                      hiddenText: 'row hidden word'
                    }
                  }
                ],
                identification: {
                  ...block.identification,
                  change: {
                    href: '/journey/animal-identification-details',
                    hiddenText: 'identification hidden word',
                    belowHeading: true
                  }
                }
              }
            ]
          }
        ]
      }
    ])

    expect(shownText(page('.app-review-card__action a'))).toBe(
      'Change word row hidden word'
    )
    const heading = page('.app-review-card__animal-details-heading')
    expect(shownText(heading.next())).toBe(
      'Change word identification hidden word'
    )
    expect(heading.next().find('a').attr('href')).toBe(
      '/journey/animal-identification-details'
    )
    expect(heading.next().next().children().is('table')).toBe(true)
  })
})
