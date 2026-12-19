const { test, expect } = require('@playwright/test')
const { getJourneys } = require('../../app/config/shared/journeys')
const { loadJourney } = require('../../app/lib/journey-engine')
const { copyOf } = require('./helpers/journey')

const SUBMITTING_TYPES = [
  'radios',
  'checkboxes',
  'input',
  'textarea',
  'select',
  'form'
]

// The first page of the journey that a blank submit refuses, reached with no
// answers given
function questionToLeaveBlank(journeyId) {
  const journey = loadJourney(journeyId)
  return journey.pages.find(
    (page) =>
      SUBMITTING_TYPES.includes(page.type) &&
      ((page.content.errors && page.content.errors.required) ||
        (page.content.fields || []).some(
          (field) => field.errors && field.errors.required
        )) &&
      !page.shared
  )
}

// A guarded question is reached through the journey's first page, which
// signs the visitor in
async function signInIfGuarded(page, copy, question) {
  if (!question.guard) {
    return
  }
  await page.goto(copy.pageOf(copy.journey.start).path)
  await copy.submit(page, copy.journey.start)
}

test.describe('blank submit', () => {
  for (const { id: journeyId } of getJourneys().filter(
    (item) => item.source === 'content' && !item.error
  )) {
    const question = questionToLeaveBlank(journeyId)

    test.describe(journeyId, () => {
      test.skip(!question, `${journeyId} has no question to leave blank`)

      test('shows the page error', async ({ page }) => {
        const copy = copyOf(journeyId)
        await signInIfGuarded(page, copy, question)
        await page.goto(question.path)
        await copy.submit(page, question.id)

        await expect(page.locator('.govuk-error-summary')).toBeVisible()
      })

      test('moves on with no error once errors are switched off', async ({
        page
      }) => {
        const copy = copyOf(journeyId)
        await signInIfGuarded(page, copy, question)
        await page.goto(`${question.path}?errors=false`)
        await copy.submit(page, question.id)

        await expect(page.locator('.govuk-error-summary')).toHaveCount(0)
        await expect(page).not.toHaveURL(new RegExp(`${question.path}$`))
      })

      test('shows the page error again once errors are switched back on', async ({
        page
      }) => {
        const copy = copyOf(journeyId)
        await signInIfGuarded(page, copy, question)
        await page.goto(`${question.path}?errors=false`)
        await page.goto(`${question.path}?errors=true`)
        await copy.submit(page, question.id)

        await expect(page.locator('.govuk-error-summary')).toBeVisible()
      })
    })
  }
})
