const { test, expect } = require('@playwright/test')
const { copyOf } = require('./helpers/journey')
const {
  everyPageIsOnTheConvertedLayout
} = require('./helpers/converted-layout')
const {
  addedTransportersReturnToTheTransporterChosen,
  cattleNotificationFromTheOriginToTheTransporter,
  declaredLinkAddressOf,
  headerShowsTheServiceNameAndMenuItems,
  startOpensTheOriginAsADraftWithItsReference
} = require('./helpers/converted-journey-tests')
const {
  chooseTransporterType,
  openAddTransporterFromTransporter
} = require('./helpers/notification-pages')

const {
  CHED_REFERENCE_FORMAT
} = require('../../app/lib/converted-heroku/draft-reference')

const JOURNEY_ID = 'live-animals-research-round-1'
const copy = copyOf(JOURNEY_ID)
const { pageOf, textOf } = copy

everyPageIsOnTheConvertedLayout([JOURNEY_ID])

test.describe(`the ${JOURNEY_ID} journey`, () => {
  headerShowsTheServiceNameAndMenuItems(JOURNEY_ID)

  startOpensTheOriginAsADraftWithItsReference(JOURNEY_ID, {
    referenceName: 'CHEDA',
    referenceFormat: CHED_REFERENCE_FORMAT,
    referenceEnding: / - CHEDA$/
  })

  test('Cancel on the add private transporter page opens the Dashboard address the page declares', async ({
    page
  }) => {
    await page.goto(`${copy.base}/start`)
    await openAddTransporterFromTransporter(page, copy)
    await chooseTransporterType(page, copy, 'private')

    await page
      .getByRole('button', { name: textOf('transporter-add-private').cancel })
      .click()

    await expect(page).toHaveURL(
      declaredLinkAddressOf(copy, 'transporter-add-private', 'Dashboard')
    )
  })

  test('Save and return on what are you importing opens the Notification overview address the page declares', async ({
    page
  }) => {
    await page.goto(`${copy.base}/start`)
    await page.goto(pageOf('what-are-you-importing').path)

    await page
      .getByRole('button', {
        name: textOf('what-are-you-importing').saveAndReturn
      })
      .click()

    await expect(page).toHaveURL(
      declaredLinkAddressOf(
        copy,
        'what-are-you-importing',
        'Notification overview'
      )
    )
  })
})

test.describe('a cattle notification from the origin of the import to the transporter', () => {
  cattleNotificationFromTheOriginToTheTransporter(JOURNEY_ID)
})

test.describe('adding a transporter', () => {
  addedTransportersReturnToTheTransporterChosen(JOURNEY_ID)
})
