const { test, expect } = require('@playwright/test')
const { copyOf } = require('./helpers/journey')
const { fillTransporterAddress } = require('./helpers/transporter-address')
const {
  addressBookEntryRow,
  addressBookTypeCells,
  changeAddressBookEntryTown,
  deleteAddressBookEntry,
  filterAddressBookByType,
  startAddressBookAddress,
  viewAddressBookEntry
} = require('./helpers/address-book')
const { chooseSearchResult } = require('./helpers/search-results')
const {
  everyPageIsOnTheConvertedLayout
} = require('./helpers/converted-layout')
const {
  answerAdditionalAnimalDetails,
  answerOrigin,
  answerReasonForImport,
  answerWhatAreYouImporting,
  chooseTransporterType,
  confirmDeclaration,
  continueFromConsignmentDetails,
  enterCphNumber,
  fillArrivalTransport,
  identifyAnimals,
  openAddTransporterFromTransporter,
  previewReasonOf,
  previewTransportOf,
  reachConsignmentDetailsFromStart,
  rolesAndAddressesSection,
  statusReference,
  statusTag
} = require('./helpers/notification-pages')

const realData = require('../../app/lib/converted-heroku/real-data')
const commodities = require('../../app/lib/converted-heroku/commodities')
const {
  GBN_REFERENCE_FORMAT
} = require('../../app/lib/converted-heroku/draft-reference')

const JOURNEY_ID = 'first-notification-as-built'
const copy = copyOf(JOURNEY_ID)
const { journey } = copy
const previewData = journey.preview.data
const [speciesId] = previewData.selectedSpecies
const noteWords = journey.text.buildDifferencesNote

const shownDifferenceOf = ({ what, built, designed }) =>
  `${what} ${noteWords.built} ${built} ${noteWords.designed} ${designed}`

const noteSummaryOf = (differences) =>
  noteWords.summary.replace('{count}', String(differences.length))

const noteOn = (page, differences) =>
  page.locator('details', { hasText: noteSummaryOf(differences) })

async function openClosedBuildDifferencesNote(page, differences) {
  const note = noteOn(page, differences)
  await expect(note).toHaveJSProperty('open', false)
  await expect(
    page.getByRole('complementary', { name: noteWords.heading })
  ).toBeHidden()
  await note.getByText(noteSummaryOf(differences)).click()
  return note
}

async function expectDifferencesListedInClosedNote(page, differences) {
  const note = await openClosedBuildDifferencesNote(page, differences)
  await expect(note.getByRole('listitem')).toHaveText(
    differences.map(shownDifferenceOf)
  )
}

const expectBuildDifferencesListedInClosedNote = (page, pageId) =>
  expectDifferencesListedInClosedNote(
    page,
    copy.textOf(pageId).buildDifferences
  )

const pageIdsWithDifferences = [
  'origin-of-the-import',
  'what-are-you-importing',
  'reason-for-import',
  'consignment-details',
  'animal-identification-details',
  'additional-animal-details',
  'arrival-details',
  'transit-countries',
  'transporter-add',
  'roles-and-addresses',
  'notification-hub',
  'address-book-add'
]

const pageIdsBuiltAsDesigned = [
  'transporter',
  'upload-documents',
  'cph-number',
  'declaration',
  'notification-submitted'
]

const PICKER_SECTION_ID = 'place-of-origin'
const pickerAddressOf = (sectionId) =>
  `${copy.pageOf('consignment-address-select').path}?section=${sectionId}`
const pickerAddress = pickerAddressOf(PICKER_SECTION_ID)

const CATTLE = { search: 'cattle', speciesId }
const DOG = { search: 'Canis familiaris', speciesId: 'dog-canis-familiaris' }
const previewReason = previewReasonOf(copy.sampleAnswer)

async function chooseFirstAddressFor(page, sectionId) {
  await page.goto(pickerAddressOf(sectionId))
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

async function openFromSectionChangeAndGoBack(page, { sectionId, pageId }) {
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

const elementAfterPhaseBanner = (page) =>
  page.locator('.govuk-phase-banner + *')

const pageCopyOn = (page, copyText) =>
  page.getByRole('main').getByText(copyText)

everyPageIsOnTheConvertedLayout([JOURNEY_ID])

test.describe(`the ${JOURNEY_ID} journey`, () => {
  test('the header shows the service name and the journey’s menu items', async ({
    page
  }) => {
    await page.goto(`${copy.base}/start`)

    await expect(
      page.locator('.govuk-service-navigation__service-name')
    ).toHaveText(journey.serviceName)
    await expect(page.locator('.govuk-service-navigation__item')).toHaveText(
      journey.header.menu.links.map((link) => link.text)
    )
  })

  test('the start address opens the origin page as a draft with a GBN reference and the page file’s region of origin hint', async ({
    page
  }) => {
    await page.goto(`${copy.base}/start`)

    await copy.expectHeading(page, 'origin-of-the-import')
    await expect(statusReference(page)).toHaveText(
      new RegExp(`^${GBN_REFERENCE_FORMAT.source}$`)
    )
    await expect(statusTag(page)).toHaveText(
      copy.textOf('origin-of-the-import').notificationStatus.draft
    )
    await expect(
      pageCopyOn(page, copy.textOf('origin-of-the-import').regionOfOrigin.hint)
    ).toBeVisible()
  })
})

test.describe('the note on how each page was built', () => {
  for (const pageId of pageIdsWithDifferences) {
    test(`${pageId} shows its differences from its page file in a closed note`, async ({
      page
    }) => {
      await page.goto(`${copy.base}/start`)

      await page.goto(copy.pageOf(pageId).path)

      await copy.expectHeading(page, pageId)
      await expectBuildDifferencesListedInClosedNote(page, pageId)
    })
  }

  for (const pageId of pageIdsBuiltAsDesigned) {
    test(`${pageId} shows the built as designed words in a closed note counting no differences`, async ({
      page
    }) => {
      await page.goto(`${copy.base}/start`)

      await page.goto(copy.pageOf(pageId).path)

      await copy.expectHeading(page, pageId)
      const note = await openClosedBuildDifferencesNote(
        page,
        copy.textOf(pageId).buildDifferences
      )
      await expect(note.getByText(noteWords.builtAsDesigned)).toBeVisible()
      await expect(note.getByRole('listitem')).toHaveCount(0)
    })
  }

  test('the review, headed by the notification reference, shows its differences from its page file in a closed note', async ({
    page
  }) => {
    await page.goto(`${copy.base}/start`)
    const reference = await statusReference(page).innerText()

    await page.goto(copy.pageOf('review-notification').path)

    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      reference
    )
    await expectBuildDifferencesListedInClosedNote(page, 'review-notification')
  })

  test('the address picker shows its differences from its page file in a closed note', async ({
    page
  }) => {
    await page.goto(`${copy.base}/start`)

    await page.goto(pickerAddress)

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      copy.textOf('roles-and-addresses').sections[PICKER_SECTION_ID].heading
    )
    await expectBuildDifferencesListedInClosedNote(
      page,
      'consignment-address-select'
    )
  })

  test('the permanent address page has no note: its Back link follows the phase banner', async ({
    page
  }) => {
    await page.goto(`${copy.base}/start`)

    await page.goto(copy.pageOf('permanent-address-animals').path)

    await copy.expectHeading(page, 'permanent-address-animals')
    await expect(elementAfterPhaseBanner(page)).toHaveAttribute(
      'aria-label',
      'Back'
    )
  })

  test('the dashboard has no note: its main content follows the phase banner', async ({
    page
  }) => {
    await page.goto(copy.pageOf('dashboard').path)

    await copy.expectHeading(page, 'dashboard')
    await expect(elementAfterPhaseBanner(page)).toHaveAttribute(
      'id',
      'main-content'
    )
  })

  for (const transporterType of ['private', 'commercial']) {
    test(`the ${transporterType} transporter page shows its differences from its page file in a closed note`, async ({
      page
    }) => {
      const pageId = `transporter-add-${transporterType}`
      await page.goto(`${copy.base}/start`)
      await page.goto(copy.pageOf('transporter-add').path)

      await chooseTransporterType(page, copy, transporterType)

      await copy.expectHeading(page, pageId)
      await expectBuildDifferencesListedInClosedNote(page, pageId)
    })
  }
})

test.describe('a cattle notification from the origin of the import to the transporter', () => {
  test('shows the page files’ built words on each page and leaves the transporter for the journey’s own upload documents page', async ({
    page
  }) => {
    const portLabel = previewData.portOfEntry
    const port = realData
      .portsOfEntry()
      .find(({ name, code }) => `${name} - ${code}` === portLabel)
    const transitCountry = copy.pageSampleAnswer(
      'transit-countries',
      'transitCountrySearch'
    )
    const reason = previewReasonOf(copy.sampleAnswer)
    const chosenReason = copy
      .textOf('reason-for-import')
      .reasons.find(({ value }) => value === reason.importReason)
    await page.goto(`${copy.base}/start`)

    await copy.expectHeading(page, 'origin-of-the-import')
    await expect(
      pageCopyOn(page, copy.textOf('origin-of-the-import').regionOfOrigin.hint)
    ).toBeVisible()
    await answerOrigin(page, copy)
    await copy.expectHeading(page, 'what-are-you-importing')
    await expect(
      pageCopyOn(page, copy.textOf('what-are-you-importing').inset)
    ).toBeVisible()
    await answerWhatAreYouImporting(page, copy, {
      search: copy.pageSampleAnswer(
        'what-are-you-importing',
        'commoditySearch'
      ),
      speciesId
    })
    await copy.expectHeading(page, 'reason-for-import')
    await expect(pageCopyOn(page, chosenReason.hint)).toBeVisible()
    await answerReasonForImport(page, copy, reason)
    await copy.expectHeading(page, 'consignment-details')
    await expect(
      pageCopyOn(page, copy.textOf('consignment-details').caption)
    ).toBeVisible()
    await expect(
      page
        .getByRole('main')
        .getByText(copy.textOf('consignment-details').commonName, {
          exact: true
        })
    ).toBeVisible()
    await continueFromConsignmentDetails(page, copy, {
      speciesId,
      numberOfAnimals: previewData.numberOfAnimals[speciesId]
    })
    await copy.expectHeading(page, 'animal-identification-details')
    await expect(
      page
        .getByRole('main')
        .getByText(copy.textOf('animal-identification-details').commonName, {
          exact: true
        })
    ).toBeVisible()
    await identifyAnimals(page, copy, {
      speciesId,
      identifierSets: previewData.animalIdentifiers[speciesId]
    })
    await copy.expectHeading(page, 'additional-animal-details')
    await expect(
      pageCopyOn(
        page,
        copy.textOf('additional-animal-details').certificationPurpose.hint
      )
    ).toBeVisible()
    await answerAdditionalAnimalDetails(page, copy, {
      certificationPurpose: previewData.certificationPurpose,
      unweanedAnimals: previewData.unweanedAnimals
    })
    await copy.expectHeading(page, 'arrival-details')
    await expect(
      pageCopyOn(page, copy.textOf('arrival-details').portOfEntry.hint)
    ).toBeVisible()
    await expect(
      pageCopyOn(
        page,
        copy.textOf('arrival-details').transportIdentification.hint
      )
    ).toBeVisible()
    await chooseSearchResult(page, {
      input: page.locator('#port-of-entry'),
      text: port.name,
      resultName: portLabel
    })
    await fillArrivalTransport(
      page,
      copy,
      previewTransportOf(copy.sampleAnswer)
    )
    await page
      .getByRole('button', { name: copy.textOf('arrival-details').continue })
      .click()
    await copy.expectHeading(page, 'transit-countries')
    await expect(
      pageCopyOn(page, copy.textOf('transit-countries').intro[0])
    ).toBeVisible()
    await chooseSearchResult(page, {
      input: page.locator('#transit-country-search'),
      text: transitCountry,
      resultName: transitCountry
    })
    await page
      .getByRole('button', { name: copy.textOf('transit-countries').continue })
      .click()
    await copy.expectHeading(page, 'transporter')
    await expect(
      pageCopyOn(page, copy.textOf('transporter').intro)
    ).toBeVisible()

    await page
      .getByRole('button', { name: copy.textOf('transporter').continue })
      .click()

    await expect(page).toHaveURL(copy.pageOf('upload-documents').path)
    await copy.expectHeading(page, 'upload-documents')
  })
})

test.describe('a cattle notification from the roles and addresses to the dashboard', () => {
  test('shows the built roles links and review heading, submits, and opens the submitted notification read only from the journey’s dashboard', async ({
    page
  }) => {
    const roles = copy.textOf('roles-and-addresses')
    const review = copy.textOf('review-notification')
    const headerWords = review.recordHeader
    await reachConsignmentDetailsFromStart(page, copy, {
      ...CATTLE,
      reason: previewReason
    })
    const reference = await statusReference(page).innerText()
    await continueFromConsignmentDetails(page, copy, {
      speciesId,
      numberOfAnimals: previewData.numberOfAnimals[speciesId]
    })

    await chooseFirstAddressFor(page, PICKER_SECTION_ID)

    await expect(pageCopyOn(page, roles.intro)).toBeVisible()
    await expect(
      page
        .locator('.app-roles-and-addresses-page__selected-address + p')
        .first()
        .getByRole('link')
    ).toHaveText([roles.change, roles.editDetails])

    await page.getByRole('button', { name: roles.continue }).click()

    const recordHeading = page.locator('h1.app-record-header__reference')
    await expect(recordHeading).toContainText(reference)
    await expect(recordHeading.locator('.govuk-tag--blue')).toHaveText(
      headerWords.statuses.draft
    )
    await expect(page.locator('.govuk-button-group').first()).toHaveText(
      new RegExp(
        `${headerWords.actions.copyAsNew}\\s+${headerWords.actions.delete}`
      )
    )
    await expect(page.locator('.app-record-header__date')).toHaveText(
      `${headerWords.dateCreated} ${headerWords.dateCreatedValue}`
    )
    await expect(page.locator('.app-import-reference__row')).toHaveText([
      `${headerWords.importReference.notificationReference} ${reference}`,
      `${headerWords.importReference.customsDocumentCode} ${headerWords.importReference.customsDocumentCodeValue}`
    ])
    await expect(
      page.locator('.app-review-notification-page__section-heading')
    ).toHaveText(Object.values(review.sections))
    const cattle = commodities.speciesMatchOf(speciesId)
    const goodsSection = page.getByRole('region', {
      name: review.sections.goods
    })
    await expect(
      goodsSection.locator('.app-review-card__title-text')
    ).toHaveText([cattle.commodity.code, review.additionalDetails.title])
    await expect(
      goodsSection.locator('.app-review-card__group-heading')
    ).toHaveText([cattle.species.label])

    await confirmDeclaration(page, copy)
    await copy.expectHeading(page, 'notification-submitted')
    await page
      .getByRole('link', {
        name: copy.textOf('notification-submitted').amend.dashboard
      })
      .click()
    await copy.expectHeading(page, 'dashboard')
    await expect(
      page.locator('.app-dashboard-notification-card__reference').first()
    ).toHaveText(reference)
    await page
      .locator('.app-dashboard-notification-card')
      .first()
      .getByRole('link', { name: copy.textOf('dashboard').card.view })
      .click()

    await expect(page).toHaveURL(
      new RegExp(
        `^[^?]*${copy.pageOf('review-notification').path}\\?submitted=`
      )
    )
    await expect(page.locator('.app-record-header h1 + *')).toHaveClass(
      /app-record-header__date/
    )
  })
})

test.describe('the overview, the address picker, and the CPH number and permanent address pages', () => {
  test('the overview shows the page file’s task list heading and its sections up to the addresses', async ({
    page
  }) => {
    const overview = copy.textOf('notification-hub')
    await page.goto(`${copy.base}/start`)

    await page.goto(copy.pageOf('notification-hub').path)

    await expect(pageCopyOn(page, overview.tasklistHeading)).toBeVisible()
    await expect(
      page.locator('.app-notification-hub-section__heading')
    ).toHaveText(Object.values(overview.sections).map(({ title }) => title))
  })

  test('the address picker puts Add a new address beside its heading, opening the journey’s own address details page, and offers View on each row', async ({
    page
  }) => {
    const picker = copy.textOf('consignment-address-select')
    await page.goto(`${copy.base}/start`)

    await page.goto(pickerAddress)

    const addButton = page
      .locator('.app-consignment-address-select-page__title-row')
      .getByRole('button', { name: picker.addAddress })
    await expect(addButton).toHaveAttribute(
      'href',
      `${copy.pageOf('address-book-lookup').path}?from=${PICKER_SECTION_ID}`
    )
    await expect(
      page.locator('[data-row-filter-row]').first().getByRole('link')
    ).toHaveText(
      `${picker.table.viewDetails.text} ${picker.table.viewDetails.hiddenText}`
    )
  })

  test('cph-number, opened from its section’s Change on roles and addresses, goes back to it', async ({
    page
  }) => {
    const [county, parish, holding] = previewData.cphNumber.split('/')
    await reachConsignmentDetailsFromStart(page, copy, {
      ...CATTLE,
      reason: previewReason
    })
    await continueFromConsignmentDetails(page, copy, {
      speciesId,
      numberOfAnimals: previewData.numberOfAnimals[speciesId]
    })
    await enterCphNumber(page, copy, { county, parish, holding })
    await copy.expectHeading(page, 'roles-and-addresses')

    await openFromSectionChangeAndGoBack(page, {
      sectionId: 'cph',
      pageId: 'cph-number'
    })
  })

  test('permanent-address-animals, opened from its section’s Change on roles and addresses, goes back to it', async ({
    page
  }) => {
    await reachConsignmentDetailsFromStart(page, copy, {
      ...DOG,
      reason: previewReason
    })
    await continueFromConsignmentDetails(page, copy, {
      speciesId: DOG.speciesId,
      numberOfAnimals: '1'
    })
    await chooseFirstAddressFor(page, 'place-of-destination')
    await rolesAndAddressesSection(page, copy, 'permanent-address')
      .getByRole('link', {
        name: copy.textOf('roles-and-addresses').sections['permanent-address']
          .addLink
      })
      .click()
    const permanentAddress = copy.textOf('permanent-address-animals')
    await page
      .getByRole('radio', { name: permanentAddress.sameAsDestination })
      .check()
    await page.getByRole('button', { name: permanentAddress.continue }).click()
    await copy.expectHeading(page, 'roles-and-addresses')

    await openFromSectionChangeAndGoBack(page, {
      sectionId: 'permanent-address',
      pageId: 'permanent-address-animals'
    })
  })
})

test.describe('adding a transporter', () => {
  test('the add a transporter page shows the page file’s warning', async ({
    page
  }) => {
    await page.goto(`${copy.base}/start`)

    await openAddTransporterFromTransporter(page, copy)

    await expect(
      pageCopyOn(page, copy.textOf('transporter-add').warning)
    ).toBeVisible()
  })

  test('a private transporter saved returns to the transporter with it chosen', async ({
    page
  }) => {
    const privateWords = copy.textOf('transporter-add-private')
    await page.goto(`${copy.base}/start`)
    await openAddTransporterFromTransporter(page, copy)
    await chooseTransporterType(page, copy, 'private')
    await copy.expectHeading(page, 'transporter-add-private')
    await fillTransporterAddress(page, privateWords.fields, {
      nameOrOrganisation: 'Jo Haulier',
      addressLine1: '2 Mill Lane',
      townOrCity: 'York',
      postcode: 'YO1 1AA',
      email: 'jo@example.com',
      phone: '01904 000000'
    })

    await page.getByRole('button', { name: privateWords.continue }).click()

    await copy.expectHeading(page, 'transporter')
    await expect(page.getByRole('radio', { name: /Jo Haulier/ })).toBeChecked()
  })

  test('a commercial transporter saved returns to the transporter with it chosen', async ({
    page
  }) => {
    const commercialWords = copy.textOf('transporter-add-commercial')
    const { fields } = commercialWords
    await page.goto(`${copy.base}/start`)
    await openAddTransporterFromTransporter(page, copy)
    await chooseTransporterType(page, copy, 'commercial')
    await copy.expectHeading(page, 'transporter-add-commercial')
    await page.getByLabel(fields.authorisationNumber).fill('NI-AUTH-001')
    await fillTransporterAddress(page, fields, {
      nameOrOrganisation: 'Kent Haulage',
      addressLine1: '4 Dock Road',
      townOrCity: 'Belfast',
      postcode: 'BT1 1AA',
      email: 'k@example.com',
      phone: '02890 000000'
    })

    await page.getByRole('button', { name: commercialWords.continue }).click()

    await copy.expectHeading(page, 'transporter')
    await expect(
      page.getByRole('radio', { name: /Kent Haulage/ })
    ).toBeChecked()
  })
})

const ADDED_ADDRESS = {
  nameOrOrganisation: 'Hill farm',
  addressLine1: '1 High Street',
  townOrCity: 'Leeds',
  postcode: 'LS1 1AA',
  email: 'hill@example.com',
  phone: '01132 000000'
}

const lookupHeading = (page) => page.getByRole('heading', { level: 1 })

async function fillAddedAddress(page) {
  await fillTransporterAddress(
    page,
    copy.textOf('address-book-lookup').manualFields,
    ADDED_ADDRESS
  )
}

test.describe('the header', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`${copy.base}/start`)
  })

  test('the header’s Address book opens the journey’s address book, which has no note: its main content follows the phase banner', async ({
    page
  }) => {
    const addressBookLink = journey.header.menu.links.find(
      ({ href }) => href === 'address-book'
    )

    await page.getByRole('link', { name: addressBookLink.text }).click()

    await expect(page).toHaveURL(copy.pageOf('address-book').path)
    await copy.expectHeading(page, 'address-book')
    await expect(elementAfterPhaseBanner(page)).toHaveAttribute(
      'id',
      'main-content'
    )
  })
})

test.describe('the address book', () => {
  const ENTRY_NAME = 'Tech Imports Ltd'
  const SHOWN_ENTRY_NAME = 'Tech imports ltd'
  const ENTRY_TYPE = 'place-of-destination'
  const words = copy.textOf('address-book')

  test.beforeEach(async ({ page }) => {
    await page.goto(copy.pageOf('address-book').path)
  })

  test('the type filter narrows the list to the entries of that type', async ({
    page
  }) => {
    await filterAddressBookByType(page, copy, ENTRY_TYPE)

    const typeCells = addressBookTypeCells(page)
    await expect(typeCells.first()).toBeVisible()
    for (const cell of await typeCells.all()) {
      await expect(cell).toContainText(words.addressTypeLabels[ENTRY_TYPE])
    }
  })

  test('an entry changed to another town shows that town on its view, with the updated banner', async ({
    page
  }) => {
    await changeAddressBookEntryTown(page, copy, ENTRY_NAME, 'Testville')

    await expect(
      page.getByText(words.banner.updated.replace('{name}', SHOWN_ENTRY_NAME))
    ).toBeVisible()
    await viewAddressBookEntry(page, copy, ENTRY_NAME)
    await expect(
      page.locator('.app-address-book-view-page__summary-list')
    ).toContainText('Testville')
  })

  test('an entry deleted is gone from the list, with the deleted banner', async ({
    page
  }) => {
    await deleteAddressBookEntry(page, copy, ENTRY_NAME)

    await expect(
      page.getByText(words.banner.deleted.replace('{name}', SHOWN_ENTRY_NAME))
    ).toBeVisible()
    await expect(addressBookEntryRow(page, ENTRY_NAME)).toHaveCount(0)
  })

  test('the view page shows the entry with its page file’s Edit and Delete, and has no note: its Back link follows the phase banner', async ({
    page
  }) => {
    const viewWords = copy.textOf('address-book-view')

    await viewAddressBookEntry(page, copy, ENTRY_NAME)

    await expect(
      page.getByRole('button', { name: viewWords.edit })
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: viewWords.delete })
    ).toBeVisible()
    await expect(elementAfterPhaseBanner(page)).toHaveAttribute(
      'aria-label',
      'Back'
    )
  })

  test('the delete page shows its page file’s confirm button, and has no note: its Back link follows the phase banner', async ({
    page
  }) => {
    await viewAddressBookEntry(page, copy, ENTRY_NAME)

    await page
      .getByRole('button', { name: copy.textOf('address-book-view').delete })
      .click()

    await expect(
      page.getByRole('button', { name: copy.textOf('delete-address').confirm })
    ).toBeVisible()
    await expect(elementAfterPhaseBanner(page)).toHaveAttribute(
      'aria-label',
      'Back'
    )
  })
})

test.describe('adding an address from the address book', () => {
  const lookupWords = copy.textOf('address-book-lookup')
  const addWords = copy.textOf('address-book-add')

  test.beforeEach(async ({ page }) => {
    await page.goto(`${copy.base}/start`)
  })

  test('the add page offers the page file’s three groups with their hints, and refuses Continue with none chosen', async ({
    page
  }) => {
    await page.goto(copy.pageOf('address-book-add').path)

    await copy.expectHeading(page, 'address-book-add')
    for (const option of addWords.categoryOptions) {
      await expect(
        page.getByRole('radio', { name: option.text, exact: true })
      ).toHaveAccessibleDescription(option.hint)
    }
    await page.getByRole('button', { name: addWords.continue }).click()

    await expect(
      page.getByRole('link', { name: addWords.errors.addressCategory })
    ).toBeVisible()
  })

  test('Origin or Consignor opens the details page with its caption, heading, name label, origin uses and address book note, refuses no use, and saves with Consignor to the address book', async ({
    page
  }) => {
    await startAddressBookAddress(page, copy, 'origin-and-consignor')

    await expect(lookupHeading(page)).toHaveText(lookupWords.headings.add)
    await expect(pageCopyOn(page, lookupWords.caption)).toBeVisible()
    await expect(
      page.getByLabel(lookupWords.manualFields.nameOrOrganisation, {
        exact: true
      })
    ).toBeVisible()
    await expect(
      page.getByRole('group', { name: lookupWords.uses.legend })
    ).toBeVisible()
    await expectDifferencesListedInClosedNote(
      page,
      lookupWords.buildDifferencesOpenedFrom.addressBook
    )
    await fillAddedAddress(page)
    await page.getByRole('button', { name: lookupWords.save.add }).click()
    await expect(
      page.getByRole('link', { name: lookupWords.errors.addressUses })
    ).toBeVisible()

    await page
      .getByRole('checkbox', { name: lookupWords.uses.options.consignor })
      .check()
    await page.getByRole('button', { name: lookupWords.save.add }).click()

    await copy.expectHeading(page, 'address-book')
    await expect(
      page.getByText(
        copy
          .textOf('address-book')
          .banner.added.replace('{name}', ADDED_ADDRESS.nameOrOrganisation)
      )
    ).toBeVisible()
    await expect(
      addressBookEntryRow(page, ADDED_ADDRESS.nameOrOrganisation)
    ).toHaveCount(1)
  })

  test('Destination, Consignee or Importer opens the details page, not find address, with the found legend', async ({
    page
  }) => {
    await startAddressBookAddress(page, copy, 'destination-consignee-importer')

    await expect(page).toHaveURL(copy.pageOf('address-book-lookup').path)
    await expect(
      page.getByRole('group', { name: lookupWords.uses.legendFound })
    ).toBeVisible()
  })

  test('Transporter opens add a transporter, whose Back opens the add page, and a private transporter, under the page file’s Cancel words, saved returns to the address book with the added banner', async ({
    page
  }) => {
    const privateWords = copy.textOf('transporter-add-private')
    await startAddressBookAddress(page, copy, 'transporter')
    await copy.expectHeading(page, 'transporter-add')

    await page
      .getByRole('navigation', { name: 'Back' })
      .getByRole('link')
      .click()
    await copy.expectHeading(page, 'address-book-add')
    await page
      .getByRole('radio', {
        name: addWords.categoryOptions.find(
          ({ value }) => value === 'transporter'
        ).text,
        exact: true
      })
      .check()
    await page.getByRole('button', { name: addWords.continue }).click()
    await chooseTransporterType(page, copy, 'private')
    await expect(
      page.getByRole('button', { name: privateWords.cancelToAddressBook })
    ).toBeVisible()
    await fillTransporterAddress(page, privateWords.fields, {
      ...ADDED_ADDRESS,
      nameOrOrganisation: 'Jo haulier'
    })
    await page.getByRole('button', { name: privateWords.continue }).click()

    await copy.expectHeading(page, 'address-book')
    await expect(
      page.getByText(
        copy.textOf('address-book').banner.added.replace('{name}', 'Jo haulier')
      )
    ).toBeVisible()
  })
})

test.describe('adding an address from the address picker', () => {
  const lookupWords = copy.textOf('address-book-lookup')
  const sectionAddWords = lookupWords.sectionAdd
  const pickerWords = copy.textOf('consignment-address-select')
  const addedRow = (page) =>
    page.locator('[data-row-filter-row]', {
      hasText: ADDED_ADDRESS.nameOrOrganisation
    })

  test.beforeEach(async ({ page }) => {
    await page.goto(`${copy.base}/start`)
    await page.goto(pickerAddress)
    await page.getByRole('button', { name: pickerWords.addAddress }).click()
  })

  test('the details page shows the status, the other uses offering Consignor with the hint naming the place of origin, and the section note', async ({
    page
  }) => {
    await expect(statusTag(page)).toHaveText(
      lookupWords.notificationStatus.draft
    )
    const otherUses = page.getByRole('group', {
      name: sectionAddWords.uses.legend
    })
    await expect(otherUses.getByRole('checkbox')).toHaveCount(1)
    await expect(
      otherUses.getByRole('checkbox', {
        name: sectionAddWords.uses.options.consignor
      })
    ).toBeVisible()
    await expect(otherUses).toHaveAccessibleDescription(
      sectionAddWords.uses.hint.replace('{use}', 'Place of origin')
    )
    await expectDifferencesListedInClosedNote(
      page,
      lookupWords.buildDifferencesOpenedFrom.section
    )
  })

  test('Save and select returns to the picker with the success banner and the address chosen', async ({
    page
  }) => {
    await fillAddedAddress(page)

    await page
      .getByRole('button', { name: sectionAddWords.save.select })
      .click()

    await expect(page).toHaveURL(pickerAddress)
    await expect(
      page.getByText(
        pickerWords.addedBanner.replace(
          '{name}',
          ADDED_ADDRESS.nameOrOrganisation
        )
      )
    ).toBeVisible()
    await expect(addedRow(page).getByRole('radio')).toBeChecked()
  })

  test('Save and return to address page returns to the picker with the success banner and the address not chosen', async ({
    page
  }) => {
    await fillAddedAddress(page)

    await page
      .getByRole('button', { name: sectionAddWords.save.return })
      .click()

    await expect(page).toHaveURL(pickerAddress)
    await expect(
      page.getByText(
        pickerWords.addedBanner.replace(
          '{name}',
          ADDED_ADDRESS.nameOrOrganisation
        )
      )
    ).toBeVisible()
    await expect(addedRow(page).getByRole('radio')).not.toBeChecked()
  })

  test('the Cancel link opens the overview', async ({ page }) => {
    await page.getByRole('link', { name: sectionAddWords.cancel }).click()

    await expect(page).toHaveURL(copy.pageOf('notification-hub').path)
  })
})
