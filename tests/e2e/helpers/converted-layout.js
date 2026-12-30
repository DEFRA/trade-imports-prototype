const { test, expect } = require('@playwright/test')
const { addressToOpen, hasJourney } = require('./journey')
const { expectServiceNameOpensAPage } = require('./header')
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
}

function everyPageIsOnTheConvertedLayout(journeyIds) {
  for (const journeyId of journeyIds) {
    test.describe(`every page of ${journeyId}`, () => {
      test.skip(!hasJourney(journeyId), `${journeyId} is not present`)

      test(`the header's service name on ${journeyId} opens a page`, async ({
        page
      }) => {
        const journey = loadJourney(journeyId)

        await expectServiceNameOpensAPage(
          page,
          addressToOpen(journey.byId.get(journey.start))
        )
      })

      const pages = hasJourney(journeyId) ? loadJourney(journeyId).pages : []
      for (const item of pages) {
        test(`${item.id} answers on the converted layout with the converted stylesheet`, async ({
          page
        }) => {
          await expectConvertedLayout(page, addressToOpen(item))
        })
      }
    })
  }
}

function addressMatches(listedAddress, address) {
  const listedSegments = listedAddress.split('/')
  const segments = address.split('/')
  return (
    listedSegments.length === segments.length &&
    listedSegments.every(
      (segment, index) => segment.startsWith(':') || segment === segments[index]
    )
  )
}

const hrefsIn = (page, selector) =>
  page
    .locator(selector)
    .evaluateAll((anchors) =>
      anchors.map((anchor) => anchor.getAttribute('href'))
    )

async function expectListsEveryJourneyPageItLinksTo(page, journey, item) {
  const linkedPages = (await hrefsIn(page, 'main a[href]'))
    .filter((href) => href.startsWith(`${journey.basePath}/`))
    .map((href) => href.slice(journey.basePath.length + 1).split(/[?#/]/)[0])
    .filter((id) => id !== item.id && journey.byId.has(id))
  const listed = item.links.map((link) => link.goto)

  expect(
    [...new Set(linkedPages)].filter((id) => !listed.includes(id))
  ).toEqual([])
}

async function expectListsEveryOutsideAddressItLinksTo(page, journey, item) {
  const outsideAddresses = (await hrefsIn(page, 'main a[href^="/"]'))
    .filter((href) => !href.startsWith(`${journey.basePath}/`))
    .map((href) => href.split(/[?#]/)[0])
  const listed = item.links.map((link) => link.goto)

  expect(
    [...new Set(outsideAddresses)].filter(
      (address) => !listed.some((goto) => addressMatches(goto, address))
    )
  ).toEqual([])
}

async function expectListsEveryLinkItMakes(page, journey, pageId) {
  const item = journey.byId.get(pageId)
  await expectListsEveryJourneyPageItLinksTo(page, journey, item)
  await expectListsEveryOutsideAddressItLinksTo(page, journey, item)
}

module.exports = {
  expectConvertedLayout,
  everyPageIsOnTheConvertedLayout,
  expectListsEveryJourneyPageItLinksTo,
  expectListsEveryOutsideAddressItLinksTo,
  expectListsEveryLinkItMakes
}
