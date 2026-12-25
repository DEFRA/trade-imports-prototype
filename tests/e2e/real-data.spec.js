const { test, expect } = require('@playwright/test')
const { copyOf, hasJourney } = require('./helpers/journey')
const { rowsUnderCommodityHeader } = require('./helpers/commodity-picker')
const {
  latestHerokuBasePath,
  newestAnimalsSnapshot
} = require('./helpers/heroku')
const liveAnimalCommodities = require('../../app/lib/heroku/lifted/data/commodities')

const journeyId = 'sign-in-to-dashboard'
const present = hasJourney(journeyId)
const { base, expectHeading } = present ? copyOf(journeyId) : {}

const ADDRESS_BOOK_PAGE_SIZE = 8
const ORIGIN_AND_CONSIGNOR_ROLES = ['CONSIGNOR', 'PLACE_OF_ORIGIN']
const COMMODITY_CODE = '0102'

const collapsed = (text) => text.replace(/\s+/g, ' ').trim()

const namesInFirstColumn = async (page, rowSelector) =>
  (await page.locator(`${rowSelector} td:nth-child(1)`).allInnerTexts()).map(
    collapsed
  )

test.describe('pages read the newest animals snapshot data', () => {
  test('the address book lists the newest snapshot origin and consignor records, eight to a page, in book order', async ({
    page
  }) => {
    test.skip(!present, `the ${journeyId} journey has been removed`)
    const expectedNames = newestAnimalsSnapshot
      .addressBook()
      .filter((record) =>
        record.roles.some((role) => ORIGIN_AND_CONSIGNOR_ROLES.includes(role))
      )
      .map((record) => collapsed(record.name))

    await page.goto(`${base}/address-book`)
    await expectHeading(page, 'address-book')
    const firstPage = await namesInFirstColumn(page, '[data-address-row]')
    const firstPageUrl = page.url()
    await page.locator('.govuk-pagination__next a').click()
    await page.waitForURL((url) => url.href !== firstPageUrl)
    const secondPage = await namesInFirstColumn(page, '[data-address-row]')

    expect(firstPage).toEqual(expectedNames.slice(0, ADDRESS_BOOK_PAGE_SIZE))
    expect(secondPage).toEqual(expectedNames.slice(ADDRESS_BOOK_PAGE_SIZE))
  })

  test('the transporter page lists exactly the newest snapshot transporters', async ({
    page
  }) => {
    await page.goto(`${latestHerokuBasePath()}/transporter?change=1`)

    const listed = (
      await page
        .locator('[data-transporter-row] td:nth-child(2)')
        .allInnerTexts()
    ).map(collapsed)

    expect(listed).toEqual(
      newestAnimalsSnapshot
        .transporters()
        .map((transporter) => transporter.name)
    )
  })

  test('the origin country picker offers the newest snapshot origin countries and subdivisions as the frontend labels them', async ({
    page
  }) => {
    await page.goto(`${latestHerokuBasePath()}/origin-of-the-import`)

    const offered = JSON.parse(
      await page.locator('.app-country-search__data').textContent()
    ).map((country) => country.label)

    expect(offered).toEqual(newestAnimalsSnapshot.originCountryNames())
  })

  test('the commodity picker lists each species the newest snapshot holds for a group under its commodity as common name and Latin name', async ({
    page
  }) => {
    const herokuBase = latestHerokuBasePath()
    const commodity = liveAnimalCommodities.find(
      (candidate) => candidate.code === COMMODITY_CODE
    )
    const expectedRows = newestAnimalsSnapshot
      .commodityGroup(COMMODITY_CODE)
      .species.map((species) => `${species.commonName} (${species.latinName})`)

    await page.goto(`${herokuBase}/notification-type`)
    await page.request.post(`${herokuBase}/notification-type`, {
      form: { notificationType: 'live-animals' }
    })
    await page.goto(`${herokuBase}/what-are-you-importing`)
    await page
      .locator('#commodity-search')
      .pressSequentially(commodity.name.toLowerCase())
    const rowsUnderCommodity = await rowsUnderCommodityHeader(
      page,
      `${commodity.name} (${commodity.code})`
    )

    expect([...rowsUnderCommodity].sort()).toEqual([...expectedRows].sort())
  })
})
