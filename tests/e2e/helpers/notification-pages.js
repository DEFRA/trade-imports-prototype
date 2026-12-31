const { expect } = require('@playwright/test')
const { optionText } = require('./journey')
const { uploadDocument } = require('./file-upload')
const { chooseFoundAddress } = require('./postcode-lookup')

/**
 * The reference the notification status shows above a notification page's
 * heading.
 */
const statusReference = (page) =>
  page.locator('.app-notification-status__reference').first()

/**
 * The notification status tag above a notification page's heading: Draft,
 * Amend or Template.
 */
const statusTag = (page) => page.locator('.app-notification-status .govuk-tag')

/**
 * The text copyText in the page's main content.
 */
const pageCopyOn = (page, copyText) =>
  page.getByRole('main').getByText(copyText)

const notificationTypeWordsOf = (
  { pageOf, option, button, text },
  notificationType
) =>
  pageOf('notification-type').type === 'radios'
    ? {
        label: option('notification-type', notificationType),
        button: button('notification-type')
      }
    : {
        label: optionText(
          text('notification-type', 'options'),
          notificationType
        ),
        button: text('notification-type', 'continue')
      }

/**
 * Chooses notificationType, by its option value, on the notification type
 * page, a radios page or a custom one, and continues.
 */
async function chooseNotificationType(page, copy, notificationType) {
  const words = notificationTypeWordsOf(copy, notificationType)
  await page.getByLabel(words.label).check()
  await page.getByRole('button', { name: words.button }).click()
}

/**
 * Chooses country as the country of origin on the origin page.
 */
async function chooseCountryOfOrigin(page, { text }, country) {
  await page
    .getByRole('searchbox', {
      name: text('origin-of-the-import', 'country').searchPlaceholder
    })
    .fill(country)
  await page.getByRole('button', { name: country, exact: true }).click()
}

/**
 * Answers the origin page with the journey's sample country of origin and no
 * region of origin code, and continues.
 */
async function answerOrigin(page, { sampleAnswer, text }) {
  const regionOfOrigin = text('origin-of-the-import', 'regionOfOrigin')
  await page.waitForLoadState()
  await chooseCountryOfOrigin(page, { text }, sampleAnswer('countryOfOrigin'))
  await page
    .getByRole('radio', { name: regionOfOrigin.no, exact: true })
    .check()
  await page
    .getByRole('button', { name: text('origin-of-the-import', 'continue') })
    .click()
}

/**
 * Searches for search on the what are you importing page, chooses the species
 * speciesId and continues.
 */
async function answerWhatAreYouImporting(
  page,
  { text },
  { search, speciesId }
) {
  const commoditySearch = page.locator('#commodity-search')
  await expect(commoditySearch).toBeEnabled()
  await commoditySearch.fill(search)
  const species = page.locator(`#commodity-species-${speciesId}`)
  await species.check()
  await expect(species).toBeChecked()
  await page
    .getByRole('button', { name: text('what-are-you-importing', 'continue') })
    .click()
}

/**
 * Chooses importReason and, among the internal market purposes,
 * internalMarketPurpose on the reason for import page, and continues.
 */
async function answerReasonForImport(
  page,
  { text },
  { importReason, internalMarketPurpose }
) {
  await page
    .getByRole('radio', {
      name: optionText(text('reason-for-import', 'reasons'), importReason),
      exact: true
    })
    .check()
  await page
    .getByRole('radio', {
      name: optionText(
        text('reason-for-import', 'internalMarket').purposes,
        internalMarketPurpose
      ),
      exact: true
    })
    .check()
  await page
    .getByRole('button', { name: text('reason-for-import', 'continue') })
    .click()
}

/**
 * Fills the germinal quantity and packages of the species speciesId,
 * chooses storageTemperature on the consignment details page, and
 * continues.
 */
async function answerGerminalConsignmentDetails(
  page,
  { text },
  { speciesId, germinalQuantity, germinalPackages, storageTemperature }
) {
  await page
    .locator(`input[name="germinalQuantity[${speciesId}]"]`)
    .fill(germinalQuantity)
  await page
    .locator(`input[name="germinalPackages[${speciesId}]"]`)
    .fill(germinalPackages)
  await page
    .locator(`input[name="storageTemperature"][value="${storageTemperature}"]`)
    .check()
  await page
    .getByRole('button', { name: text('consignment-details', 'continue') })
    .click()
}

/**
 * Answers what are you importing with search and the species speciesId and
 * the reason for import with reason, and waits on the consignment details.
 */
async function reachConsignmentDetailsFromWhatAreYouImporting(
  page,
  copy,
  { search, speciesId, reason }
) {
  await answerWhatAreYouImporting(page, copy, { search, speciesId })
  await copy.expectHeading(page, 'reason-for-import')
  await answerReasonForImport(page, copy, reason)
  await copy.expectHeading(page, 'consignment-details')
}

/**
 * Fills numberOfAnimals of the species speciesId on the consignment details
 * page and continues.
 */
async function continueFromConsignmentDetails(
  page,
  { text },
  { speciesId, numberOfAnimals }
) {
  await page
    .locator(`input[name="numberOfAnimals[${speciesId}]"]`)
    .fill(numberOfAnimals)
  await page
    .getByRole('button', { name: text('consignment-details', 'continue') })
    .click()
}

/**
 * Answers what are you importing with search and the species speciesId,
 * the reason for import with reason, and the consignment details with
 * numberOfAnimals of that species, and continues.
 */
async function continuePastConsignmentDetails(
  page,
  copy,
  { search, speciesId, numberOfAnimals, reason }
) {
  await reachConsignmentDetailsFromWhatAreYouImporting(page, copy, {
    search,
    speciesId,
    reason
  })
  await continueFromConsignmentDetails(page, copy, {
    speciesId,
    numberOfAnimals
  })
}

/**
 * The reason for import and internal market purpose of the journey's preview
 * data, as answerReasonForImport takes them.
 */
const previewReasonOf = (sampleAnswer) => ({
  importReason: sampleAnswer('importReason'),
  internalMarketPurpose: sampleAnswer('internalMarketPurpose')
})

/**
 * Starts a germinal products notification in the journey of copy, answers
 * the origin, what are you importing with search and the species speciesId,
 * the reason for import with reason, and the consignment details with that
 * species' quantity, packages and the storage temperature of
 * germinalAnswers, and waits on the gross weight page.
 */
async function continueGerminalProductsToGrossWeight(
  page,
  copy,
  { search, speciesId, reason, germinalAnswers }
) {
  await page.goto(`${copy.base}/create-notification?category=germinal-products`)
  await copy.expectHeading(page, 'origin-of-the-import')
  await answerOrigin(page, copy)
  await copy.expectHeading(page, 'what-are-you-importing')
  await answerWhatAreYouImporting(page, copy, { search, speciesId })
  await copy.expectHeading(page, 'reason-for-import')
  await answerReasonForImport(page, copy, reason)
  await copy.expectHeading(page, 'consignment-details')
  await answerGerminalConsignmentDetails(page, copy, {
    speciesId,
    germinalQuantity: germinalAnswers.germinalQuantity[speciesId],
    germinalPackages: germinalAnswers.germinalPackages[speciesId],
    storageTemperature: germinalAnswers.storageTemperature
  })
  await copy.expectHeading(page, 'consignment-gross-weight')
}

/**
 * Opens the start address of the journey of copy, answers the origin and
 * waits on what are you importing.
 */
async function reachWhatAreYouImportingFromStart(page, copy) {
  await page.goto(`${copy.base}/start`)
  await answerOrigin(page, copy)
  await copy.expectHeading(page, 'what-are-you-importing')
}

/**
 * Opens the start address of the journey of copy, answers the origin, what
 * are you importing with search and the species speciesId and the reason for
 * import with reason, and waits on the consignment details.
 */
async function reachConsignmentDetailsFromStart(
  page,
  copy,
  { search, speciesId, reason }
) {
  await reachWhatAreYouImportingFromStart(page, copy)
  await reachConsignmentDetailsFromWhatAreYouImporting(page, copy, {
    search,
    speciesId,
    reason
  })
}

/**
 * Starts a live animals notification in the journey of copy, answers the
 * origin and waits on what are you importing.
 */
async function reachLiveAnimalsWhatAreYouImporting(page, copy) {
  await page.goto(`${copy.base}/create-notification?category=live-animals`)
  await answerOrigin(page, copy)
  await copy.expectHeading(page, 'what-are-you-importing')
}

/**
 * Starts a live animals notification of dogs in the journey of copy, answers
 * it through the consignment details with two dogs and reason, and opens
 * roles and addresses.
 */
async function reachDogNotificationRolesAndAddresses(page, copy, { reason }) {
  const numberOfDogs = '2'
  await reachLiveAnimalsWhatAreYouImporting(page, copy)
  await continuePastConsignmentDetails(page, copy, {
    search: 'Canis familiaris',
    speciesId: 'dog-canis-familiaris',
    numberOfAnimals: numberOfDogs,
    reason
  })
  await page.waitForURL(
    (url) => url.pathname !== copy.pageOf('consignment-details').path
  )
  await page.goto(`${copy.base}/roles-and-addresses`)
}

/**
 * Starts a cattle notification of the journey of copy with its preview
 * species, reason for import and number of animals, and continues from the
 * consignment details. Returns the notification's reference and the species
 * id.
 */
async function reachCattleNotificationPastConsignmentDetails(page, copy) {
  const previewData = copy.journey.preview.data
  const [speciesId] = previewData.selectedSpecies
  await reachConsignmentDetailsFromStart(page, copy, {
    search: 'cattle',
    speciesId,
    reason: previewReasonOf(copy.sampleAnswer)
  })
  const reference = await statusReference(page).innerText()
  await continueFromConsignmentDetails(page, copy, {
    speciesId,
    numberOfAnimals: previewData.numberOfAnimals[speciesId]
  })
  return { reference, speciesId }
}

/**
 * The address of the address picker of the journey of copy for sectionId.
 */
const pickerAddressOf = ({ pageOf }, sectionId) =>
  `${pageOf('consignment-address-select').path}?section=${sectionId}`

/**
 * The section of roles and addresses headed with the page file's heading
 * for sectionId.
 */
const rolesAndAddressesSection = (page, { text }, sectionId) =>
  page.getByRole('region', {
    name: text('roles-and-addresses', 'sections')[sectionId].heading,
    exact: true
  })

/**
 * Opens the address picker of the journey of copy for sectionId, chooses its
 * first listed address and saves it, expecting roles and addresses, and
 * returns the name of the address chosen.
 */
async function chooseFirstAddressFor(page, copy, sectionId) {
  await page.goto(pickerAddressOf(copy, sectionId))
  const [firstRow] = await page.locator('[data-row-filter-row]').all()
  const chosenName = await firstRow.locator('td').nth(1).innerText()
  await firstRow.getByRole('radio').check()
  await page
    .getByRole('button', {
      name: copy.textOf('consignment-address-select').continue
    })
    .click()
  await copy.expectHeading(page, 'roles-and-addresses')
  return chosenName
}

/**
 * Opens the page pageId of the journey of copy from the Change of its
 * section sectionId on roles and addresses, then presses Back, expecting
 * roles and addresses again.
 */
async function openFromSectionChangeAndGoBack(
  page,
  copy,
  { sectionId, pageId }
) {
  await rolesAndAddressesSection(page, copy, sectionId)
    .getByRole('link', {
      name: copy.textOf('roles-and-addresses').change,
      exact: true
    })
    .click()
  await copy.expectHeading(page, pageId)

  await page.getByRole('navigation', { name: 'Back' }).getByRole('link').click()

  await expect(page).toHaveURL(copy.pageOf('roles-and-addresses').path)
  await copy.expectHeading(page, 'roles-and-addresses')
}

/**
 * Starts a cattle notification of the journey of copy with its preview
 * answers up to the consignment details, uploads a health certificate,
 * chooses the first place of origin, continues from roles and addresses
 * through the contact address page, choosing its first address, to check
 * answers, and submits it from the declaration. Returns the notification's
 * reference.
 */
async function submitCattleNotificationWithContactAddress(page, copy) {
  const { reference } = await reachCattleNotificationPastConsignmentDetails(
    page,
    copy
  )
  await uploadHealthCertificate(page, copy, 'DOC-001')
  await chooseFirstAddressFor(page, copy, 'place-of-origin')
  await page
    .getByRole('button', { name: copy.textOf('roles-and-addresses').continue })
    .click()
  await copy.expectHeading(page, 'contact-address-for-consignment')
  await page.getByRole('radio').first().check()
  await page
    .getByRole('button', {
      name: copy.textOf('contact-address-for-consignment').continue
    })
    .click()
  await copy.expectHeading(page, 'review-notification')
  await confirmDeclaration(page, copy)
  await copy.expectHeading(page, 'notification-submitted')
  return reference
}

/**
 * Opens the address picker of the journey of copy for sectionId and presses
 * its Add a new address.
 */
async function addAddressFromSectionPicker(page, copy, sectionId) {
  await page.goto(pickerAddressOf(copy, sectionId))
  await page
    .getByRole('button', {
      name: copy.text('consignment-address-select', 'addAddress')
    })
    .first()
    .click()
}

/**
 * Chooses address on the find address select page and continues.
 */
async function chooseListedAddress(page, { text }, address) {
  await page
    .getByLabel(text('find-address-select', 'selectLabel'))
    .selectOption({ label: address })
  await page
    .getByRole('button', { name: text('find-address-select', 'continue') })
    .click()
}

/**
 * Fills the name, email and phone of the contact on the add address page
 * for a found address, and saves it.
 */
async function saveFoundAddressContact(page, { text }, { name, email, phone }) {
  const fields = text('consignment-add-address', 'foundAddressFields')
  await page.getByLabel(fields.nameOrOrganisation).fill(name)
  await page.getByLabel(fields.email).fill(email)
  await page.getByLabel(fields.phone).fill(phone)
  await page
    .getByRole('button', {
      name: text('consignment-add-address', 'save').select
    })
    .click()
}

/**
 * Opens the CPH number page of the journey of copy, fills the county,
 * parish and holding, and continues.
 */
async function enterCphNumber(
  page,
  { base, pageOf },
  { county, parish, holding }
) {
  const words = pageOf('cph-number').content.text
  await page.goto(`${base}/cph-number`)
  await page.getByLabel(words.county, { exact: true }).fill(county)
  await page.getByLabel(words.parish, { exact: true }).fill(parish)
  await page.getByLabel(words.holding, { exact: true }).fill(holding)
  await page.getByRole('button', { name: words.continue }).click()
}

/**
 * Opens the notification overview of the journey of copy and presses its
 * review and submit.
 */
async function openCheckAnswersFromOverview(page, { pageOf, text }) {
  await page.goto(pageOf('notification-hub').path)
  await page
    .getByRole('button', { name: text('notification-hub', 'reviewAndSubmit') })
    .click()
}

/**
 * Opens the declaration of the journey of copy, confirms it and continues.
 */
async function confirmDeclaration(page, copy) {
  await page.goto(copy.pageOf('declaration').path)
  await copy.expectHeading(page, 'declaration')
  await page.getByRole('checkbox').check()
  await page
    .getByRole('button', { name: copy.text('declaration', 'continue') })
    .click()
}

/**
 * Fills each set of identifiers, by field id, as an animal of the species
 * speciesId on the animal identification page, through each field's label in
 * the page file. When there are several sets it saves each with the species'
 * save button, named by the page file's `saveAndAddAnother` words for every
 * set before the last and its `saveAndFinish` words for the last, and checks that the saved animals then list
 * as many animals as have been saved. Then it continues.
 */
async function identifyAnimals(page, { text }, { speciesId, identifierSets }) {
  const words = (key) => text('animal-identification-details', key)
  const fieldLabels = words('identifierFields')
  const savesEachAnimal = identifierSets.length > 1
  const removeSavedAnimal = page.getByRole('button', {
    name: words('savedAnimals').remove
  })
  const speciesSaveButton = (name) =>
    page
      .getByRole('button', { name, exact: true })
      .and(page.locator(`button[name="action"][value="save:${speciesId}"]`))
  for (const [index, identifiers] of identifierSets.entries()) {
    for (const [fieldId, value] of Object.entries(identifiers)) {
      await page
        .getByLabel(fieldLabels[fieldId], { exact: true })
        .and(page.locator(`#identifier-${speciesId}-${fieldId}`))
        .fill(value)
    }
    if (savesEachAnimal) {
      const isLastSet = index === identifierSets.length - 1
      await speciesSaveButton(
        words(isLastSet ? 'saveAndFinish' : 'saveAndAddAnother')
      ).click()
      await expect(removeSavedAnimal).toHaveCount(index + 1)
    }
  }
  await page
    .getByRole('button', {
      name: text('animal-identification-details', 'continue')
    })
    .click()
}

/**
 * Chooses certificationPurpose and, when given, unweanedAnimals on the
 * additional animal details page, and continues.
 */
async function answerAdditionalAnimalDetails(
  page,
  { pageOf },
  { certificationPurpose, unweanedAnimals }
) {
  const words = pageOf('additional-animal-details').content.text
  await page
    .getByRole('radio', {
      name: optionText(
        words.certificationPurpose.options,
        certificationPurpose
      ),
      exact: true
    })
    .check()
  if (unweanedAnimals !== undefined) {
    await page
      .getByRole('radio', {
        name: optionText(words.unweanedAnimals.options, unweanedAnimals),
        exact: true
      })
      .check()
  }
  await page.getByRole('button', { name: words.continue }).click()
}

/**
 * The means of transport, transport identification and transport document
 * reference sampleAnswer gives.
 */
const previewTransportOf = (sampleAnswer) => ({
  meansOfTransport: sampleAnswer('meansOfTransport'),
  transportIdentification: sampleAnswer('transportIdentification'),
  transportDocumentReference: sampleAnswer('transportDocumentReference')
})

/**
 * Chooses meansOfTransport and fills the transport identification and
 * transport document reference on the arrival details page, without
 * continuing.
 */
async function fillArrivalTransport(
  page,
  { pageOf },
  { meansOfTransport, transportIdentification, transportDocumentReference }
) {
  const words = pageOf('arrival-details').content.text
  await page
    .getByLabel(words.meansOfTransport.label)
    .selectOption(meansOfTransport)
  await page
    .getByLabel(words.transportIdentification.label, { exact: true })
    .fill(transportIdentification)
  await page
    .getByLabel(words.transportDocumentReference.label, { exact: true })
    .fill(transportDocumentReference)
}

/**
 * Opens the transporter page of the journey of copy, presses Add a
 * transporter and waits on the add transporter page.
 */
async function openAddTransporterFromTransporter(page, copy) {
  await page.goto(`${copy.base}/transporter`)
  await page
    .getByRole('button', { name: copy.text('transporter', 'addTransporter') })
    .click()
  await copy.expectOnPage(page, 'transporter-add')
}

/**
 * Chooses transporterType, by its option value, on the add transporter page
 * and continues.
 */
async function chooseTransporterType(page, { pageOf }, transporterType) {
  const words = pageOf('transporter-add').content.text
  await page
    .getByRole('radio', { name: optionText(words.options, transporterType) })
    .check()
  await page.getByRole('button', { name: words.continue }).click()
}

/**
 * Adds a private transporter with the contact given through the postcode
 * lookup on the add transporter pages of the journey of copy, and continues.
 */
async function addPrivateTransporterThroughPostcodeLookup(
  page,
  copy,
  { name, email, phone }
) {
  const words = copy.pageOf('transporter-add-private').content.text
  const { fields } = words
  await openAddTransporterFromTransporter(page, copy)
  await chooseTransporterType(page, copy, 'private')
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
}

/**
 * The health certificate option's text in the upload documents page file of
 * the journey of copy.
 */
const healthCertificateTypeTextOf = ({ text }) =>
  optionText(
    text('upload-documents', 'documentTypes').options,
    'health-certificate'
  )

/**
 * Opens upload documents in the journey of copy and uploads a health
 * certificate with the reference given, in a file named after it.
 */
async function uploadHealthCertificate(page, copy, reference) {
  await page.goto(`${copy.base}/upload-documents`)
  await uploadDocument(page, copy.pageOf('upload-documents').content.text, {
    reference,
    typeText: healthCertificateTypeTextOf(copy),
    fileName: `${reference}.pdf`
  })
}

/**
 * Uploads a health certificate and another document, of the commercial invoice
 * type, with the references given on upload documents in the journey of copy,
 * and returns the other document's type text and the uploaded documents table.
 */
async function uploadHealthCertificateAndOtherDocument(
  page,
  copy,
  { healthCertificateReference, otherReference }
) {
  const words = copy.pageOf('upload-documents').content.text
  const otherDocumentType = optionText(
    words.documentTypes.options,
    'commercial-invoice'
  )
  await uploadHealthCertificate(page, copy, healthCertificateReference)
  await uploadDocument(page, words, {
    reference: otherReference,
    typeText: otherDocumentType,
    fileName: `${otherReference}.pdf`
  })
  return {
    otherDocumentType,
    documentsTable: page.getByRole('table').filter({
      has: page.getByRole('columnheader', { name: words.table.reference })
    })
  }
}

const WALK_ANSWERS_BY_NOTIFICATION_TYPE = {
  'live-animals': {
    countryOfOrigin: 'France',
    commoditySearch: 'Bos taurus',
    numberOfAnimals: { 'cattle-bos-taurus': '1' },
    identifiers: {
      'cattle-bos-taurus': {
        'ear-tag': 'UK123456789012',
        passport: 'PASS-0001',
        'identification-number': 'ID-0001'
      }
    }
  },
  'germinal-products': {
    countryOfOrigin: 'France',
    commoditySearch: 'Bos taurus',
    numberOfPackages: {
      'cattle-embryos-ova-bos-taurus': '12',
      'cattle-semen-bos-taurus': '12'
    },
    germinalPackages: {
      'cattle-embryos-ova-bos-taurus': '3',
      'cattle-semen-bos-taurus': '3'
    },
    storageTemperature: 'Chilled',
    grossWeight: '12.5',
    germinalQuantity: {
      'cattle-embryos-ova-bos-taurus': '12',
      'cattle-semen-bos-taurus': '12'
    }
  }
}

/**
 * Names the template on the create template page and continues.
 */
async function nameTemplate(page, { text }, name) {
  await page.getByRole('textbox').fill(name)
  await page
    .getByRole('button', { name: text('create-template', 'saveAndContinue') })
    .click()
}

module.exports = {
  statusReference,
  statusTag,
  pageCopyOn,
  chooseNotificationType,
  nameTemplate,
  chooseCountryOfOrigin,
  answerOrigin,
  answerWhatAreYouImporting,
  answerReasonForImport,
  answerGerminalConsignmentDetails,
  reachConsignmentDetailsFromWhatAreYouImporting,
  continueFromConsignmentDetails,
  continuePastConsignmentDetails,
  continueGerminalProductsToGrossWeight,
  reachWhatAreYouImportingFromStart,
  reachConsignmentDetailsFromStart,
  reachLiveAnimalsWhatAreYouImporting,
  reachDogNotificationRolesAndAddresses,
  reachCattleNotificationPastConsignmentDetails,
  pickerAddressOf,
  rolesAndAddressesSection,
  chooseFirstAddressFor,
  openFromSectionChangeAndGoBack,
  submitCattleNotificationWithContactAddress,
  addAddressFromSectionPicker,
  chooseListedAddress,
  saveFoundAddressContact,
  enterCphNumber,
  openCheckAnswersFromOverview,
  confirmDeclaration,
  identifyAnimals,
  answerAdditionalAnimalDetails,
  previewTransportOf,
  fillArrivalTransport,
  openAddTransporterFromTransporter,
  chooseTransporterType,
  addPrivateTransporterThroughPostcodeLookup,
  healthCertificateTypeTextOf,
  uploadHealthCertificate,
  uploadHealthCertificateAndOtherDocument,
  WALK_ANSWERS_BY_NOTIFICATION_TYPE,
  previewReasonOf
}
