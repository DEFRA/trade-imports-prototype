import { afterEach, describe, expect, it } from 'vitest'
import { load } from 'cheerio'

const { trackTempDirs } = require('../../../../test-support/content-folder')
const { viewEngine } = require('../../../../test-support/view-engine')

const { tempDir, removeAll } = trackTempDirs()

afterEach(removeAll)

const render = (snapshotMarks) =>
  load(
    viewEngine({ layoutDir: tempDir('layout') }).renderString(
      '{% from "tools/includes/snapshot-marks.html" import snapshotMarks %}{{ snapshotMarks(marks, heading) }}',
      { marks: snapshotMarks, heading: 'Where from' }
    )
  )

const marks = (overrides) => ({
  notSeenRendered: false,
  notReadFromSource: [],
  rulesNotModelled: [],
  pictureUrl: null,
  errorStates: [],
  ...overrides
})

describe('the snapshot marks on a wall card', () => {
  it('lists each rule not modelled, then each error state with its messages and a picture linking to itself', () => {
    const $ = render(
      marks({
        rulesNotModelled: [{ copyKey: null, message: 'Date is in the future' }],
        errorStates: [
          {
            messages: [{ text: 'Enter a country', copyKey: 'country' }],
            pictureUrl: '/snapshot-pictures/plants/origin-1.jpeg'
          }
        ]
      })
    )

    expect(
      $('.wall-card__mark-title')
        .toArray()
        .map((title) => $(title).text())
    ).toEqual(['Real rule not modelled', 'Error states the tests showed'])
    expect(
      $('li')
        .toArray()
        .map((item) => $(item).text())
    ).toEqual(['Date is in the future', 'Enter a country'])
    const picture = $('a.govuk-link')
    expect(picture.attr('href')).toBe('/snapshot-pictures/plants/origin-1.jpeg')
    expect(picture.find('img').attr('src')).toBe(
      '/snapshot-pictures/plants/origin-1.jpeg'
    )
    expect(picture.find('img').attr('alt')).toBe(
      'Where from: error state 1 the tests showed'
    )
  })

  it('shows the picture of the page as the tests rendered it, before the error states', () => {
    const $ = render(
      marks({
        pictureUrl: '/snapshot-pictures/plants/origin-page.jpeg',
        errorStates: [
          {
            messages: [{ text: 'Enter a country', copyKey: 'country' }],
            pictureUrl: '/snapshot-pictures/plants/origin-1.jpeg'
          }
        ]
      })
    )

    const pictures = $('img')
    expect(pictures.first().attr('src')).toBe(
      '/snapshot-pictures/plants/origin-page.jpeg'
    )
    expect(pictures.first().attr('alt')).toBe(
      'Where from: the page as the tests rendered it'
    )
    expect(pictures.first().parent().attr('href')).toBe(
      '/snapshot-pictures/plants/origin-page.jpeg'
    )
    expect(pictures).toHaveLength(2)
  })

  it('titles a page not seen rendered and says no test reached it', () => {
    const $ = render(marks({ notSeenRendered: true }))

    expect($('.wall-card__mark-title').text()).toBe('Not seen rendered')
    expect($('.wall-card__mark-text').text()).toBe(
      'No test of the real frontend reached this page, so it was written from source only.'
    )
  })

  it('lists each field with the parts not read from source, and names a field with no name', () => {
    const $ = render(
      marks({
        notReadFromSource: [
          { field: 'origin', parts: ['day', 'month'] },
          { parts: ['year'] }
        ]
      })
    )

    expect($('.wall-card__mark-title').text()).toBe('Not read from source')
    expect(
      $('li')
        .toArray()
        .map((item) => $(item).text())
    ).toEqual(['origin: day, month', 'A field: year'])
  })

  it('gives each picture its own alt and opens it in the same tab', () => {
    const $ = render(
      marks({
        errorStates: [
          {
            messages: [{ text: 'Enter a country', copyKey: 'country' }],
            pictureUrl: '/snapshot-pictures/plants/origin-1.jpeg'
          },
          {
            messages: [{ text: 'Enter a date', copyKey: null }],
            pictureUrl: '/snapshot-pictures/plants/origin-2.jpeg'
          }
        ]
      })
    )

    expect(
      $('img')
        .toArray()
        .map((image) => $(image).attr('alt'))
    ).toEqual([
      'Where from: error state 1 the tests showed',
      'Where from: error state 2 the tests showed'
    ])
    expect(
      $('a')
        .toArray()
        .map((link) => $(link).attr('target'))
    ).toEqual([undefined, undefined])
  })

  it('lists the messages of an error state with no picture and shows no image for it', () => {
    const $ = render(
      marks({
        errorStates: [
          {
            messages: [
              { text: 'Enter a country', copyKey: 'country' },
              { text: 'Enter a date', copyKey: null }
            ],
            pictureUrl: null
          }
        ]
      })
    )

    expect(
      $('li')
        .toArray()
        .map((item) => $(item).text())
    ).toEqual(['Enter a country', 'Enter a date'])
    expect($('img')).toHaveLength(0)
  })

  it('shows nothing for a page with no marks', () => {
    expect(render(null).root().text().trim()).toBe('')
  })
})
