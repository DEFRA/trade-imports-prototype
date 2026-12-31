const { test, expect } = require('@playwright/test')
const { copyOf, hasJourney } = require('./helpers/journey')
const {
  readCannedYaml
} = require('../../app/lib/converted-heroku/read-canned-yaml')
const {
  everyPageIsOnTheConvertedLayout,
  expectConvertedLayout
} = require('./helpers/converted-layout')
const { fillTransporterAddress } = require('./helpers/transporter-address')
const {
  answerOrigin,
  chooseCountryOfOrigin,
  chooseNotificationType,
  nameTemplate,
  statusReference,
  statusTag
} = require('./helpers/notification-pages')
const {
  FOUND_ADDRESS_CONTACT,
  LISTED_ADDRESSES_AT_POSTCODE,
  findAddressesAtPostcode
} = require('./helpers/postcode-lookup')
const { startAddressBookAddress } = require('./helpers/address-book')
const northernIrelandTransporters = require('../../app/data/converted-heroku/transporters-northern-ireland.json')
const greatBritainTransporters = require('../../app/data/converted-heroku/transporters-great-britain.json')
const transporterContactDetails = require('../../app/data/converted-heroku/transporter-contact-details.json')
const { exampleTemplates } = require('../../app/lib/converted-heroku/templates')

const journeyId = 'import-notification'
const present = hasJourney(journeyId)
const copy = present ? copyOf(journeyId) : {}
const { base, expectHeading, expectOnPage, heading, journey, pageOf, text } =
  copy

const PRIVATE_TRANSPORTER_NAME =
  transporterContactDetails['aberdeen-livestock'].name

const typeListHeading = (transporterType) =>
  text('transporter', 'typeLists')[transporterType].heading

const successBanner = (page) =>
  page.locator('.govuk-notification-banner--success')

const backLink = (page) => page.getByRole('link', { name: 'Back' })

const tableRowNamed = (page, name) =>
  page.getByRole('row').filter({ hasText: name })

const [exampleTemplate] = exampleTemplates()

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

async function openConsigneeAddAddressAfterLookup(page) {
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
  await findAddressesAtPostcode(page, pageOf('find-address').content.text)
  await expectHeading(page, 'find-address-select')
  await page
    .getByLabel(text('find-address-select', 'selectLabel'))
    .selectOption({ label: chosenAddress })
  await page
    .getByRole('button', { name: text('find-address-select', 'continue') })
    .click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    text('consignment-add-address', 'headings').consignee
  )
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

    await chooseNotificationType(page, copy, 'live-animals')

    await expectOnPage(page, 'origin-of-the-import')
    await expectHeading(page, 'origin-of-the-import')
  })

  test('the notification type page refuses no answer with its error, and checks the chosen type when opened again', async ({
    page
  }) => {
    await page.goto(`${base}/create-notification`)

    await page
      .getByRole('button', { name: copy.button('notification-type') })
      .click()

    await expectOnPage(page, 'notification-type')
    await expect(page.locator('.govuk-error-summary')).toContainText(
      copy.error('notification-type')
    )
    await expect(page.locator('.govuk-error-message')).toContainText(
      copy.error('notification-type')
    )

    await chooseNotificationType(page, copy, 'germinal-products')
    await expectOnPage(page, 'origin-of-the-import')
    await page.goto(pageOf('notification-type').path)

    await expect(
      page.getByLabel(copy.option('notification-type', 'germinal-products'))
    ).toBeChecked()
  })

  test('the notification type page refuses a type it does not list with its error, and stores nothing', async ({
    page
  }) => {
    await page.goto(`${base}/create-notification`)
    const liveAnimals = page.getByLabel(
      copy.option('notification-type', 'live-animals')
    )
    await liveAnimals.evaluate((radio) => {
      radio.value = 'marine-fish'
    })
    await liveAnimals.check()

    await page
      .getByRole('button', { name: copy.button('notification-type') })
      .click()

    await expectOnPage(page, 'notification-type')
    await expect(page.locator('.govuk-error-summary')).toContainText(
      copy.error('notification-type')
    )
    await expect(page.locator('.govuk-error-message')).toContainText(
      copy.error('notification-type')
    )
    await page.goto(pageOf('notification-type').path)
    await expect(page.getByRole('radio', { checked: true })).toHaveCount(0)
  })

  test("live animals type and origin lead on, the review's origin Change link opens the origin page, and the declaration submits to the submitted page", async ({
    page
  }) => {
    const reviewOrigin = text('review-notification', 'origin')
    await page.goto(`${base}/create-notification`)
    await chooseNotificationType(page, copy, 'live-animals')
    await expectOnPage(page, 'origin-of-the-import')
    await answerOrigin(page, copy)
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
        await expect(tableRowNamed(page, northernIreland.name)).toContainText(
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

      await expect(tableRowNamed(page, northernIreland.name)).toBeVisible()
      await expect(tableRowNamed(page, greatBritain.name)).toBeHidden()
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
    await chooseNotificationType(page, copy, 'live-animals')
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

  test('the live animals dashboard shows its notifications subheading and each card reference in GDS Transport', async ({
    page
  }) => {
    await page.goto(pageOf('live-animals').path)

    const subheading = page.locator(
      '.app-notification-dashboard-notifications__subheading'
    )
    const cardReference = page
      .locator('.app-notification-dashboard-notification-card__reference')
      .first()
    for (const element of [subheading, cardReference]) {
      await expect(element).toBeVisible()
      await expect(element).toHaveCSS(
        'font-family',
        /^"GDS Transport", arial, sans-serif$/
      )
    }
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
    await chooseNotificationType(page, copy, 'live-animals')
    await expectOnPage(page, 'create-template')
    await nameTemplate(page, copy, name)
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
    await chooseCountryOfOrigin(
      page,
      copy,
      copy.sampleAnswer('countryOfOrigin')
    )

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

  test('adding a destination address to the address book lists the addresses at the postcode', async ({
    page
  }) => {
    await startAddressBookAddress(page, copy, 'destination-consignee-importer')
    await expectOnPage(page, 'find-address')

    await findAddressesAtPostcode(page, pageOf('find-address').content.text)

    await expectHeading(page, 'find-address-select')
    expect((await addressesListed(page)).slice(1)).toEqual(
      LISTED_ADDRESSES_AT_POSTCODE
    )
  })

  test('adding a branch address through the postcode lookup lists it by name in the address book under the added banner', async ({
    page
  }) => {
    const [chosenAddress] = LISTED_ADDRESSES_AT_POSTCODE
    const details = text('address-book-lookup', 'foundAddressFields')
    const { name, email, phone } = FOUND_ADDRESS_CONTACT
    await startAddressBookAddress(page, copy, 'branch')
    await findAddressesAtPostcode(page, pageOf('find-address').content.text)
    await expectHeading(page, 'find-address-select')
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

    await findAddressesAtPostcode(page, pageOf('find-address').content.text)

    await expectHeading(page, 'find-address-select')
    expect((await addressesListed(page)).slice(1)).toEqual(
      LISTED_ADDRESSES_AT_POSTCODE
    )
  })
})

test.describe('the address designs of the newest version', () => {
  test.skip(
    !present || !hasJourney('heroku-pages'),
    'import-notification or heroku-pages is not present'
  )

  const versionCards = () =>
    readCannedYaml({
      journeyId: 'heroku-pages',
      pageId: 'index',
      fileName: 'versions.yaml'
    }).sections.flatMap((section) => section.versions)
  const designCards = () =>
    versionCards().filter(({ href }) =>
      /address-book-design=(combined|transporters-tab)|address-types=inferred/.test(
        href ?? ''
      )
    )
  const designCardWith = (query) =>
    designCards().find(({ href }) => href.includes(query))
  const listWords = () => text('address-book', 'listDesign')
  const typeNameOf = (typeId) =>
    listWords().typeOrder.find(({ id }) => id === typeId).text
  const pickerWords = () => pageOf('consignment-address-select').content.text
  const placeOfOriginPicker = () =>
    `${pageOf('consignment-address-select').path}?section=place-of-origin`
  const CONSIGNOR_ONLY_NAME = 'Astra Rosales'
  const CONSIGNOR_ONLY_BANNER_NAME = 'Astra rosales'
  const PLACE_OF_ORIGIN_NAME = 'Origin Farm'
  const visibleCount = (page) => page.locator('[data-row-filter-visible]')

  test('opens each address design card on the converted layout of the journey', async ({
    page
  }) => {
    const cards = designCards()

    expect(cards).toHaveLength(3)
    for (const { href } of cards) {
      expect(new URL(href, 'http://localhost').pathname.startsWith(base)).toBe(
        true
      )
      await expectConvertedLayout(page, href)
    }
  })

  test('lists the address book without tabs, with a type column, and puts the tabs back for ?address-book-design=original', async ({
    page
  }) => {
    await page.goto(
      `${pageOf('address-book').path}?address-book-design=combined`
    )

    await expect(
      page.getByRole('columnheader', {
        name: text('address-book', 'table').type
      })
    ).toBeVisible()
    await expect(page.getByRole('tab')).toHaveCount(0)

    await page.goto(
      `${pageOf('address-book').path}?address-book-design=original`
    )

    for (const { label } of text('address-book', 'categories')) {
      await expect(page.getByRole('tab', { name: label })).toBeVisible()
    }
  })

  test('shows transporters in a tab of their own with their approval number', async ({
    page
  }) => {
    const listWords = text('address-book', 'listDesign')

    await page.goto(
      `${pageOf('address-book').path}?address-book-design=transporters-tab`
    )
    await page
      .getByRole('tab', { name: listWords.tabs.transporters.label })
      .click()

    await expect(
      page.getByRole('heading', { name: listWords.tabs.transporters.heading })
    ).toBeVisible()
    await expect(
      page.getByRole('columnheader', {
        name: text('address-book', 'table').approvalNumber
      })
    ).toBeVisible()
  })

  test('the newest version card puts the tabbed address book back after another design card', async ({
    page
  }) => {
    const withoutTabsCard = designCardWith('address-book-design=combined')
    const [newestVersionCard] = versionCards()

    await page.goto(withoutTabsCard.href)
    await page.goto(newestVersionCard.href)
    await page.goto(pageOf('address-book').path)

    for (const { label } of text('address-book', 'categories')) {
      await expect(page.getByRole('tab', { name: label })).toBeVisible()
    }
  })

  test('filtering the list without tabs by a type keeps only the rows of that type', async ({
    page
  }) => {
    const consignor = typeNameOf('consignor')

    await page.goto(
      `${pageOf('address-book').path}?address-book-design=combined`
    )
    await page
      .getByLabel(text('address-book', 'typeLabel'))
      .selectOption({ label: consignor })
    await page
      .getByRole('button', { name: text('address-book', 'applyFilter') })
      .click()
    await page.waitForURL((url) => url.searchParams.get('type') === consignor)

    const typeCells = await page
      .locator('.app-address-book-combined__table tbody tr')
      .locator('td:nth-child(2)')
      .allTextContents()
    expect(typeCells.length).toBeGreaterThan(0)
    expect(typeCells.filter((cell) => !cell.includes(consignor))).toEqual([])
  })

  test('adding a commercial transporter from the list without tabs returns to the transporters of the address book on cancel and on save', async ({
    page
  }) => {
    const addWords = pageOf('transporter-add-commercial').content.text
    const { fields } = addWords
    const transportersOfAddressBook = `${pageOf('address-book').path}?category=transporter`
    const addAddress = () =>
      page
        .getByRole('button', { name: text('address-book', 'addAddress') })
        .click()
    const chooseCommercialTransporter = async () => {
      await expectOnPage(page, 'address-book-add')
      await page
        .getByLabel(
          text('address-book-add', 'individualTypeOptions').find(
            ({ value }) => value === 'commercial-transporter'
          ).text
        )
        .check()
      await page
        .getByRole('button', { name: text('address-book-add', 'continue') })
        .click()
      await expectHeading(page, 'transporter-add-commercial')
    }
    const urlPath = () => {
      const { pathname, search } = new URL(page.url())
      return `${pathname}${search}`
    }

    await page.goto(
      `${pageOf('address-book').path}?address-book-design=combined`
    )
    await addAddress()
    await expect(page.getByRole('radio')).toHaveCount(
      text('address-book-add', 'individualTypeOptions').length
    )
    await chooseCommercialTransporter()
    await page
      .getByRole('button', { name: addWords.cancelToAddressBook })
      .click()
    await expectHeading(page, 'address-book')
    expect(urlPath()).toBe(transportersOfAddressBook)

    await addAddress()
    await chooseCommercialTransporter()
    await page.getByLabel(fields.authorisationNumber).fill('UK/NI/T1/0002')
    await page.getByRole('button', { name: fields.continue }).click()
    await page.getByRole('button', { name: fields.enterManually }).click()
    await fillTransporterAddress(page, fields, {
      nameOrOrganisation: 'Glen Haulage',
      addressLine1: '5 Quay Street',
      townOrCity: 'Larne',
      postcode: 'BT40 1AA',
      email: 'glen@example.com',
      phone: '028 9000 0002'
    })
    await page.getByRole('button', { name: addWords.continue }).click()
    expect(urlPath()).toBe(transportersOfAddressBook)
  })

  test('choosing a consignor as the place of origin adds the type, shown on the roles page, in the address book and on its view, then deleted', async ({
    page
  }) => {
    const addressTypesCard = designCardWith('address-types=inferred')
    const words = pickerWords()
    const rolesDesignWords = text('roles-and-addresses', 'addressTypesDesign')
    const viewWords = pageOf('address-book-view').content.text

    await page.goto(addressTypesCard.href)
    await page.goto(placeOfOriginPicker())

    await expect(tableRowNamed(page, PLACE_OF_ORIGIN_NAME)).toBeVisible()
    await expect(tableRowNamed(page, CONSIGNOR_ONLY_NAME)).toBeHidden()
    await page.getByRole('searchbox', { name: words.searchLabel }).fill('land')
    await expect(tableRowNamed(page, PLACE_OF_ORIGIN_NAME)).toBeVisible()
    await expect(tableRowNamed(page, CONSIGNOR_ONLY_NAME)).toBeHidden()
    await expect(visibleCount(page)).toHaveText('1')
    await page.getByRole('searchbox', { name: words.searchLabel }).fill('')
    await expect(tableRowNamed(page, CONSIGNOR_ONLY_NAME)).toBeHidden()

    await page
      .getByLabel(words.typeLabel)
      .selectOption({ label: words.allTypes })
    await page.getByRole('button', { name: words.applyFilter }).click()
    await expect(tableRowNamed(page, CONSIGNOR_ONLY_NAME)).toBeVisible()

    await page
      .getByLabel(words.table.selectRow.replace('{name}', CONSIGNOR_ONLY_NAME))
      .check()
    await page.getByRole('button', { name: words.continue }).click()
    await expectOnPage(page, 'roles-and-addresses')
    await expect(successBanner(page)).toContainText(
      rolesDesignWords.typeAddedBanners['place-of-origin'].replace(
        '{name}',
        CONSIGNOR_ONLY_NAME
      )
    )

    await page.goto(
      `${pageOf('address-book').path}?address-book-design=combined`
    )
    const addressBookRow = tableRowNamed(page, CONSIGNOR_ONLY_NAME)
    await expect(addressBookRow).toContainText(typeNameOf('place-of-origin'))
    await expect(addressBookRow).toContainText(typeNameOf('consignor'))

    await addressBookRow.getByRole('link').click()
    const usesRow = page
      .locator('.govuk-summary-list__row')
      .filter({ hasText: viewWords.usesLabel })
    await expect(usesRow).toContainText(viewWords.useLabels['place-of-origin'])
    await expect(usesRow).toContainText(viewWords.useLabels.consignor)

    await page.getByRole('button', { name: viewWords.delete }).click()
    await page
      .getByRole('button', { name: text('delete-address', 'confirm') })
      .click()
    await expectHeading(page, 'address-book')
    await expect(successBanner(page)).toContainText(
      text('address-book', 'banner').deleted.replace(
        '{name}',
        CONSIGNOR_ONLY_BANNER_NAME
      )
    )
  })

  test('the consignee add address page after a postcode lookup says the type it saves as, with no use checkboxes', async ({
    page
  }) => {
    const addressTypesCard = designCardWith('address-types=inferred')

    await page.goto(addressTypesCard.href)
    await openConsigneeAddAddressAfterLookup(page)

    await expect(
      page.getByText(
        text('consignment-add-address', 'uses').savedAs.consignee,
        { exact: true }
      )
    ).toBeVisible()
    await expect(page.getByRole('checkbox')).toHaveCount(0)
  })

  test('?address-types=original on the home puts the place of origin picker back to its default', async ({
    page
  }) => {
    const addressTypesCard = designCardWith('address-types=inferred')

    await page.goto(addressTypesCard.href)
    await page.goto(`${pageOf('home').path}?address-types=original`)
    await page.goto(placeOfOriginPicker())

    await expect(page.getByLabel(pickerWords().typeLabel)).toHaveCount(0)
    await expect(
      page.getByText(
        text('roles-and-addresses', 'sections')['place-of-origin'].hint,
        { exact: true }
      )
    ).toBeVisible()
  })

  test('the roles page banner after adding an address with the designs off carries the roles page success banner class', async ({
    page
  }) => {
    const fields = text('consignment-add-address', 'foundAddressFields')
    const { name, email, phone } = FOUND_ADDRESS_CONTACT

    await openConsigneeAddAddressAfterLookup(page)
    await page.getByLabel(fields.nameOrOrganisation).fill(name)
    await page.getByLabel(fields.email).fill(email)
    await page.getByLabel(fields.phone).fill(phone)
    await page
      .getByRole('button', {
        name: text('consignment-add-address', 'save').select
      })
      .click()

    await expectOnPage(page, 'roles-and-addresses')
    await expect(successBanner(page)).toHaveClass(
      /app-roles-and-addresses-page__success-banner/
    )
  })
})
