const { test, expect } = require('@playwright/test')
const { copyOf } = require('./helpers/journey')
const { journeyCard } = require('./helpers/journey-card')
const {
  everyPageIsOnTheConvertedLayout
} = require('./helpers/converted-layout')
const {
  consigneeAddedThroughFindAddressShowsOnRolesAndAddresses,
  cphNumberShowsOnRolesAndAddresses,
  dogNotificationOpensPermanentAddress,
  homeDashboardShowsItsWordsAndSearches,
  overviewReturnsToItsDeclaredDashboard,
  overviewSubmitsToTheSubmittedPage,
  reviewActionsDeleteAmendAndCopyAsNew,
  templatesAndAddressBookOpenSaveUseAndDelete,
  templatePreviewsShowTheSavedTemplate
} = require('./helpers/converted-journey-tests')
const {
  addPrivateTransporterThroughPostcodeLookup,
  answerAdditionalAnimalDetails,
  chooseNotificationType,
  chooseTransporterType,
  continueGerminalProductsToGrossWeight,
  continuePastConsignmentDetails,
  fillArrivalTransport,
  healthCertificateTypeTextOf,
  identifyAnimals,
  WALK_ANSWERS_BY_NOTIFICATION_TYPE,
  openAddTransporterFromTransporter,
  previewReasonOf,
  previewTransportOf,
  reachLiveAnimalsWhatAreYouImporting,
  statusReference,
  uploadHealthCertificateAndOtherDocument
} = require('./helpers/notification-pages')
const { FOUND_ADDRESS_CONTACT } = require('./helpers/postcode-lookup')
const { chooseSearchResult } = require('./helpers/search-results')
const {
  sentenceCasedName
} = require('../../app/lib/converted-heroku/success-banner')

const journeyId = 'germinal-products-research-round-1'
const copy = copyOf(journeyId)
const {
  base,
  expectHeading,
  expectOnPage,
  journey,
  pageOf,
  sampleAnswer,
  text
} = copy

const germinalWalkAnswers =
  WALK_ANSWERS_BY_NOTIFICATION_TYPE['germinal-products']
const [germinalSpecies] = Object.keys(germinalWalkAnswers.germinalQuantity)

const liveWalkAnswers = WALK_ANSWERS_BY_NOTIFICATION_TYPE['live-animals']
const [liveSpecies] = Object.keys(liveWalkAnswers.numberOfAnimals)

const previewReason = previewReasonOf(sampleAnswer)

const chedpReference = new RegExp(
  `^${journey.text.notificationTypeNames['germinal-products']} - GB\\.2026\\.\\d{7} - CHEDP$`
)

async function continueGerminalProductsToAdditionalAnimalDetails(page) {
  await continueGerminalProductsToGrossWeight(page, copy, {
    search: germinalWalkAnswers.commoditySearch,
    speciesId: germinalSpecies,
    reason: previewReason,
    germinalAnswers: germinalWalkAnswers
  })
  await page
    .locator('input[name="grossWeight"]')
    .fill(germinalWalkAnswers.grossWeight)
  await page
    .getByRole('button', { name: text('consignment-gross-weight', 'continue') })
    .click()
  await expectHeading(page, 'additional-animal-details')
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

  test('the homepage card opens the notification type page with no reference, and germinal products opens the origin page with a CHEDP reference', async ({
    page
  }) => {
    await page.goto('/')
    await journeyCard(page, journey.homepage.title)
      .locator(`a[href^="${base}/"]`)
      .first()
      .click()

    await expectOnPage(page, 'notification-type')
    await expectHeading(page, 'notification-type')
    await expect(statusReference(page)).toHaveCount(0)
    await chooseNotificationType(page, copy, 'germinal-products')

    await expectOnPage(page, 'origin-of-the-import')
    await expectHeading(page, 'origin-of-the-import')
    await expect(statusReference(page)).toHaveText(chedpReference)
  })

  test('a germinal products notification goes from the origin through what are you importing, the reason for import, the consignment details and the gross weight to the additional animal details, with a CHEDP reference', async ({
    page
  }) => {
    await continueGerminalProductsToAdditionalAnimalDetails(page)

    await expectOnPage(page, 'additional-animal-details')
    await expect(statusReference(page)).toHaveText(chedpReference)
  })

  test('a live animals notification goes from the origin through what are you importing, with its inset, the reason for import, the consignment details and the animal identification to the additional animal details, with its hint', async ({
    page
  }) => {
    await reachLiveAnimalsWhatAreYouImporting(page, copy)

    await expect(
      page.getByText(text('what-are-you-importing', 'inset'))
    ).toBeVisible()
    await continuePastConsignmentDetails(page, copy, {
      search: liveWalkAnswers.commoditySearch,
      speciesId: liveSpecies,
      numberOfAnimals: liveWalkAnswers.numberOfAnimals[liveSpecies],
      reason: previewReason
    })
    await expectHeading(page, 'animal-identification-details')
    await identifyAnimals(page, copy, {
      speciesId: liveSpecies,
      identifierSets: [liveWalkAnswers.identifiers[liveSpecies]]
    })

    await expectHeading(page, 'additional-animal-details')
    await expect(
      page.getByText(
        text('additional-animal-details', 'certificationPurpose').hint
      )
    ).toBeVisible()
  })

  test("a germinal products notification continued from the additional animal details opens the journey's own arrival details, then transit countries, then the transporter", async ({
    page
  }) => {
    const [transitCountry] = journey.preview.data.transitCountries
    await continueGerminalProductsToAdditionalAnimalDetails(page)

    await answerAdditionalAnimalDetails(page, copy, {
      certificationPurpose: sampleAnswer('certificationPurpose')
    })

    await expectOnPage(page, 'arrival-details')
    await expectHeading(page, 'arrival-details')
    await fillArrivalTransport(page, copy, previewTransportOf(sampleAnswer))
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
    await openAddTransporterFromTransporter(page, copy)

    await page
      .getByRole('button', { name: text('transporter-add', 'continue') })
      .click()
    await expect(page.locator('.govuk-error-summary')).toContainText(
      text('transporter-add', 'errors').transporterType
    )
    await chooseTransporterType(page, copy, 'private')

    await expectOnPage(page, 'transporter-add-private')
    await expectHeading(page, 'transporter-add-private')
  })

  test('choosing commercial on the add transporter page opens the commercial transporter page', async ({
    page
  }) => {
    await openAddTransporterFromTransporter(page, copy)

    await chooseTransporterType(page, copy, 'commercial')

    await expectOnPage(page, 'transporter-add-commercial')
    await expectHeading(page, 'transporter-add-commercial')
  })

  test('a private transporter added through the postcode lookup returns to the transporter page with the added banner and the transporter chosen', async ({
    page
  }) => {
    const { name } = FOUND_ADDRESS_CONTACT
    await addPrivateTransporterThroughPostcodeLookup(
      page,
      copy,
      FOUND_ADDRESS_CONTACT
    )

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

  test('upload documents shows the page file intro and lists exactly the page file document types, the health certificate first', async ({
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
    ).toHaveText(healthCertificateTypeTextOf(copy))
  })

  test('a health certificate uploaded on upload documents is listed with its type, and confirming its removal leaves only the other document listed', async ({
    page
  }) => {
    const words = pageOf('upload-documents').content.text
    const { otherDocumentType, documentsTable } =
      await uploadHealthCertificateAndOtherDocument(page, copy, {
        healthCertificateReference: 'DOC-001',
        otherReference: 'DOC-002'
      })
    await expect(
      documentsTable.locator('tbody tr > td:nth-child(2)')
    ).toHaveText([healthCertificateTypeTextOf(copy), otherDocumentType])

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

  test("continuing from upload documents opens the journey's own roles and addresses, whose Save and return opens the journey's own notification overview", async ({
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

  consigneeAddedThroughFindAddressShowsOnRolesAndAddresses(journeyId)
  cphNumberShowsOnRolesAndAddresses(journeyId)
  dogNotificationOpensPermanentAddress(journeyId)
  overviewSubmitsToTheSubmittedPage(journeyId, {
    title:
      "with a health certificate, a germinal products notification's overview opens check answers, and the declaration submits to the submitted page with no follow-up, whose Create a new notification opens the journey's own notification type page",
    reachAdditionalAnimalDetails:
      continueGerminalProductsToAdditionalAnimalDetails
  })
  overviewReturnsToItsDeclaredDashboard(journeyId)
})

test.describe(`the dashboards and notification actions of ${journeyId}`, () => {
  homeDashboardShowsItsWordsAndSearches(journeyId, {
    homeDashboardPageId: 'germinal-products',
    searchWord: 'Briarwood',
    firstCard: { notificationType: 'germinal-products', chedType: 'CHEDP' }
  })
  reviewActionsDeleteAmendAndCopyAsNew(journeyId, {
    homeDashboardPageId: 'germinal-products'
  })
})

test.describe(`the templates and address book of ${journeyId}`, () => {
  templatesAndAddressBookOpenSaveUseAndDelete(journeyId, {
    homeDashboardPageId: 'germinal-products',
    usedTemplate: { notificationType: 'live-animals', chedType: 'CHEDA' }
  })
  templatePreviewsShowTheSavedTemplate(journeyId)
})
