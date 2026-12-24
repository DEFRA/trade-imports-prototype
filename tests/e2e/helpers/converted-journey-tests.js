const { test, expect } = require('@playwright/test')
const { copyOf } = require('./journey')
const {
  addAddressFromSectionPicker,
  chooseListedAddress,
  confirmDeclaration,
  enterCphNumber,
  openCheckAnswersFromOverview,
  previewReasonOf,
  reachDogNotificationRolesAndAddresses,
  rolesAndAddressesSection,
  saveFoundAddressContact,
  uploadHealthCertificate
} = require('./notification-pages')
const {
  FOUND_ADDRESS_CONTACT,
  LISTED_ADDRESSES_AT_POSTCODE,
  findAddressesAtPostcode
} = require('./postcode-lookup')

/**
 * Declares the test that a consignee added through find address in the
 * journey journeyId lists the addresses at the postcode, opens the add
 * address page for a consignee and shows on roles and addresses.
 */
function consigneeAddedThroughFindAddressShowsOnRolesAndAddresses(journeyId) {
  const copy = copyOf(journeyId)
  const { expectHeading, expectOnPage, pageOf, text } = copy

  test('a consignee added through find address lists the addresses at the postcode, opens the add address page for a consignee and shows on roles and addresses', async ({
    page
  }) => {
    const [chosenAddress] = LISTED_ADDRESSES_AT_POSTCODE
    await addAddressFromSectionPicker(page, copy, 'consignee')
    await expectOnPage(page, 'find-address', 'section=consignee')

    await findAddressesAtPostcode(page, pageOf('find-address').content.text)

    await expectHeading(page, 'find-address-select')
    await expect(
      page
        .getByLabel(text('find-address-select', 'selectLabel'))
        .locator('option')
    ).toHaveText([
      text('find-address-select', 'addressCount').many.replace(
        '{count}',
        String(LISTED_ADDRESSES_AT_POSTCODE.length)
      ),
      ...LISTED_ADDRESSES_AT_POSTCODE
    ])
    await chooseListedAddress(page, copy, chosenAddress)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      text('consignment-add-address', 'headings').consignee
    )
    await saveFoundAddressContact(page, copy, FOUND_ADDRESS_CONTACT)
    await expectOnPage(page, 'roles-and-addresses')
    await expect(
      rolesAndAddressesSection(page, copy, 'consignee')
    ).toContainText(FOUND_ADDRESS_CONTACT.name)
  })
}

/**
 * Declares the test that a CPH number saved on its page in the journey
 * journeyId shows in the CPH section of roles and addresses.
 */
function cphNumberShowsOnRolesAndAddresses(journeyId) {
  const copy = copyOf(journeyId)

  test('a CPH number saved on its page shows in the CPH section of roles and addresses', async ({
    page
  }) => {
    await enterCphNumber(page, copy, {
      county: '12',
      parish: '345',
      holding: '6789'
    })

    await copy.expectOnPage(page, 'roles-and-addresses')
    await expect(rolesAndAddressesSection(page, copy, 'cph')).toContainText(
      '12/345/6789'
    )
  })
}

/**
 * Declares the test that roles and addresses of a dog notification in the
 * journey journeyId opens the permanent address page with its question.
 */
function dogNotificationOpensPermanentAddress(journeyId) {
  const copy = copyOf(journeyId)
  const { expectHeading, expectOnPage, sampleAnswer, text } = copy

  test('roles and addresses of a dog notification opens the permanent address page with its question', async ({
    page
  }) => {
    await reachDogNotificationRolesAndAddresses(page, copy, {
      reason: previewReasonOf(sampleAnswer)
    })

    await page
      .getByRole('link', {
        name: text('roles-and-addresses', 'sections')['permanent-address']
          .addLink
      })
      .click()

    await expectOnPage(page, 'permanent-address-animals')
    await expectHeading(page, 'permanent-address-animals')
    await expect(
      page.getByText(text('permanent-address-animals', 'question'))
    ).toBeVisible()
  })
}

/**
 * Declares, under title, the test that a notification of the journey
 * journeyId taken to the additional animal details by
 * reachAdditionalAnimalDetails, with a health certificate uploaded, opens
 * check answers from its overview and submits from the declaration to the
 * submitted page, whose Create a new notification opens the notification
 * type page.
 */
function overviewSubmitsToTheSubmittedPage(
  journeyId,
  { title, reachAdditionalAnimalDetails }
) {
  const copy = copyOf(journeyId)
  const { expectHeading, expectOnPage, pageOf } = copy

  test(title, async ({ page }) => {
    const submittedWords = pageOf('notification-submitted').content.text
    await reachAdditionalAnimalDetails(page)
    await uploadHealthCertificate(page, copy, 'DOC-001')

    await openCheckAnswersFromOverview(page, copy)
    await expectOnPage(page, 'review-notification')
    await expectHeading(page, 'review-notification')
    await confirmDeclaration(page, copy)
    await expectOnPage(page, 'notification-submitted')
    await expectHeading(page, 'notification-submitted')
    await expect(
      page.locator('.app-notification-submitted-page__section-heading')
    ).toHaveText([
      submittedWords.transporting.heading,
      submittedWords.amend.heading,
      submittedWords.help.heading
    ])
    await page
      .getByRole('link', { name: submittedWords.amend.newNotification })
      .click()

    await expectOnPage(page, 'notification-type')
    await expectHeading(page, 'notification-type')
  })
}

function addressOfLinkTarget(pageOf, goto) {
  return goto.startsWith('/') ? goto : pageOf(goto).path
}

/**
 * Declares the test that Return to dashboard on the overview of the journey
 * journeyId opens the Dashboard address the overview declares.
 */
function overviewReturnsToItsDeclaredDashboard(journeyId) {
  const { pageOf, text } = copyOf(journeyId)

  test('Return to dashboard on the overview opens the Dashboard address the overview declares', async ({
    page
  }) => {
    const dashboardLink = pageOf('notification-hub').links.find(
      (link) => link.text === 'Dashboard'
    )
    const dashboardAddress = addressOfLinkTarget(pageOf, dashboardLink.goto)
    await page.goto(pageOf('notification-hub').path)

    await page
      .getByRole('button', {
        name: text('notification-hub', 'returnToDashboard')
      })
      .click()

    await expect(page).toHaveURL(dashboardAddress)
  })
}

module.exports = {
  consigneeAddedThroughFindAddressShowsOnRolesAndAddresses,
  cphNumberShowsOnRolesAndAddresses,
  dogNotificationOpensPermanentAddress,
  overviewSubmitsToTheSubmittedPage,
  overviewReturnsToItsDeclaredDashboard
}
