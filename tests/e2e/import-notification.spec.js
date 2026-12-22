const { test, expect } = require('@playwright/test')
const { copyOf, hasJourney } = require('./helpers/journey')
const {
  everyPageIsOnTheConvertedLayout
} = require('./helpers/converted-layout')
const { fillTransporterAddress } = require('./helpers/transporter-address')
const {
  ADDRESSES_AT_POSTCODE,
  FOUND_ADDRESS_CONTACT,
  POSTCODE_WITH_ADDRESSES
} = require('./helpers/postcode-lookup')
const northernIrelandTransporters = require('../../app/data/converted-heroku/transporters-northern-ireland.json')
const greatBritainTransporters = require('../../app/data/converted-heroku/transporters-great-britain.json')
const transporterContactDetails = require('../../app/data/converted-heroku/transporter-contact-details.json')
const { exampleTemplates } = require('../../app/lib/converted-heroku/templates')

const journeyId = 'import-notification'
const present = hasJourney(journeyId)
const { base, expectHeading, expectOnPage, heading, journey, pageOf, text } =
  present ? copyOf(journeyId) : {}

const PRIVATE_TRANSPORTER_NAME =
  transporterContactDetails['aberdeen-livestock'].name

const typeListHeading = (transporterType) =>
  text('transporter', 'typeLists')[transporterType].heading

const successBanner = (page) =>
  page.locator('.govuk-notification-banner--success')

const backLink = (page) => page.getByRole('link', { name: 'Back' })

const transporterRow = (page, name) =>
  page.getByRole('row').filter({ hasText: name })

const [exampleTemplate] = exampleTemplates()

async function chooseLiveAnimals(page) {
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
}

const statusReference = (page) =>
  page.locator('.app-notification-status__reference').first()

const statusTag = (page) => page.locator('.app-notification-status .govuk-tag')

async function referenceShownOnOverview(page) {
  const [reference] = (await statusReference(page).textContent()).match(
    /GBN-[A-Z0-9-]+/
  )
  return reference
}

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

    await chooseLiveAnimals(page)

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
    await chooseLiveAnimals(page)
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

test.describe('import notification dashboards', () => {
  test.skip(!present, `the ${journeyId} journey has been removed`)

  const notificationCard = (page, reference) =>
    page.getByRole('article', {
      name: `${journey.text.dashboard.card.notification} ${reference}`
    })

  async function startLiveAnimalsNotification(page) {
    await page.goto(`${base}/create-notification`)
    await chooseLiveAnimals(page)
    await expectOnPage(page, 'origin-of-the-import')
  }

  test('the home shows a section for each import type and opens the live animals dashboard', async ({
    page
  }) => {
    const sections = text('home', 'sections')
    await page.goto(pageOf('home').path)

    await expect(
      page.getByRole('main').getByRole('heading', { level: 2 })
    ).toHaveText(sections.map(({ heading }) => heading))
    await page
      .getByRole('link', {
        name: `${text('home', 'viewDashboard')} ${sections[0].viewDashboardSuffix}`
      })
      .click()
    await expectOnPage(page, 'live-animals')
  })

  test('a notification left at the overview is listed under Draft and Amend on the live animals dashboard', async ({
    page
  }) => {
    await startLiveAnimalsNotification(page)
    await page.goto(pageOf('notification-hub').path)
    const reference = await referenceShownOnOverview(page)

    await page.goto(`${pageOf('live-animals').path}?tab=drafts`)

    await expect(notificationCard(page, reference)).toBeVisible()
  })

  async function submitLiveAnimalsNotification(page) {
    await startLiveAnimalsNotification(page)
    await page.goto(pageOf('notification-hub').path)
    const reference = await referenceShownOnOverview(page)
    await page.goto(pageOf('declaration').path)
    await page.getByRole('checkbox').check()
    await page
      .getByRole('button', { name: text('declaration', 'continue') })
      .click()
    await expectOnPage(page, 'notification-submitted')
    return reference
  }

  test('a submitted notification is listed under Submitted and its View opens its review read only', async ({
    page
  }) => {
    const reference = await submitLiveAnimalsNotification(page)

    await page.goto(pageOf('live-animals').path)
    await notificationCard(page, reference)
      .getByRole('link', { name: journey.text.dashboard.card.view })
      .click()

    await expectOnPage(page, 'review-notification', `reference=${reference}`)
    const recordHeader = text('review-notification', 'recordHeader')
    await page.getByRole('button', { name: recordHeader.actionsMenu }).click()
    await expect(
      page.getByRole('button', { name: recordHeader.actions.amend })
    ).toBeVisible()
    await expect(
      page.getByRole('link', {
        name: text('review-notification', 'cardText').change
      })
    ).toHaveCount(0)
  })

  test('amending a submitted notification asks to confirm, opens its review as Amend, and the cancel dialog returns to its review', async ({
    page
  }) => {
    const reference = await submitLiveAnimalsNotification(page)
    const statusWords = journey.text.notificationStatus

    await page.goto(
      `${pageOf('amend-notification').path}?reference=${reference}`
    )
    await expectHeading(page, 'amend-notification')
    await page
      .getByRole('button', { name: text('amend-notification', 'confirm') })
      .click()
    await expectOnPage(page, 'review-notification')
    await expect(statusTag(page)).toHaveText(statusWords.amend)
    await page.waitForLoadState()
    await page
      .getByRole('main')
      .getByRole('button', { name: statusWords.cancelAmend })
      .click()
    const dialog = page.getByRole('dialog', {
      name: statusWords.cancelAmendDialog.heading
    })
    await expect(dialog).toBeVisible()
    await dialog
      .getByRole('link', { name: statusWords.cancelAmendDialog.confirm })
      .click()

    await expectOnPage(page, 'review-notification', `reference=${reference}`)
  })

  test('the review of an amend keeps its title until an answer changes, then asks to review before re-submitting', async ({
    page
  }) => {
    const reference = await submitLiveAnimalsNotification(page)
    const reviewHeading = page.getByRole('heading', { level: 1 })

    await page.goto(
      `${pageOf('amend-notification').path}?reference=${reference}`
    )
    await page
      .getByRole('button', { name: text('amend-notification', 'confirm') })
      .click()
    await expectOnPage(page, 'review-notification')
    await expect(reviewHeading).toHaveText(heading('review-notification'))
    await page.goto(pageOf('origin-of-the-import').path)
    await page
      .getByLabel(text('origin-of-the-import', 'internalReference').label)
      .fill('AMENDED-REF-1')
    await page
      .getByRole('button', {
        name: journey.text.formActions.amend.saveAndReturn,
        exact: true
      })
      .click()

    await expectOnPage(page, 'review-notification')
    await expect(reviewHeading).toHaveText(
      text('review-notification', 'amend').changedHeading
    )
  })

  test('copying a submitted notification as new opens the overview of a new draft', async ({
    page
  }) => {
    const reference = await submitLiveAnimalsNotification(page)

    await page.goto(`${pageOf('copy-as-new').path}?reference=${reference}`)

    await expectOnPage(page, 'notification-hub')
    await expect(statusReference(page)).not.toHaveText(
      new RegExp(`${reference}$`)
    )
    await expect(statusTag(page)).toHaveText(
      journey.text.notificationStatus.draft
    )
  })

  async function startTemplateNamed(page, name) {
    await page.goto(pageOf('templates').path)
    await page
      .getByRole('button', { name: text('templates', 'createTemplate') })
      .click()
    await expectOnPage(page, 'notification-type')
    await chooseLiveAnimals(page)
    await expectOnPage(page, 'create-template')
    await page.getByRole('textbox').fill(name)
    await page
      .getByRole('button', { name: text('create-template', 'saveAndContinue') })
      .click()
    await expectOnPage(page, 'origin-of-the-import')
  }

  const templatesBanner = (page) => page.getByRole('main').getByRole('alert')

  test('a template made from the templates list is saved from its review, listed under the saved banner, then deleted', async ({
    page
  }) => {
    const name = 'Cattle from France'
    await startTemplateNamed(page, name)

    await page.goto(pageOf('notification-hub').path)
    await expect(
      page.getByRole('heading', {
        name: text('notification-hub', 'template').tasklistHeading
      })
    ).toBeVisible()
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
    await expect(templatesBanner(page)).toContainText(
      text('templates', 'saved').replace('{name}', name)
    )
    await page
      .getByRole('article', { name })
      .getByRole('link', { name: text('templates', 'reviewTemplate') })
      .click()
    await expect(page).toHaveURL(
      new RegExp(`${pageOf('view-template').path}\\?`)
    )
    await page
      .getByRole('button', { name: text('view-template', 'delete') })
      .click()
    await expect(page).toHaveURL(
      new RegExp(`${pageOf('delete-template').path}\\?`)
    )
    await page
      .getByRole('button', { name: journey.text.deleteConfirmation.confirm })
      .click()
    await expectOnPage(page, 'templates')
    await expect(templatesBanner(page)).toContainText(
      text('templates', 'deleted').replace('{name}', name)
    )
  })

  test('a template being made is discarded from its review, with the deleted banner on the templates list', async ({
    page
  }) => {
    const name = 'Discarded cattle'
    await startTemplateNamed(page, name)

    await page.goto(pageOf('review-notification').path)
    await page
      .getByRole('button', {
        name: text('review-notification', 'deleteNotification')
      })
      .click()
    await expectOnPage(page, 'discard-template')
    await page
      .getByRole('button', { name: journey.text.deleteConfirmation.confirm })
      .click()

    await expectOnPage(page, 'templates')
    await expect(templatesBanner(page)).toContainText(
      text('templates', 'deleted').replace('{name}', name)
    )
  })

  test('using a template opens the review of a draft with its answers', async ({
    page
  }) => {
    await page.goto(pageOf('templates').path)
    await page
      .getByRole('article', { name: exampleTemplate.title })
      .getByRole('link', { name: text('templates', 'useTemplate') })
      .click()

    await expectOnPage(page, 'review-notification')
    await expect(statusTag(page)).toHaveText(
      journey.text.notificationStatus.draft
    )
    await expect(page.getByRole('main')).toContainText(
      exampleTemplate.review.countryOfOrigin
    )
  })

  test('saving a changed section of a template returns to the template under the updated banner, which goes after 5 seconds', async ({
    page
  }) => {
    await page.goto(
      `${pageOf('view-template').path}?template=${exampleTemplate.id}`
    )
    await page
      .getByRole('link', { name: text('view-template', 'change') })
      .first()
      .click()
    await expectOnPage(page, 'origin-of-the-import')
    await page.waitForLoadState()
    await page
      .getByRole('searchbox', {
        name: text('origin-of-the-import', 'country').searchPlaceholder
      })
      .fill('France')
    await page.getByRole('button', { name: 'France', exact: true }).click()

    await page
      .getByRole('button', {
        name: journey.text.formActions.templateSection.saveAndReturn,
        exact: true
      })
      .click()

    await expectOnPage(page, 'view-template', `template=${exampleTemplate.id}`)
    await expect(successBanner(page)).toContainText(
      text('view-template', 'updated').replace('{name}', exampleTemplate.title)
    )
    await expect(successBanner(page)).toHaveCount(0, { timeout: 8000 })
  })

  test('the transporter shortcut opens the overview, whose transporter task asks the transporter type', async ({
    page
  }) => {
    await page.goto(pageOf('transporter-shortcut').path)
    await expectOnPage(page, 'notification-hub')

    await page.goto(pageOf('transporter').path)

    await expectOnPage(page, 'transporter-type')
  })
})

test.describe('import notification address book with the postcode lookup', () => {
  test.skip(!present, `the ${journeyId} journey has been removed`)

  const addressesListed = (page) =>
    page
      .getByLabel(text('find-address-select', 'selectLabel'))
      .locator('option')
      .allTextContents()

  async function findAddressesAtPostcode(page) {
    await page
      .getByLabel(text('find-address', 'postcodeLabel'))
      .fill(POSTCODE_WITH_ADDRESSES)
    await page
      .getByRole('button', { name: text('find-address', 'find') })
      .click()
    await expectHeading(page, 'find-address-select')
  }

  async function startAddingAddressOfCategory(page, categoryValue) {
    await page.goto(pageOf('address-book').path)
    await page
      .getByRole('button', { name: text('address-book', 'addAddress') })
      .click()
    await expectOnPage(page, 'address-book-add')
    await page
      .getByLabel(
        text('address-book-add', 'categoryOptions').find(
          ({ value }) => value === categoryValue
        ).text
      )
      .check()
    await page
      .getByRole('button', { name: text('address-book-add', 'continue') })
      .click()
  }

  const expectedAddresses = () =>
    ADDRESSES_AT_POSTCODE.map(
      (address) => `${address}, ${POSTCODE_WITH_ADDRESSES}`
    )

  test('adding a destination address to the address book lists the addresses at the postcode', async ({
    page
  }) => {
    await startAddingAddressOfCategory(page, 'destination-consignee-importer')
    await expectOnPage(page, 'find-address')

    await findAddressesAtPostcode(page)

    expect((await addressesListed(page)).slice(1)).toEqual(expectedAddresses())
  })

  test('adding a branch address through the postcode lookup lists it by name in the address book under the added banner', async ({
    page
  }) => {
    const [chosenAddress] = expectedAddresses()
    const details = text('address-book-lookup', 'foundAddressFields')
    const { name, email, phone } = FOUND_ADDRESS_CONTACT
    await startAddingAddressOfCategory(page, 'branch')
    await findAddressesAtPostcode(page)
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
    await expect(page.getByRole('cell', { name, exact: true })).toBeVisible()
    await expect(page.locator('.govuk-notification-banner')).toContainText(
      text('address-book', 'banner').added.replace('{name}', name)
    )
  })

  test('adding a consignee address from the consignee form lists the addresses at the postcode', async ({
    page
  }) => {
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

    await findAddressesAtPostcode(page)

    expect((await addressesListed(page)).slice(1)).toEqual(expectedAddresses())
  })
})
