const { test, expect } = require('@playwright/test')
const { copyOf, hasJourney } = require('./helpers/journey')
const {
  everyPageIsOnTheConvertedLayout
} = require('./helpers/converted-layout')
const { fillTransporterAddress } = require('./helpers/transporter-address')
const northernIrelandTransporters = require('../../app/data/converted-heroku/transporters-northern-ireland.json')
const greatBritainTransporters = require('../../app/data/converted-heroku/transporters-great-britain.json')
const transporterContactDetails = require('../../app/data/converted-heroku/transporter-contact-details.json')

const journeyId = 'import-notification'
const present = hasJourney(journeyId)
const { base, expectHeading, expectOnPage, journey, pageOf, text } = present
  ? copyOf(journeyId)
  : {}

const PRIVATE_TRANSPORTER_NAME =
  transporterContactDetails['aberdeen-livestock'].name

const typeListHeading = (transporterType) =>
  text('transporter', 'typeLists')[transporterType].heading

const successBanner = (page) =>
  page.locator('.govuk-notification-banner--success')

const backLink = (page) => page.getByRole('link', { name: 'Back' })

const transporterRow = (page, name) =>
  page.getByRole('row').filter({ hasText: name })

async function openPrivateTransporters(page) {
  await page.goto(`${base}/transporter?transporter-design=new`)
  await page.goto(`${base}/transporter?type=private`)
}

async function openCommercialTransporters(page) {
  await page.goto(`${base}/transporter?transporter-design=new`)
  await page
    .getByLabel(
      text('transporter-type', 'options').find(
        ({ value }) => value === 'commercial'
      ).text
    )
    .check()
  await page
    .getByRole('button', { name: text('transporter-type', 'continue') })
    .click()
}

everyPageIsOnTheConvertedLayout([journeyId])

test.describe('import notification', () => {
  test.skip(!present, `the ${journeyId} journey has been removed`)

  test('the header shows the dashboard, templates, address book and account items', async ({
    page
  }) => {
    await page.goto(`${base}/create-notification`)

    await expect(page.locator('.govuk-service-navigation__item')).toHaveText(
      journey.header.menu.links.map((link) => link.text)
    )
  })

  test('choosing live animals on the notification type page opens the origin page', async ({
    page
  }) => {
    await page.goto(`${base}/create-notification`)
    const liveAnimals = text('notification-type', 'options').find(
      ({ value }) => value === 'live-animals'
    )

    await page.getByLabel(liveAnimals.text).check()
    await page
      .getByRole('button', { name: text('notification-type', 'continue') })
      .click()

    await expectOnPage(page, 'origin-of-the-import')
    await expectHeading(page, 'origin-of-the-import')
  })

  test("live animals type and origin lead on, the review's origin Change link opens the origin page, and the declaration submits to the submitted page", async ({
    page
  }) => {
    const countryOfOrigin = 'France'
    const origin = text('origin-of-the-import', 'country')
    const reviewOrigin = text('review-notification', 'origin')
    await page.goto(`${base}/create-notification`)
    await page
      .getByLabel(
        text('notification-type', 'options').find(
          ({ value }) => value === 'live-animals'
        ).text
      )
      .check()
    await page
      .getByRole('button', { name: text('notification-type', 'continue') })
      .click()
    await expectOnPage(page, 'origin-of-the-import')
    await page.waitForLoadState()
    await page
      .getByRole('searchbox', { name: origin.searchPlaceholder })
      .fill(countryOfOrigin)
    await page
      .getByRole('button', { name: countryOfOrigin, exact: true })
      .click()
    await page
      .getByRole('radio', {
        name: text('origin-of-the-import', 'regionOfOrigin').no,
        exact: true
      })
      .check()
    await page
      .getByRole('button', { name: text('origin-of-the-import', 'continue') })
      .click()
    await expectOnPage(page, 'what-are-you-importing')

    await page.goto(pageOf('review-notification').path)
    await expectHeading(page, 'review-notification')
    await page
      .locator('.app-review-card')
      .filter({
        has: page.getByRole('heading', {
          name: reviewOrigin.title,
          exact: true
        })
      })
      .getByRole('link', {
        name: text('review-notification', 'cardText').change
      })
      .click()
    await expect
      .poll(() => new URL(page.url()).pathname)
      .toBe(pageOf('origin-of-the-import').path)
    await expectHeading(page, 'origin-of-the-import')

    await page.goto(pageOf('declaration').path)
    await page.getByRole('checkbox').check()
    await page
      .getByRole('button', { name: text('declaration', 'continue') })
      .click()
    await expectOnPage(page, 'notification-submitted')
    await expectHeading(page, 'notification-submitted')
  })

  test('the transporter page without the transporter type pages goes back to the notification overview', async ({
    page
  }) => {
    await page.goto(`${base}/transporter`)

    await expect(backLink(page)).toHaveAttribute(
      'href',
      pageOf('notification-hub').path
    )
  })

  test.describe('the transporter type pages', () => {
    test('the type question goes back to the notification overview', async ({
      page
    }) => {
      await page.goto(`${base}/transporter?transporter-design=new`)

      await expectOnPage(page, 'transporter-type')
      await expect(backLink(page)).toHaveAttribute(
        'href',
        pageOf('notification-hub').path
      )
    })

    test('switching them on asks the type, whose commercial answer lists every Northern Ireland transporter with its phone line and goes back to the type', async ({
      page
    }) => {
      await openCommercialTransporters(page)

      await expectOnPage(page, 'transporter', 'type=commercial')
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        typeListHeading('commercial')
      )
      for (const northernIreland of northernIrelandTransporters) {
        await expect(transporterRow(page, northernIreland.name)).toContainText(
          northernIreland.details.phone
        )
      }

      await backLink(page).click()
      await expectOnPage(page, 'transporter-type')
    })

    test('a search on the commercial list shows the matching transporter and hides one that does not match', async ({
      page
    }) => {
      const [northernIreland] = northernIrelandTransporters
      const [greatBritain] = greatBritainTransporters.transporters
      await openCommercialTransporters(page)

      await page
        .getByRole('searchbox', { name: text('transporter', 'search').label })
        .fill(northernIreland.name)

      await expect(transporterRow(page, northernIreland.name)).toBeVisible()
      await expect(transporterRow(page, greatBritain.name)).toBeHidden()
    })

    test('adding a Northern Ireland transporter with a BT postcode shows it as the chosen transporter with the added banner', async ({
      page
    }) => {
      const transporterName = 'Lough Neagh Haulage'
      const bannerName = 'Lough neagh haulage'
      const addWords = pageOf('transporter-add-commercial').content.text
      const { fields } = addWords
      await openCommercialTransporters(page)
      await page
        .getByRole('button', {
          name: text('transporter', 'typeLists').commercial.addTransporter
        })
        .click()

      await page.getByLabel(fields.authorisationNumber).fill('UK/NI/T1/0001')
      await page.getByRole('button', { name: fields.continue }).click()
      await page.getByRole('button', { name: fields.enterManually }).click()
      await fillTransporterAddress(page, fields, {
        nameOrOrganisation: transporterName,
        addressLine1: '3 Shore Road',
        townOrCity: 'Antrim',
        postcode: 'BT41 4PU',
        email: 'lough@example.com',
        phone: '028 9000 0001'
      })
      await page.getByRole('button', { name: addWords.continue }).click()

      await expectOnPage(page, 'transporter')
      await expect(successBanner(page)).toContainText(
        text('transporter', 'addedBanner').replace('{name}', bannerName)
      )
      await expect(
        page.locator('.app-transporter-page__selected')
      ).toContainText(transporterName)
    })

    test('no type on the type question is refused with its page file error', async ({
      page
    }) => {
      await page.goto(`${base}/transporter?transporter-design=new`)

      await page
        .getByRole('button', { name: text('transporter-type', 'continue') })
        .click()

      await expect(page.locator('.govuk-error-summary')).toContainText(
        text('transporter-type', 'errors').transporterType
      )
    })

    test('changing a private transporter returns to the private list with its updated banner', async ({
      page
    }) => {
      const changedName = 'Fiona Ross'
      await openPrivateTransporters(page)

      await page
        .getByRole('link', {
          name: `${text('transporter', 'typeListTable').change} ${PRIVATE_TRANSPORTER_NAME}`
        })
        .click()
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        text('change-transporter', 'byType').private.heading
      )
      await page
        .getByLabel(text('change-transporter', 'byType').private.nameLabel, {
          exact: true
        })
        .fill(changedName)
      await page
        .getByRole('button', { name: text('change-transporter', 'save') })
        .click()

      await expectOnPage(page, 'transporter', 'type=private')
      await expect(successBanner(page)).toContainText(
        text('transporter', 'updatedBanner').replace('{name}', changedName)
      )
    })

    test('deleting a private transporter returns to the private list with its deleted banner', async ({
      page
    }) => {
      await openPrivateTransporters(page)

      await page
        .getByRole('link', {
          name: `${text('transporter', 'typeListTable').delete} ${PRIVATE_TRANSPORTER_NAME}`
        })
        .click()
      await expectHeading(page, 'delete-transporter')
      await page
        .getByRole('button', { name: text('delete-transporter', 'delete') })
        .click()

      await expectOnPage(page, 'transporter', 'type=private')
      await expect(successBanner(page)).toContainText(
        text('transporter', 'deletedBanner').replace(
          '{name}',
          PRIVATE_TRANSPORTER_NAME
        )
      )
    })
  })
})
