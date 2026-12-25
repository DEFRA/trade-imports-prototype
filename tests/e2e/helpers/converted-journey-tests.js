const { test, expect } = require('@playwright/test')
const { copyOf } = require('./journey')
const { startAddressBookAddress } = require('./address-book')
const {
  expectConvertedLayout,
  expectListsEveryLinkItMakes
} = require('./converted-layout')
const {
  addAddressFromSectionPicker,
  chooseListedAddress,
  chooseTransporterType,
  confirmDeclaration,
  enterCphNumber,
  nameTemplate,
  openCheckAnswersFromOverview,
  previewReasonOf,
  reachDogNotificationRolesAndAddresses,
  rolesAndAddressesSection,
  saveFoundAddressContact,
  statusReference,
  statusTag,
  uploadHealthCertificate
} = require('./notification-pages')
const {
  FOUND_ADDRESS_CONTACT,
  LISTED_ADDRESSES_AT_POSTCODE,
  findAddressesAtPostcode
} = require('./postcode-lookup')
const {
  cancelAmendLink,
  cancelAmendOnItsOwnPage,
  confirmAmendWithACancelAmendPage,
  firstNotificationCard,
  notificationCards,
  pressReviewActionFor
} = require('./notification-actions')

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

/**
 * Declares the tests that the header's Dashboard of the journey journeyId
 * opens its homeDashboardPageId dashboard, headed by its words, with a first
 * card captioned with the name of firstCard.notificationType and a reference
 * ending firstCard.chedType, and that the dashboard searches for searchWord,
 * with Clear search and the delete search button.
 */
function homeDashboardShowsItsWordsAndSearches(
  journeyId,
  { homeDashboardPageId, searchWord, firstCard }
) {
  const { expectOnPage, journey, pageOf } = copyOf(journeyId)
  const dashboardWords = journey.text.dashboard
  const homeDashboard = pageOf(homeDashboardPageId).path
  const searchBox = (page) =>
    page.getByRole('textbox', { name: dashboardWords.search.label })
  const deleteSearchButton = (page) =>
    page.getByRole('button', { name: dashboardWords.search.delete })
  const searchedDashboardAddress = (search) =>
    `${homeDashboard}?${new URLSearchParams({ search, sort: 'newest' })}`
  const dashboardHeaderLink = journey.header.menu.links.find(
    ({ href }) => href === homeDashboardPageId
  )
  const inProgressHeading = (page) =>
    page.locator('h3', {
      hasText: dashboardWords.sections['in-progress'].heading
    })
  const firstCardTypeName =
    journey.text.notificationTypeNames[firstCard.notificationType]

  test(`the header's Dashboard opens the journey's ${homeDashboardPageId} dashboard, headed by its words, its first card captioned ${firstCardTypeName} with a ${firstCard.chedType} reference`, async ({
    page
  }) => {
    await page.goto(pageOf('notification-type').path)

    await page
      .locator('.govuk-service-navigation__item')
      .getByRole('link', { name: dashboardHeaderLink.text })
      .click()

    await expectOnPage(page, homeDashboardPageId)
    await expect(page.locator('#dashboard-page-heading')).toHaveText(
      dashboardWords.typeHeadings[homeDashboardPageId]
    )
    await expect(page.locator('#dashboard-notifications-heading')).toHaveText(
      dashboardWords.notifications
    )
    const card = firstNotificationCard(page)
    await expect(card.locator('.govuk-caption-m')).toHaveText(firstCardTypeName)
    await expect(card.locator('h3')).toHaveText(
      new RegExp(`^GB\\.2026\\.\\d{7} - ${firstCard.chedType}$`)
    )
  })

  test(`searching the dashboard for ${searchWord} lists only the matching card under the results heading, with the count quoting the search, and Clear search returns to the tab`, async ({
    page
  }) => {
    await page.goto(homeDashboard)

    await searchBox(page).fill(searchWord)
    await page
      .getByRole('button', { name: dashboardWords.search.button, exact: true })
      .click()

    await expect(
      page.locator('h3', { hasText: dashboardWords.sections.searched.heading })
    ).toBeVisible()
    await expect(page.getByRole('status')).toContainText(
      dashboardWords.search.oneResult.replace('{search}', searchWord)
    )
    await expect(notificationCards(page)).toHaveCount(1)
    await expect(notificationCards(page)).toContainText(searchWord)

    await page.getByRole('link', { name: dashboardWords.search.clear }).click()

    await expect(inProgressHeading(page)).toBeVisible()
    await expect(searchBox(page)).toHaveValue('')
  })

  test('the delete search button is hidden with no search, shown once the search box is typed in and hidden again once it is emptied', async ({
    page
  }) => {
    await page.goto(homeDashboard)

    await expect(deleteSearchButton(page)).toBeHidden()
    await searchBox(page).fill(searchWord)
    await expect(deleteSearchButton(page)).toBeVisible()
    await searchBox(page).fill('')
    await expect(deleteSearchButton(page)).toBeHidden()
  })

  test('pressing the delete search button with no search empties the search box, hides the button and keeps focus in the box, on the same address', async ({
    page
  }) => {
    await page.goto(homeDashboard)
    await searchBox(page).fill(searchWord)

    await deleteSearchButton(page).click()

    await expect(searchBox(page)).toHaveValue('')
    await expect(searchBox(page)).toBeFocused()
    await expect(deleteSearchButton(page)).toBeHidden()
    await expect(page).toHaveURL(homeDashboard)
  })

  test('with a search in the address, the delete search button stays shown when the box is emptied and opens the Clear search address, keeping the sort', async ({
    page
  }) => {
    await page.goto(searchedDashboardAddress(searchWord))

    await expect(searchBox(page)).toHaveValue(searchWord)
    await expect(deleteSearchButton(page)).toBeVisible()
    await searchBox(page).fill('')
    await expect(deleteSearchButton(page)).toBeVisible()
    await deleteSearchButton(page).click()

    await expect(page).toHaveURL(`${homeDashboard}?sort=newest`)
    await expect(inProgressHeading(page)).toBeVisible()
  })
}

/**
 * Declares the tests that, from the review of the first live animals
 * dashboard notification of the journey journeyId, deleting returns to its
 * homeDashboardPageId dashboard with the deleted banner, Yes, amend opens the
 * review under its own heading while no answer has changed, Cancel amend opens
 * the cancel amend page, which continues or cancels the amend, and copy as
 * new opens the overview with a new CHEDA draft reference.
 */
function reviewActionsDeleteAmendAndCopyAsNew(
  journeyId,
  { homeDashboardPageId }
) {
  const copy = copyOf(journeyId)
  const { expectHeading, expectOnPage, journey, text } = copy

  test(`deleting a notification from its review returns to the ${homeDashboardPageId} dashboard with the deleted banner naming its reference`, async ({
    page
  }) => {
    const reference = await pressReviewActionFor(
      page,
      copy,
      'delete-notification'
    )

    await expectHeading(page, 'delete-notification')
    await page
      .getByRole('button', { name: journey.text.deleteConfirmation.confirm })
      .click()

    await expectOnPage(page, homeDashboardPageId)
    await expect(
      page.locator('.govuk-notification-banner--success')
    ).toContainText(
      journey.text.dashboard.deleted.replace('{reference}', reference)
    )
  })

  test('Yes, amend opens the review under its own heading while no answer has changed', async ({
    page
  }) => {
    await confirmAmendWithACancelAmendPage(page, copy)

    await expectHeading(page, 'review-notification')
  })

  test('Cancel amend opens the cancel amend page summarising the amended notification, whose No, continue amending returns to the review still amending', async ({
    page
  }) => {
    const reference = await confirmAmendWithACancelAmendPage(page, copy)

    await cancelAmendLink(page, copy).click()

    await expectHeading(page, 'cancel-amend')
    await expect(page.locator('.govuk-summary-list')).toContainText(reference)
    await page
      .getByRole('link', { name: text('cancel-amend', 'cancel') })
      .click()
    await expectOnPage(page, 'review-notification')
    await expect(statusTag(page)).toHaveText(
      journey.text.notificationStatus.amend
    )
  })

  test('cancel amend, confirmed on its own page, opens the read-only review of the notification', async ({
    page
  }) => {
    const reference = await confirmAmendWithACancelAmendPage(page, copy)

    await cancelAmendOnItsOwnPage(page, copy, reference)
  })

  test('copy as new from a review opens the overview with a new CHEDA draft reference', async ({
    page
  }) => {
    const reference = await pressReviewActionFor(page, copy, 'copy-as-new')

    await expectOnPage(page, 'notification-hub')
    await expect(statusReference(page)).toHaveText(
      new RegExp(
        `^${journey.text.notificationTypeNames['live-animals']} - GB\\.2026\\.\\d{7} - CHEDA$`
      )
    )
    await expect(statusReference(page)).not.toContainText(reference)
  })
}

/**
 * Declares the tests that, in the journey journeyId, the header's Templates
 * and Address book, from its homeDashboardPageId dashboard, open the journey's
 * own pages; that a template made from the templates list is saved, reviewed,
 * changed and deleted, each page listing every link it makes; that using a
 * saved template with no commodity opens the review of a draft whose
 * reference names the usedTemplate.notificationType and ends
 * usedTemplate.chedType; that a
 * template made from a notification is saved and listed; that an address
 * added through the postcode lookup is listed and deleted; and that Cancel on
 * a commercial transporter added from the address book returns to its
 * transporters.
 */
function templatesAndAddressBookOpenSaveUseAndDelete(
  journeyId,
  { homeDashboardPageId, usedTemplate }
) {
  const copy = copyOf(journeyId)
  const { expectHeading, expectOnPage, journey, pageOf, text } = copy
  const usedTemplateTypeName =
    journey.text.notificationTypeNames[usedTemplate.notificationType]
  const usedTemplateReference = new RegExp(
    `^${usedTemplateTypeName} - GB\\.2026\\.\\d{7} - ${usedTemplate.chedType}$`
  )
  const templatesBanner = (page) => page.getByRole('main').getByRole('alert')
  const templateCard = (page, name) =>
    page.getByRole('article', { name, exact: true })
  const headerLink = (page, href) =>
    page.locator('.govuk-service-navigation__item').getByRole('link', {
      name: journey.header.menu.links.find((link) => link.href === href).text
    })

  async function saveTemplateNamed(page, name) {
    await page.goto(pageOf('templates').path)
    await page
      .getByRole('button', { name: text('templates', 'createTemplate') })
      .click()
    await expectOnPage(page, 'create-template')
    await nameTemplate(page, copy, name)
    await expectOnPage(page, 'origin-of-the-import')
    await page.goto(pageOf('notification-hub').path)
    await page
      .getByRole('button', {
        name: text('notification-hub', 'template').review
      })
      .click()
    await expectOnPage(page, 'review-notification')
    await page
      .getByRole('button', {
        name: text('review-notification', 'template').save
      })
      .click()
    await expectOnPage(page, 'templates')
  }

  test(`the header's Templates and Address book, from the ${homeDashboardPageId} dashboard, open the journey's own templates and address book`, async ({
    page
  }) => {
    await page.goto(pageOf(homeDashboardPageId).path)

    await headerLink(page, 'templates').click()
    await expectOnPage(page, 'templates')
    await expect(page.getByRole('main')).toContainText(
      text('templates', 'noTemplates')
    )
    await headerLink(page, 'address-book').click()
    await expectOnPage(page, 'address-book')
  })

  test('a template made from the templates list asks no notification type, is listed under the saved banner, and its review, delete and change pages list every link they make', async ({
    page
  }) => {
    const name = 'Made from the templates list'
    await saveTemplateNamed(page, name)

    await expect(templatesBanner(page)).toContainText(
      text('templates', 'saved').replace('{name}', name)
    )
    await expect(templateCard(page, name)).toBeVisible()
    await templateCard(page, name)
      .getByRole('link', { name: text('templates', 'reviewTemplate') })
      .click()
    await expect(page).toHaveURL(
      new RegExp(`${pageOf('view-template').path}\\?`)
    )
    await expectListsEveryLinkItMakes(page, journey, 'view-template')
    const viewTemplateAddress = page.url()
    await expectConvertedLayout(page, viewTemplateAddress)
    await page
      .getByRole('link', { name: text('view-template', 'change') })
      .first()
      .click()
    await expectOnPage(page, 'origin-of-the-import')
    await expectListsEveryLinkItMakes(page, journey, 'origin-of-the-import')
    await expectConvertedLayout(page, page.url())
    await page.goto(viewTemplateAddress)
    await page
      .getByRole('button', { name: text('view-template', 'delete') })
      .click()
    await expect(page).toHaveURL(
      new RegExp(`${pageOf('delete-template').path}\\?`)
    )
    await expectListsEveryLinkItMakes(page, journey, 'delete-template')
    await expectConvertedLayout(page, page.url())
    await page
      .getByRole('button', { name: journey.text.deleteConfirmation.confirm })
      .click()

    await expectOnPage(page, 'templates')
    await expect(templatesBanner(page)).toContainText(
      text('templates', 'deleted').replace('{name}', name)
    )
    await expect(templateCard(page, name)).toHaveCount(0)
  })

  test(`using a saved template with no commodity opens the review of a draft with a new ${usedTemplateTypeName.toLowerCase()} ${usedTemplate.chedType} reference`, async ({
    page
  }) => {
    const name = 'Template to use'
    await saveTemplateNamed(page, name)

    await templateCard(page, name)
      .getByRole('link', { name: text('templates', 'useTemplate') })
      .click()

    await expectOnPage(page, 'review-notification')
    await expectConvertedLayout(page, page.url())
    await expect(statusTag(page)).toHaveText(
      journey.text.notificationStatus.draft
    )
    await expect(statusReference(page)).toHaveText(usedTemplateReference)
  })

  test('a template made from a notification is named, saved from its review and listed on the templates', async ({
    page
  }) => {
    const name = 'Made from a notification'
    await pressReviewActionFor(page, copy, 'make-template')
    await expectOnPage(page, 'create-template')

    await page.getByRole('textbox').fill(name)
    await page
      .getByRole('button', {
        name: text('create-template', 'continueFromNotification')
      })
      .click()
    await expectOnPage(page, 'review-notification')
    await page
      .getByRole('button', {
        name: text('review-notification', 'template').save
      })
      .click()

    await expectOnPage(page, 'templates')
    await expect(templateCard(page, name)).toBeVisible()
  })

  test('an address added to the address book through the postcode lookup is listed under the added banner, and deleted from its view', async ({
    page
  }) => {
    const [chosenAddress] = LISTED_ADDRESSES_AT_POSTCODE
    const details = text('address-book-lookup', 'foundAddressFields')
    const { name, email, phone } = FOUND_ADDRESS_CONTACT
    const addressBookBanner = text('address-book', 'banner')
    await startAddressBookAddress(page, copy, 'branch')
    await findAddressesAtPostcode(page, pageOf('find-address').content.text)
    await chooseListedAddress(page, copy, chosenAddress)
    await expectHeading(page, 'address-book-lookup')
    await page.getByLabel(details.nameOrOrganisation).fill(name)
    await page.getByLabel(details.email).fill(email)
    await page.getByLabel(details.phone).fill(phone)
    await page
      .getByLabel(text('address-book-lookup', 'uses').options['branch-address'])
      .check()
    await page
      .getByRole('button', { name: text('address-book-lookup', 'save').add })
      .click()

    await expectHeading(page, 'address-book')
    await expect(page.locator('.govuk-notification-banner')).toContainText(
      addressBookBanner.added.replace('{name}', name)
    )
    await page
      .getByRole('row')
      .filter({ has: page.getByRole('cell', { name, exact: true }) })
      .getByRole('link')
      .click()
    await expect(page).toHaveURL(
      new RegExp(`${pageOf('address-book-view').path}\\?`)
    )
    await page
      .getByRole('button', { name: text('address-book-view', 'delete') })
      .click()
    await expect(page).toHaveURL(
      new RegExp(`${pageOf('delete-address').path}\\?`)
    )
    await page
      .getByRole('button', { name: text('delete-address', 'confirm') })
      .click()

    await expectHeading(page, 'address-book')
    await expect(page.getByRole('cell', { name, exact: true })).toHaveCount(0)
  })

  test('adding a commercial transporter from the address book returns to its transporters on cancel', async ({
    page
  }) => {
    const addWords = pageOf('transporter-add-commercial').content.text
    await startAddressBookAddress(page, copy, 'transporter')
    await expectOnPage(page, 'transporter-add')
    await chooseTransporterType(page, copy, 'commercial')
    await expectHeading(page, 'transporter-add-commercial')

    await page
      .getByRole('button', { name: addWords.cancelToAddressBook })
      .click()

    await expectOnPage(page, 'address-book', 'category=transporter')
  })
}

module.exports = {
  consigneeAddedThroughFindAddressShowsOnRolesAndAddresses,
  cphNumberShowsOnRolesAndAddresses,
  dogNotificationOpensPermanentAddress,
  homeDashboardShowsItsWordsAndSearches,
  overviewSubmitsToTheSubmittedPage,
  overviewReturnsToItsDeclaredDashboard,
  reviewActionsDeleteAmendAndCopyAsNew,
  templatesAndAddressBookOpenSaveUseAndDelete
}
