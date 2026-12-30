import { describe, expect, it } from 'vitest'

const { getJourneyIds, loadJourney } = require('./loader')

const formPagesWithPreviewAnswers = getJourneyIds()
  .map((journeyId) => loadJourney(journeyId))
  .flatMap((journey) =>
    journey.pages
      .filter(
        (page) =>
          page.type === 'form' &&
          page.sessionKey &&
          journey.preview?.data?.[page.sessionKey] !== undefined &&
          !Array.isArray(journey.preview.data[page.sessionKey])
      )
      .map((page) => [
        `${journey.id} ${page.id}`,
        journey.preview.data[page.sessionKey],
        page.content.fields.map(({ key }) => key)
      ])
  )

describe('the journey preview answers of a form page', () => {
  it('include the sign-in-to-dashboard Defra account form pages', () => {
    expect(formPagesWithPreviewAnswers.map(([name]) => name)).toEqual(
      expect.arrayContaining([
        'sign-in-to-dashboard defra-name',
        'sign-in-to-dashboard defra-postcode',
        'sign-in-to-dashboard defra-crn'
      ])
    )
  })

  it.each(formPagesWithPreviewAnswers)(
    'in %s are kept by field, as the page saves them',
    (name, answers, fieldKeys) => {
      expect(typeof answers).toBe('object')
      expect(Object.keys(answers)).toEqual(
        expect.arrayContaining(
          fieldKeys.filter((key) => answers[key] !== undefined)
        )
      )
      expect(fieldKeys.some((key) => answers[key] !== undefined)).toBe(true)
    }
  )
})
