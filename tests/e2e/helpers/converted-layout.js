const { test, expect } = require('@playwright/test')
const { addressToOpen, hasJourney } = require('./journey')
const { loadJourney } = require('../../../app/lib/journey-engine')

async function expectConvertedLayout(page, path) {
  const response = await page.goto(path)

  expect(response.status()).toBe(200)
  const stylesheets = await page
    .locator('link[rel="stylesheet"]')
    .evaluateAll((links) => links.map((link) => link.href))
  expect(stylesheets.some((href) => href.includes('converted-heroku'))).toBe(
    true
  )
  expect(stylesheets.some((href) => /\/heroku\.css/.test(href))).toBe(false)
  await expect(page.locator('script[src*="/javascripts/heroku/"]')).toHaveCount(
    0
  )
}

function everyPageIsOnTheConvertedLayout(journeyIds) {
  for (const journeyId of journeyIds) {
    test.describe(`every page of ${journeyId}`, () => {
      test.skip(!hasJourney(journeyId), `${journeyId} is not present`)

      const pages = hasJourney(journeyId) ? loadJourney(journeyId).pages : []
      for (const item of pages) {
        test(`${item.id} answers on the converted layout with no lifted stylesheet or script`, async ({
          page
        }) => {
          await expectConvertedLayout(page, addressToOpen(item))
        })
      }
    })
  }
}

module.exports = { expectConvertedLayout, everyPageIsOnTheConvertedLayout }
