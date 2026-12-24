const { test, expect } = require('@playwright/test')
const { copyOf, optionText } = require('./helpers/journey')
const { journeyCard } = require('./helpers/journey-card')
const {
  everyPageIsOnTheConvertedLayout,
  expectConvertedLayout,
  expectListsEveryLinkItMakes
} = require('./helpers/converted-layout')
const {
  answerOrigin,
  answerWhatAreYouImporting,
  chooseNotificationType,
  nameTemplate,
  statusReference,
  statusTag
} = require('./helpers/notification-pages')
const { uploadDocument } = require('./helpers/file-upload')
const {
  cancelAmendLink,
  cancelAmendOnItsOwnPage,
  confirmAmendWithACancelAmendPage,
  firstNotificationCard,
  notificationCards,
  pressReviewActionFor
} = require('./helpers/notification-actions')
const {
  FOUND_ADDRESS_CONTACT,
  LISTED_ADDRESSES_AT_POSTCODE,
  chooseFoundAddress,
  findAddressesAtPostcode
} = require('./helpers/postcode-lookup')
const { startAddressBookAddress } = require('./helpers/address-book')
const { chooseSearchResult } = require('./helpers/search-results')
const {
  readHerokuOnlyData
} = require('../../app/lib/converted-heroku/heroku-only-data')
const {
  readConversionRecord
} = require('../../app/lib/heroku/conversion-check')
const {
  sentenceCasedName
} = require('../../app/lib/converted-heroku/success-banner')

const journeyId = 'live-animals-research-round-2'
const copy = copyOf(journeyId)
const {
  base,
  expectHeading,
  expectOnPage,
  journey,
  pageOf,
  pageSampleAnswer,
  sampleAnswer,
  text
} = copy
const importNotification = copyOf('import-notification')

const germinalWalkAnswers = readConversionRecord()
  .pairs.find(({ id }) => id === journeyId)
  .walks.find(({ convertedStart }) =>
    convertedStart.endsWith('?category=germinal-products')
  ).answers
const [germinalSpecies] = Object.keys(germinalWalkAnswers.germinalQuantity)
const [liveSpecies] = journey.preview.data.selectedSpecies

const typeNameOf = (notificationType) =>
  journey.text.notificationTypeNames[notificationType]

const listedReason = (value) =>
  text('reason-for-import', 'reasons').find((reason) => reason.value === value)

const internalMarketWords = () => text('reason-for-import', 'internalMarket')

const previewPurpose = () =>
  internalMarketWords().purposes.find(
    ({ value }) => value === sampleAnswer('internalMarketPurpose')
  )

const commoditySearchText = pageSampleAnswer(
  'what-are-you-importing',
  'commoditySearch'
)

async function answerReasonForImport(page) {
  await page
    .getByRole('radio', {
      name: listedReason(sampleAnswer('importReason')).text,
      exact: true
    })
    .check()
  await page
    .getByRole('radio', { name: previewPurpose().text, exact: true })
    .check()
  await page
    .getByRole('button', { name: text('reason-for-import', 'continue') })
    .click()
}

async function answerGerminalConsignmentDetails(page) {
  await page
    .locator(`input[name="germinalQuantity[${germinalSpecies}]"]`)
    .fill(germinalWalkAnswers.germinalQuantity[germinalSpecies])
  await page
    .locator(`input[name="germinalPackages[${germinalSpecies}]"]`)
    .fill(germinalWalkAnswers.germinalPackages[germinalSpecies])
  await page
    .locator(
      `input[name="storageTemperature"][value="${germinalWalkAnswers.storageTemperature}"]`
    )
    .check()
  await page
    .getByRole('button', { name: text('consignment-details', 'continue') })
    .click()
}

async function identifyPreviewAnimals(page) {
  for (const identifiers of journey.preview.data.animalIdentifiers[
    liveSpecies
  ]) {
    for (const [fieldId, value] of Object.entries(identifiers)) {
      await page.locator(`#identifier-${liveSpecies}-${fieldId}`).fill(value)
    }
    await page
      .locator(`button[name="action"][value="save:${liveSpecies}"]`)
      .click()
  }
  await page
    .getByRole('button', {
      name: text('animal-identification-details', 'continue')
    })
    .click()
}

async function reachLiveAnimalsWhatAreYouImporting(page) {
  await page.goto(`${base}/create-notification?category=live-animals`)
  await answerOrigin(page, copy)
  await expectHeading(page, 'what-are-you-importing')
}

async function continuePastConsignmentDetails(
  page,
  { search, speciesId, numberOfAnimals }
) {
  await answerWhatAreYouImporting(page, copy, { search, speciesId })
  await expectHeading(page, 'reason-for-import')
  await answerReasonForImport(page)
  await expectHeading(page, 'consignment-details')
  await page
    .locator(`input[name="numberOfAnimals[${speciesId}]"]`)
    .fill(numberOfAnimals)
  await page
    .getByRole('button', { name: text('consignment-details', 'continue') })
    .click()
}

async function continueLiveAnimalsToAdditionalAnimalDetails(page) {
  await continuePastConsignmentDetails(page, {
    search: commoditySearchText,
    speciesId: liveSpecies,
    numberOfAnimals: journey.preview.data.numberOfAnimals[liveSpecies]
  })
  await expectHeading(page, 'animal-identification-details')
  await identifyPreviewAnimals(page)
  await expectHeading(page, 'additional-animal-details')
}

async function answerAdditionalAnimalDetails(page) {
  const words = pageOf('additional-animal-details').content.text
  await page
    .getByRole('radio', {
      name: optionText(
        words.certificationPurpose.options,
        sampleAnswer('certificationPurpose')
      ),
      exact: true
    })
    .check()
  await page
    .getByRole('radio', {
      name: optionText(
        words.unweanedAnimals.options,
        sampleAnswer('unweanedAnimals')
      ),
      exact: true
    })
    .check()
  await page.getByRole('button', { name: words.continue }).click()
}

async function fillArrivalDetailsFromPreview(page) {
  const words = pageOf('arrival-details').content.text
  await page
    .getByLabel(words.meansOfTransport.label)
    .selectOption(sampleAnswer('meansOfTransport'))
  await page
    .getByLabel(words.transportIdentification.label, { exact: true })
    .fill(sampleAnswer('transportIdentification'))
  await page
    .getByLabel(words.transportDocumentReference.label, { exact: true })
    .fill(sampleAnswer('transportDocumentReference'))
}

async function openAddTransporterFromTransporter(page) {
  await page.goto(`${base}/transporter`)
  await page
    .getByRole('button', { name: text('transporter', 'addTransporter') })
    .click()
  await expectOnPage(page, 'transporter-add')
}

async function chooseTransporterType(page, transporterType) {
  const words = pageOf('transporter-add').content.text
  await page
    .getByRole('radio', { name: optionText(words.options, transporterType) })
    .check()
  await page.getByRole('button', { name: words.continue }).click()
}

const healthCertificateTypeText = () =>
  optionText(
    text('upload-documents', 'documentTypes').options,
    'health-certificate'
  )

async function uploadHealthCertificate(page, reference) {
  await page.goto(`${base}/upload-documents`)
  await uploadDocument(page, pageOf('upload-documents').content.text, {
    reference,
    typeText: healthCertificateTypeText(),
    fileName: `${reference}.pdf`
  })
}

const rolesSection = (page, sectionId) =>
  page.getByRole('region', {
    name: text('roles-and-addresses', 'sections')[sectionId].heading,
    exact: true
  })

async function reachDogNotificationRolesAndAddresses(page) {
  const previewAnimalCount = journey.preview.data.numberOfAnimals[liveSpecies]
  await reachLiveAnimalsWhatAreYouImporting(page)
  await continuePastConsignmentDetails(page, {
    search: 'Canis familiaris',
    speciesId: 'dog-canis-familiaris',
    numberOfAnimals: previewAnimalCount
  })
  await page.waitForURL(
    (url) => url.pathname !== pageOf('consignment-details').path
  )
  await page.goto(`${base}/roles-and-addresses`)
}

everyPageIsOnTheConvertedLayout([journeyId])

test.describe(`the ${journeyId} journey`, () => {
  test('the header shows the service name and the dashboard, templates, address book and account items', async ({
    page
  }) => {
    await page.goto(`${base}/create-notification`)

    await expect(
      page.locator('.govuk-service-navigation__service-name')
    ).toHaveText(journey.serviceName)
    await expect(page.locator('.govuk-service-navigation__item')).toHaveText(
      journey.header.menu.links.map((link) => link.text)
    )
  })

  test('the homepage card starts a new notification on the notification type page, leaving an amend begun in another journey, so live animals opens the origin page as a draft with a CHEDA reference', async ({
    page
  }) => {
    const [amendedNotification] = readHerokuOnlyData(
      'dashboard-notifications'
    ).notifications
    await page.goto(
      `${importNotification.pageOf('amend-notification').path}?reference=${amendedNotification.reference}`
    )
    await page
      .getByRole('button', {
        name: importNotification.text('amend-notification', 'confirm')
      })
      .click()
    await expect(statusTag(page)).toHaveText(
      importNotification.journey.text.notificationStatus.amend
    )

    await page.goto('/')
    await journeyCard(page, journey.homepage.title)
      .locator(`a[href^="${base}/"]`)
      .first()
      .click()

    await expectOnPage(page, 'notification-type')
    await expectHeading(page, 'notification-type')
    await expect(statusReference(page)).toHaveCount(0)
    await chooseNotificationType(page, copy, 'live-animals')
    await expectHeading(page, 'origin-of-the-import')
    await expect(statusTag(page)).toHaveText(
      journey.text.notificationStatus.draft
    )
    await expect(statusReference(page)).toHaveText(
      new RegExp(`^${typeNameOf('live-animals')} - GB\\.2026\\.\\d{7} - CHEDA$`)
    )
  })

  test('choosing live animals on the notification type page opens the origin page with a CHEDA reference', async ({
    page
  }) => {
    await page.goto(`${base}/create-notification`)

    await chooseNotificationType(page, copy, 'live-animals')

    await expectOnPage(page, 'origin-of-the-import')
    await expectHeading(page, 'origin-of-the-import')
    await expect(statusReference(page)).toHaveText(
      new RegExp(`^${typeNameOf('live-animals')} - GB\\.2026\\.\\d{7} - CHEDA$`)
    )
  })

  test('a germinal products notification goes from the origin through what are you importing, the reason for import and the consignment details to the gross weight with a CHEDP reference', async ({
    page
  }) => {
    await page.goto(`${base}/create-notification?category=germinal-products`)

    await expectHeading(page, 'origin-of-the-import')
    await answerOrigin(page, copy)
    await expectHeading(page, 'what-are-you-importing')
    await answerWhatAreYouImporting(page, copy, {
      search: commoditySearchText,
      speciesId: germinalSpecies
    })
    await expectHeading(page, 'reason-for-import')
    await answerReasonForImport(page)
    await expectHeading(page, 'consignment-details')
    await answerGerminalConsignmentDetails(page)

    await expectHeading(page, 'consignment-gross-weight')
    await expect(statusReference(page)).toHaveText(
      new RegExp(
        `^${typeNameOf('germinal-products')} - GB\\.2026\\.\\d{7} - CHEDP$`
      )
    )
  })

  test("a germinal products notification's reason for import reveals the internal market purposes, and transit's port of exit and destination country", async ({
    page
  }) => {
    await page.goto(`${base}/create-notification?category=germinal-products`)
    await answerOrigin(page, copy)
    await answerWhatAreYouImporting(page, copy, {
      search: commoditySearchText,
      speciesId: germinalSpecies
    })
    await expectHeading(page, 'reason-for-import')

    await page
      .getByRole('radio', {
        name: listedReason('Internal market').text,
        exact: true
      })
      .check()
    const purposes = page.getByRole('group', {
      name: internalMarketWords().legend
    })
    await expect(purposes).toBeVisible()
    await expect(
      purposes.getByRole('radio', { name: previewPurpose().text, exact: true })
    ).toBeVisible()
    await page
      .getByRole('radio', { name: listedReason('Transit').text, exact: true })
      .check()

    await expect(
      page.getByLabel(text('reason-for-import', 'portOfExit'), { exact: true })
    ).toBeVisible()
    await expect(
      page.getByLabel(text('reason-for-import', 'destinationCountry'), {
        exact: true
      })
    ).toBeVisible()
  })

  test('a live animals notification goes from the origin through what are you importing, with its inset, the reason for import, the consignment details and the animal identification to the additional animal details, with its hint', async ({
    page
  }) => {
    await reachLiveAnimalsWhatAreYouImporting(page)

    await expect(
      page.getByText(text('what-are-you-importing', 'inset'))
    ).toBeVisible()
    await continueLiveAnimalsToAdditionalAnimalDetails(page)

    await expect(
      page.getByText(
        text('additional-animal-details', 'certificationPurpose').hint
      )
    ).toBeVisible()
  })

  test('a live animals notification continued from the additional animal details opens the journey arrival details, then transit countries, then the transporter', async ({
    page
  }) => {
    const [transitCountry] = journey.preview.data.transitCountries
    await reachLiveAnimalsWhatAreYouImporting(page)
    await continueLiveAnimalsToAdditionalAnimalDetails(page)

    await answerAdditionalAnimalDetails(page)

    await expectOnPage(page, 'arrival-details')
    await expectHeading(page, 'arrival-details')
    await fillArrivalDetailsFromPreview(page)
    await page
      .getByRole('button', { name: text('arrival-details', 'continue') })
      .click()
    await expectOnPage(page, 'transit-countries')
    await expectHeading(page, 'transit-countries')
    await chooseSearchResult(page, {
      input: page.getByLabel(text('transit-countries', 'search').label, {
        exact: true
      }),
      text: transitCountry,
      resultName: transitCountry
    })
    await page
      .getByRole('button', { name: text('transit-countries', 'continue') })
      .click()
    await expectOnPage(page, 'transporter')
    await expectHeading(page, 'transporter')
  })

  test("Save and return on the arrival details opens the journey's own notification overview", async ({
    page
  }) => {
    await page.goto(`${base}/arrival-details`)

    await page
      .getByRole('button', { name: text('arrival-details', 'saveAndReturn') })
      .click()

    await expectOnPage(page, 'notification-hub')
    await expectHeading(page, 'notification-hub')
  })

  test('Add a transporter on the transporter page opens the add page, which refuses no type with its page file error and opens the private transporter page for private', async ({
    page
  }) => {
    await openAddTransporterFromTransporter(page)

    await page
      .getByRole('button', { name: text('transporter-add', 'continue') })
      .click()
    await expect(page.locator('.govuk-error-summary')).toContainText(
      text('transporter-add', 'errors').transporterType
    )
    await chooseTransporterType(page, 'private')

    await expectOnPage(page, 'transporter-add-private')
    await expectHeading(page, 'transporter-add-private')
  })

  test('choosing commercial on the add transporter page opens the commercial transporter page', async ({
    page
  }) => {
    await openAddTransporterFromTransporter(page)

    await chooseTransporterType(page, 'commercial')

    await expectOnPage(page, 'transporter-add-commercial')
    await expectHeading(page, 'transporter-add-commercial')
  })

  test('a private transporter added through the postcode lookup returns to the transporter page with the added banner and the transporter chosen', async ({
    page
  }) => {
    const words = pageOf('transporter-add-private').content.text
    const { fields } = words
    const { name, email, phone } = FOUND_ADDRESS_CONTACT
    await openAddTransporterFromTransporter(page)
    await chooseTransporterType(page, 'private')
    await page.getByLabel(fields.nameOrOrganisation).fill(name)
    await chooseFoundAddress(page, {
      postcodeLabel: fields.postcodeLabel,
      find: fields.findAddress,
      selectLabel: fields.selectAnAddress,
      continue: fields.continue
    })
    await page.getByLabel(fields.email, { exact: true }).fill(email)
    await page.getByLabel(fields.phone).fill(phone)

    await page.getByRole('button', { name: words.continue }).click()

    await expectOnPage(page, 'transporter')
    await expect(
      page.locator('.govuk-notification-banner--success')
    ).toContainText(
      text('transporter', 'addedBanner').replace(
        '{name}',
        sentenceCasedName(name)
      )
    )
    await expect(page.locator('.app-transporter-page__selected')).toContainText(
      name
    )
  })

  test('upload documents shows the page file intro and lists the health certificate first among its document types', async ({
    page
  }) => {
    const documentTypes = text('upload-documents', 'documentTypes')
    await page.goto(`${base}/upload-documents`)

    await expect(
      page.getByText(text('upload-documents', 'intro'))
    ).toBeVisible()
    await expect(
      page.getByLabel(documentTypes.label).locator('option')
    ).toHaveText([
      documentTypes.selectOne,
      ...documentTypes.options.map((option) => option.text)
    ])
    await expect(
      page.getByLabel(documentTypes.label).locator('option').nth(1)
    ).toHaveText(healthCertificateTypeText())
  })

  test('a health certificate uploaded on upload documents is listed with its type, and confirming its removal leaves only the other document listed', async ({
    page
  }) => {
    const words = pageOf('upload-documents').content.text
    const otherDocumentType = optionText(
      words.documentTypes.options,
      'commercial-invoice'
    )
    await uploadHealthCertificate(page, 'DOC-001')
    await uploadDocument(page, words, {
      reference: 'DOC-002',
      typeText: otherDocumentType,
      fileName: 'DOC-002.pdf'
    })
    const documentsTable = page.getByRole('table').filter({
      has: page.getByRole('columnheader', { name: words.table.reference })
    })
    await expect(
      documentsTable.locator('tbody tr > td:nth-child(2)')
    ).toHaveText([healthCertificateTypeText(), otherDocumentType])

    await page
      .getByRole('link', { name: `${words.table.remove} DOC-001` })
      .click()
    await expectHeading(page, 'delete-document')
    await page
      .getByRole('button', { name: text('delete-document', 'yes') })
      .click()

    await expectOnPage(page, 'upload-documents')
    await expect(
      documentsTable.locator('tbody tr > td:first-child')
    ).toHaveText(['DOC-002'])
  })

  test("continuing from upload documents opens the journey's roles and addresses, whose Save and return opens the journey's overview", async ({
    page
  }) => {
    await page.goto(`${base}/upload-documents`)

    await page
      .getByRole('button', { name: text('upload-documents', 'continue') })
      .click()
    await expectOnPage(page, 'roles-and-addresses')
    await expectHeading(page, 'roles-and-addresses')
    await page
      .getByRole('button', {
        name: text('roles-and-addresses', 'saveAndReturn')
      })
      .click()

    await expectOnPage(page, 'notification-hub')
    await expectHeading(page, 'notification-hub')
  })

  test('a consignee added through find address lists the addresses at the postcode, opens the add address page for a consignee and shows on roles and addresses', async ({
    page
  }) => {
    const fields = text('consignment-add-address', 'foundAddressFields')
    const { name, email, phone } = FOUND_ADDRESS_CONTACT
    const [chosenAddress] = LISTED_ADDRESSES_AT_POSTCODE
    await page.goto(
      `${pageOf('consignment-address-select').path}?section=consignee`
    )
    await page
      .getByRole('button', {
        name: text('consignment-address-select', 'addAddress')
      })
      .first()
      .click()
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
    await page
      .getByLabel(text('find-address-select', 'selectLabel'))
      .selectOption({ label: chosenAddress })
    await page
      .getByRole('button', { name: text('find-address-select', 'continue') })
      .click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      text('consignment-add-address', 'headings').consignee
    )
    await page.getByLabel(fields.nameOrOrganisation).fill(name)
    await page.getByLabel(fields.email).fill(email)
    await page.getByLabel(fields.phone).fill(phone)
    await page
      .getByRole('button', {
        name: text('consignment-add-address', 'save').select
      })
      .click()
    await expectOnPage(page, 'roles-and-addresses')
    await expect(rolesSection(page, 'consignee')).toContainText(name)
  })

  test('a CPH number saved on its page shows in the CPH section of roles and addresses', async ({
    page
  }) => {
    const words = pageOf('cph-number').content.text
    await page.goto(`${base}/cph-number`)

    await page.getByLabel(words.county, { exact: true }).fill('12')
    await page.getByLabel(words.parish, { exact: true }).fill('345')
    await page.getByLabel(words.holding, { exact: true }).fill('6789')
    await page.getByRole('button', { name: words.continue }).click()

    await expectOnPage(page, 'roles-and-addresses')
    await expect(rolesSection(page, 'cph')).toContainText('12/345/6789')
  })

  test('roles and addresses of a dog notification opens the permanent address page with its question', async ({
    page
  }) => {
    await reachDogNotificationRolesAndAddresses(page)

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

  test('with identified animals and a health certificate, the overview opens check answers, and the declaration submits to the submitted page with no follow-up, whose Create a new notification opens the notification type page', async ({
    page
  }) => {
    const submittedWords = pageOf('notification-submitted').content.text
    await reachLiveAnimalsWhatAreYouImporting(page)
    await continueLiveAnimalsToAdditionalAnimalDetails(page)
    await uploadHealthCertificate(page, 'DOC-001')
    await page.goto(pageOf('notification-hub').path)

    await page
      .getByRole('button', {
        name: text('notification-hub', 'reviewAndSubmit')
      })
      .click()
    await expectOnPage(page, 'review-notification')
    await expectHeading(page, 'review-notification')
    await page.goto(pageOf('declaration').path)
    await expectHeading(page, 'declaration')
    await page.getByRole('checkbox').check()
    await page
      .getByRole('button', { name: text('declaration', 'continue') })
      .click()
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

  test('Return to dashboard on the overview opens the Dashboard address the overview declares', async ({
    page
  }) => {
    const dashboardPageId = pageOf('notification-hub').links.find(
      (link) => link.text === 'Dashboard'
    ).goto
    await page.goto(pageOf('notification-hub').path)

    await page
      .getByRole('button', {
        name: text('notification-hub', 'returnToDashboard')
      })
      .click()

    await expectOnPage(page, dashboardPageId)
  })
})

test.describe(`the dashboards and notification actions of ${journeyId}`, () => {
  const dashboardWords = journey.text.dashboard
  const liveAnimalsDashboard = pageOf('live-animals').path
  const searchBox = (page) =>
    page.getByRole('textbox', { name: dashboardWords.search.label })
  const deleteSearchButton = (page) =>
    page.getByRole('button', { name: dashboardWords.search.delete })
  const searchedDashboardAddress = (search) =>
    `${liveAnimalsDashboard}?${new URLSearchParams({ search, sort: 'newest' })}`
  const consigneeSearch = 'Alpaca'
  const dashboardHeaderLink = journey.header.menu.links.find(
    ({ href }) => href === 'live-animals'
  )

  test("the header's Dashboard opens the journey's live animals dashboard, headed by its words, with the category on each card and CHED references", async ({
    page
  }) => {
    await page.goto(pageOf('notification-type').path)

    await page
      .locator('.govuk-service-navigation__item')
      .getByRole('link', { name: dashboardHeaderLink.text })
      .click()

    await expectOnPage(page, 'live-animals')
    await expect(page.locator('#dashboard-page-heading')).toHaveText(
      dashboardWords.typeHeadings['live-animals']
    )
    await expect(page.locator('#dashboard-notifications-heading')).toHaveText(
      dashboardWords.notifications
    )
    const firstCard = firstNotificationCard(page)
    await expect(firstCard.locator('.govuk-caption-m')).toHaveText(
      typeNameOf('live-animals')
    )
    await expect(firstCard.locator('h3')).toHaveText(
      /^GB\.2026\.\d{7} - CHEDA$/
    )
  })

  test('searching the dashboard for a consignee lists only the matching card under the results heading, with the count quoting the search, and Clear search returns to the tab', async ({
    page
  }) => {
    await page.goto(liveAnimalsDashboard)

    await searchBox(page).fill(consigneeSearch)
    await page
      .getByRole('button', { name: dashboardWords.search.button, exact: true })
      .click()

    await expect(
      page.locator('h3', { hasText: dashboardWords.sections.searched.heading })
    ).toBeVisible()
    await expect(page.getByRole('status')).toContainText(
      dashboardWords.search.oneResult.replace('{search}', consigneeSearch)
    )
    await expect(notificationCards(page)).toHaveCount(1)
    await expect(notificationCards(page)).toContainText(consigneeSearch)

    await page.getByRole('link', { name: dashboardWords.search.clear }).click()

    await expect(
      page.locator('h3', {
        hasText: dashboardWords.sections['in-progress'].heading
      })
    ).toBeVisible()
    await expect(searchBox(page)).toHaveValue('')
  })

  test('the delete search button is hidden with no search, shown once the search box is typed in and hidden again once it is emptied', async ({
    page
  }) => {
    await page.goto(liveAnimalsDashboard)

    await expect(deleteSearchButton(page)).toBeHidden()
    await searchBox(page).fill(consigneeSearch)
    await expect(deleteSearchButton(page)).toBeVisible()
    await searchBox(page).fill('')
    await expect(deleteSearchButton(page)).toBeHidden()
  })

  test('pressing the delete search button with no search empties the search box, hides the button and keeps focus in the box, on the same address', async ({
    page
  }) => {
    await page.goto(liveAnimalsDashboard)
    await searchBox(page).fill(consigneeSearch)

    await deleteSearchButton(page).click()

    await expect(searchBox(page)).toHaveValue('')
    await expect(searchBox(page)).toBeFocused()
    await expect(deleteSearchButton(page)).toBeHidden()
    await expect(page).toHaveURL(liveAnimalsDashboard)
  })

  test('with a search in the address, the delete search button stays shown when the box is emptied and opens the Clear search address, keeping the sort', async ({
    page
  }) => {
    await page.goto(searchedDashboardAddress(consigneeSearch))

    await expect(searchBox(page)).toHaveValue(consigneeSearch)
    await expect(deleteSearchButton(page)).toBeVisible()
    await searchBox(page).fill('')
    await expect(deleteSearchButton(page)).toBeVisible()
    await deleteSearchButton(page).click()

    await expect(page).toHaveURL(`${liveAnimalsDashboard}?sort=newest`)
    await expect(
      page.locator('h3', {
        hasText: dashboardWords.sections['in-progress'].heading
      })
    ).toBeVisible()
  })

  test('deleting a notification from its review returns to the dashboard with the deleted banner naming its reference', async ({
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

    await expectOnPage(page, 'live-animals')
    await expect(
      page.locator('.govuk-notification-banner--success')
    ).toContainText(dashboardWords.deleted.replace('{reference}', reference))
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
      new RegExp(`^${typeNameOf('live-animals')} - GB\\.2026\\.\\d{7} - CHEDA$`)
    )
    await expect(statusReference(page)).not.toContainText(reference)
  })
})

test.describe(`the templates and address book of ${journeyId}`, () => {
  const chedaReference = new RegExp(
    `^${typeNameOf('live-animals')} - GB\\.2026\\.\\d{7} - CHEDA$`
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

  test("the header's Templates and Address book open the journey's own templates and address book", async ({
    page
  }) => {
    await page.goto(pageOf('live-animals').path)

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
    const name = 'Cattle from France'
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

  test('using a saved template opens the review of a draft with a new CHEDA reference', async ({
    page
  }) => {
    const name = 'Cattle to use'
    await saveTemplateNamed(page, name)

    await templateCard(page, name)
      .getByRole('link', { name: text('templates', 'useTemplate') })
      .click()

    await expectOnPage(page, 'review-notification')
    await expectConvertedLayout(page, page.url())
    await expect(statusTag(page)).toHaveText(
      journey.text.notificationStatus.draft
    )
    await expect(statusReference(page)).toHaveText(chedaReference)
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
    await page
      .getByLabel(text('find-address-select', 'selectLabel'))
      .selectOption({ label: chosenAddress })
    await page
      .getByRole('button', { name: text('find-address-select', 'continue') })
      .click()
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
    await chooseTransporterType(page, 'commercial')
    await expectHeading(page, 'transporter-add-commercial')

    await page
      .getByRole('button', { name: addWords.cancelToAddressBook })
      .click()

    await expectOnPage(page, 'address-book', 'category=transporter')
  })
})
