import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  loadJourneyAroundPage,
  removeLoadedJourneys
} from '../../../../test-support/content-folder'
import { validatePage } from '../validation'
import { interpolate } from '../markdown'

describe('date page type', () => {
  const load = (frontmatter) =>
    loadJourneyAroundPage('dates', {
      entry: ['field: arrival'],
      markdown: `---\ntype: date\n${frontmatter}\n---\n\n# Arrival\n`
    })

  const pageWith = (frontmatter) => load(frontmatter).byId.get('under-test')
  const ERRORS = `errors:
  required: Enter the date
  invalid: Enter a real date
  before: Too early
  after: Too late`

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    removeLoadedJourneys()
  })

  describe('what each component posts', () => {
    it('stores the same date from three parts and from one d/m/yyyy string', () => {
      const parts = pageWith(`${ERRORS}`)
      const picker = pageWith(`component: mojDatePicker\n${ERRORS}`)

      const fromParts = validatePage(parts, {
        'arrival-day': '5',
        'arrival-month': '1',
        'arrival-year': '2027'
      })
      const fromPicker = validatePage(picker, { arrival: '5/1/2027' })

      expect(fromParts).toEqual({ ok: true, value: '2027-01-05' })
      expect(fromPicker).toEqual({ ok: true, value: '2027-01-05' })
    })
  })

  describe('the errors', () => {
    const page = () =>
      pageWith(`earliest: '2027-01-01'\nlatest: '2027-12-31'\n${ERRORS}`)
    const post = (day, month, year) => ({
      'arrival-day': day,
      'arrival-month': month,
      'arrival-year': year
    })

    it.each([
      ['nothing is entered', post('', '', ''), 'Enter the date'],
      ['the date does not exist', post('31', '2', '2027'), 'Enter a real date'],
      ['a part is not a number', post('a', '2', '2027'), 'Enter a real date'],
      [
        'the date is before the earliest',
        post('31', '12', '2026'),
        'Too early'
      ],
      ['the date is after the latest', post('1', '1', '2028'), 'Too late']
    ])('gives the page file message when %s', (_case, body, message) => {
      expect(validatePage(page(), body)).toEqual({ ok: false, error: message })
    })

    it('falls back to the required message for a key the page file leaves out', () => {
      const bare = pageWith(
        `latest: '2027-12-31'\nerrors:\n  required: Enter the date`
      )

      expect(validatePage(bare, post('1', '1', '2028')).error).toBe(
        'Enter the date'
      )
    })

    it('accepts a date on a bound', () => {
      expect(validatePage(page(), post('1', '1', '2027')).value).toBe(
        '2027-01-01'
      )
    })
  })

  describe('today as a bound', () => {
    it('compares against the clock', () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2027-06-15T10:00:00Z'))
      const page = pageWith(`earliest: today\n${ERRORS}`)
      const post = (day) => ({
        'arrival-day': day,
        'arrival-month': '6',
        'arrival-year': '2027'
      })

      expect(validatePage(page, post('14')).error).toBe('Too early')
      expect(validatePage(page, post('15')).value).toBe('2027-06-15')
    })

    it('is the day in London, which is a day ahead of UTC just after midnight in summer', () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2027-06-10T23:30:00Z'))
      const page = pageWith(`earliest: today\n${ERRORS}`)

      expect(
        validatePage(page, {
          'arrival-day': '11',
          'arrival-month': '6',
          'arrival-year': '2027'
        }).value
      ).toBe('2027-06-11')
    })
  })

  describe('what the loader refuses', () => {
    beforeEach(() => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
    })

    it('refuses a component that is not one of the two', () => {
      expect(() => load('component: calendar')).toThrow(
        /pages\.under-test: unknown component 'calendar'/
      )
    })

    it('refuses a bound that is not a date or today', () => {
      expect(() => load("earliest: 'soon'")).toThrow(
        /pages\.under-test: 'earliest' should be a date written YYYY-MM-DD/
      )
    })

    it('refuses an earliest date after the latest', () => {
      expect(() =>
        load("earliest: '2027-02-01'\nlatest: '2027-01-01'")
      ).toThrow(/pages\.under-test: 'earliest' is after 'latest'/)
    })

    it('loads a page with valid bounds', () => {
      expect(pageWith("earliest: '2027-01-01'\nlatest: today").latest).toBe(
        'today'
      )
    })
  })

  describe('showing a stored date', () => {
    it('writes it as the GOV.UK long date through the copy filter', () => {
      expect(
        interpolate('{{ arrival | date }}', { arrival: '2027-01-01' })
      ).toBe('1 January 2027')
    })
  })
})
