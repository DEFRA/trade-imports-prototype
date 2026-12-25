const { test, expect } = require('@playwright/test')
const { copyOf } = require('./helpers/journey')
const { fillTransporterAddress } = require('./helpers/transporter-address')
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
  continueFromConsignmentDetails,
  fillArrivalTransport,
  identifyAnimals,
  openAddTransporterFromTransporter,
  previewReasonOf,
  previewTransportOf,
  statusReference,
  statusTag
} = require('./helpers/notification-pages')

const realData = require('../../app/lib/converted-heroku/real-data')
const {
  GBN_REFERENCE_FORMAT
} = require('../../app/lib/converted-heroku/draft-reference')

const JOURNEY_ID = 'first-notification-as-built'
const copy = copyOf(JOURNEY_ID)
const { journey } = copy
const previewData = journey.preview.data
const [speciesId] = previewData.selectedSpecies
const noteWords = journey.text.buildDifferencesNote

const textOf = (pageId) => copy.pageOf(pageId).content.text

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

async function expectBuildDifferencesListedInClosedNote(page, pageId) {
  const differences = textOf(pageId).buildDifferences
  const note = await openClosedBuildDifferencesNote(page, differences)
  await expect(note.getByRole('listitem')).toHaveText(
    differences.map(shownDifferenceOf)
  )
}

const pageIdsWithDifferences = [
  'origin-of-the-import',
  'what-are-you-importing',
  'reason-for-import',
  'consignment-details',
  'animal-identification-details',
  'additional-animal-details',
  'arrival-details',
  'transit-countries',
  'transporter-add'
]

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
      textOf('origin-of-the-import').notificationStatus.draft
    )
    await expect(
      pageCopyOn(page, textOf('origin-of-the-import').regionOfOrigin.hint)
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

  test('the transporter page shows the built as designed words in a closed note counting no differences', async ({
    page
  }) => {
    await page.goto(`${copy.base}/start`)

    await page.goto(copy.pageOf('transporter').path)

    await copy.expectHeading(page, 'transporter')
    const note = await openClosedBuildDifferencesNote(
      page,
      textOf('transporter').buildDifferences
    )
    await expect(note.getByText(noteWords.builtAsDesigned)).toBeVisible()
    await expect(note.getByRole('listitem')).toHaveCount(0)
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
  test('shows the page files’ built words on each page and leaves the transporter for the upload documents address the journey declares', async ({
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
    const chosenReason = textOf('reason-for-import').reasons.find(
      ({ value }) => value === reason.importReason
    )
    await page.goto(`${copy.base}/start`)

    await copy.expectHeading(page, 'origin-of-the-import')
    await expect(
      pageCopyOn(page, textOf('origin-of-the-import').regionOfOrigin.hint)
    ).toBeVisible()
    await answerOrigin(page, copy)
    await copy.expectHeading(page, 'what-are-you-importing')
    await expect(
      pageCopyOn(page, textOf('what-are-you-importing').inset)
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
      pageCopyOn(page, textOf('consignment-details').caption)
    ).toBeVisible()
    await expect(
      page
        .getByRole('main')
        .getByText(textOf('consignment-details').commonName, { exact: true })
    ).toBeVisible()
    await continueFromConsignmentDetails(page, copy, {
      speciesId,
      numberOfAnimals: previewData.numberOfAnimals[speciesId]
    })
    await copy.expectHeading(page, 'animal-identification-details')
    await expect(
      page
        .getByRole('main')
        .getByText(textOf('animal-identification-details').commonName, {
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
        textOf('additional-animal-details').certificationPurpose.hint
      )
    ).toBeVisible()
    await answerAdditionalAnimalDetails(page, copy, {
      certificationPurpose: previewData.certificationPurpose,
      unweanedAnimals: previewData.unweanedAnimals
    })
    await copy.expectHeading(page, 'arrival-details')
    await expect(
      pageCopyOn(page, textOf('arrival-details').portOfEntry.hint)
    ).toBeVisible()
    await expect(
      pageCopyOn(page, textOf('arrival-details').transportIdentification.hint)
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
      .getByRole('button', { name: textOf('arrival-details').continue })
      .click()
    await copy.expectHeading(page, 'transit-countries')
    await expect(
      pageCopyOn(page, textOf('transit-countries').intro[0])
    ).toBeVisible()
    await chooseSearchResult(page, {
      input: page.locator('#transit-country-search'),
      text: transitCountry,
      resultName: transitCountry
    })
    await page
      .getByRole('button', { name: textOf('transit-countries').continue })
      .click()
    await copy.expectHeading(page, 'transporter')
    await expect(pageCopyOn(page, textOf('transporter').intro)).toBeVisible()

    await page
      .getByRole('button', { name: textOf('transporter').continue })
      .click()

    await expect(page).toHaveURL(copy.pageOf('transporter').next[0].goto)
  })
})

test.describe('adding a transporter', () => {
  test('the add a transporter page shows the page file’s warning', async ({
    page
  }) => {
    await page.goto(`${copy.base}/start`)

    await openAddTransporterFromTransporter(page, copy)

    await expect(
      pageCopyOn(page, textOf('transporter-add').warning)
    ).toBeVisible()
  })

  test('a private transporter saved returns to the transporter with it chosen', async ({
    page
  }) => {
    const privateWords = textOf('transporter-add-private')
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
    const commercialWords = textOf('transporter-add-commercial')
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
