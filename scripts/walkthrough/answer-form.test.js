import { describe, expect, it } from 'vitest'

const { chromium } = require('@playwright/test')
const { lookupAnswer, primaryButton } = require('./answer-form')

const TODAY = new Date('2026-12-14T09:00:00Z')

describe('the answer a control is given', () => {
  it('is the answer under the control name', () => {
    expect(lookupAnswer({ ballCount: 'three' }, 'ballCount')).toBe('three')
  })

  it('is the answer at a bracketed or dotted path of the name', () => {
    const answers = { applicant: { fullName: 'Sam Smith' } }

    expect(lookupAnswer(answers, 'applicant[fullName]')).toBe('Sam Smith')
    expect(lookupAnswer(answers, 'applicant.fullName')).toBe('Sam Smith')
  })

  it('is the answer one level inside an answer that holds the control name', () => {
    const answers = { applicantDetails: { phone: '07700 900000' } }

    expect(lookupAnswer(answers, 'phone')).toBe('07700 900000')
  })

  it('is the answer under the camel case form of a hyphenated control name', () => {
    const answers = { applicantDetails: { fullName: 'Sam Smith' } }

    expect(lookupAnswer(answers, 'full-name')).toBe('Sam Smith')
  })

  it('is nothing when no answer has the name', () => {
    expect(lookupAnswer({ a: 1 }, 'b')).toBeUndefined()
  })

  it('gives each part of a date asked for as days from today', () => {
    const answers = { arrivalDate: { daysFromToday: 7 } }

    expect(lookupAnswer(answers, 'arrivalDate-day', { today: TODAY })).toBe(
      '21'
    )
    expect(lookupAnswer(answers, 'arrivalDate-month', { today: TODAY })).toBe(
      '12'
    )
    expect(lookupAnswer(answers, 'arrivalDate-year', { today: TODAY })).toBe(
      '2026'
    )
  })

  it('gives each part of a date written as day, month and year', () => {
    expect(lookupAnswer({ born: '3/4/2020' }, 'born-month')).toBe('4')
  })

  it('writes a date for a single date box', () => {
    const answers = { arrivalDate: { daysFromToday: 7 } }

    expect(lookupAnswer(answers, 'arrivalDate', { today: TODAY })).toBe(
      '21/12/2026'
    )
  })

  it('gives each part of a date written as year, month and day', () => {
    const answers = { arrivalDate: '2027-01-05' }

    expect(lookupAnswer(answers, 'arrivalDate-day')).toBe('5')
    expect(lookupAnswer(answers, 'arrivalDate-month')).toBe('1')
    expect(lookupAnswer(answers, 'arrivalDate-year')).toBe('2027')
  })

  it('writes a date written as year, month and day for a single date box', () => {
    expect(
      lookupAnswer({ arrivalDate: '2027-01-05' }, 'arrivalDate', {
        isDateControl: true
      })
    ).toBe('5/1/2027')
  })

  it('types a year, month and day answer as it is into a text control', () => {
    expect(lookupAnswer({ reference: '2027-01-05' }, 'reference')).toBe(
      '2027-01-05'
    )
  })
})

describe('the button that submits a form', () => {
  it('the primary button skips a submit button marked aria-hidden', async () => {
    const browser = await chromium.launch()
    try {
      const page = await browser.newPage()
      await page.setContent(`
        <main id="main-content">
          <form method="post">
            <button type="submit" aria-hidden="true">Hidden duplicate</button>
            <button type="submit">Save and go on</button>
          </form>
        </main>`)

      const button = await primaryButton(page)

      expect(await button.textContent()).toBe('Save and go on')
    } finally {
      await browser.close()
    }
  })
})
