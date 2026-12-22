const { test, expect } = require('@playwright/test')
const { addressToOpen, copyOf, hasJourney } = require('./helpers/journey')
const { signInOf } = require('./helpers/sign-in')
const { expectConvertedLayout } = require('./helpers/converted-layout')
const { exampleParameter } = require('./helpers/heroku')
const { attachFile } = require('./helpers/file-upload')
const {
  cancelAmendOnTheJourney,
  confirmAmendOnTheJourney,
  pressReviewActionFor
} = require('./helpers/notification-actions')
const realData = require('../../app/lib/converted-heroku/real-data')
const {
  FOUND_ADDRESS_CONTACT,
  POSTCODE_WITH_ADDRESSES,
  chooseFoundAddress
} = require('./helpers/postcode-lookup')
const dashboardTemplates = require('../../app/data/converted-heroku/dashboard-templates.json')

const journeyId = 'sign-in-to-dashboard'
const present = hasJourney(journeyId)
const copy = present ? copyOf(journeyId) : {}
const {
  base,
  text,
  pageOf,
  expectHeading,
  journey,
  expectOnPage,
  submit,
  fillField
} = copy
const { chooseSignIn, signInWithOneLogin, registerDefraAccount } = present
  ? signInOf(journeyId)
  : {}

const IMPORT_TYPE_LINK_COUNT = 4
const CONVERTED_LAYOUT_PAGE_IDS = [
  'notification-type',
  'origin-of-the-import',
  'what-are-you-importing',
  'reason-for-import',
  'consignment-details',
  'consignment-gross-weight',
  'animal-identification-details',
  'additional-animal-details',
  'arrival-details',
  'transit-countries',
  'transporter',
  'transporter-add',
  'transporter-add-private',
  'transporter-add-commercial',
  'upload-documents',
  'delete-document',
  'roles-and-addresses',
  'consignment-address-select',
  'consignment-add-address',
  'find-address',
  'find-address-select',
  'cph-number',
  'permanent-address-animals',
  'review-notification',
  'declaration',
  'notification-submitted',
  'notification-hub',
  'address-book-add',
  'address-book-lookup',
  'address-book-view',
  'delete-address'
]
const NOTIFICATION_CARD = '.app-notification-dashboard-notification-card'
const SERVICE_NAVIGATION_ITEM = '.govuk-service-navigation__item'

const findAddressCopy = () => ({
  postcodeLabel: text('find-address', 'postcodeLabel'),
  find: text('find-address', 'find'),
  selectLabel: text('find-address-select', 'selectLabel'),
  continue: text('find-address-select', 'continue')
})

const openFirstActionReview = async (page) => {
  await page.goto(`${base}/dashboard-actions`)
  await expectHeading(page, 'dashboard-actions')
  const viewLink = page
    .getByRole('link', { name: journey.text.dashboard.card.view })
    .first()
  const reference = new URL(
    await viewLink.getAttribute('href'),
    'http://prototype'
  ).searchParams.get('reference')
  await viewLink.click()
  await expectOnPage(
    page,
    'review-notification',
    new URLSearchParams({ reference }).toString()
  )
  return reference
}

test.describe('sign-in to dashboard', () => {
  test.skip(!present, `the ${journeyId} journey has been removed`)

  test('the start page carries its words from the page file', async ({
    page
  }) => {
    await page.goto(`${base}/start`)

    await expectHeading(page, 'start')
    await expect(page.locator('main')).toContainText(text('start', 'intro'))
  })

  test('signing in with One Login leads to the import types', async ({
    page
  }) => {
    await signInWithOneLogin(page, 'jo@example.com')

    await expectOnPage(page, 'choose')
    await expectHeading(page, 'choose')
    await expect(page.locator('.app-sign-in-dashboard-type-card')).toHaveCount(
      IMPORT_TYPE_LINK_COUNT
    )
  })

  test('signing in with Government Gateway leads to the import types', async ({
    page
  }) => {
    await chooseSignIn(page, 'government-gateway')
    await fillField(
      page,
      'government-gateway-sign-in',
      '_user-id',
      '123456789012'
    )
    await fillField(page, 'government-gateway-sign-in', '_password', 'anything')
    await submit(page, 'government-gateway-sign-in')

    await expectOnPage(page, 'choose')
  })

  test('registering a Defra account lands on the import types', async ({
    page
  }) => {
    await registerDefraAccount(page, {
      email: 'new-person@example.com',
      name: { firstName: 'Nora', lastName: 'Newcomer' }
    })
    await page.getByRole('link', { name: /sign in to your account/i }).click()

    await expectOnPage(page, 'choose')
  })

  test('choosing live animals opens its dashboard headed with the import type', async ({
    page
  }) => {
    await page.goto(`${base}/choose`)
    await page
      .locator('.app-sign-in-dashboard-type-card')
      .getByRole('link', {
        name: text('choose', 'types')['live-animals'].cardLabel
      })
      .click()

    await expectOnPage(page, 'live-animals')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Live animals' // copy-ok
    )
    await expect(
      page.getByRole('button', {
        name: journey.text.dashboard.changeImportType
      })
    ).toBeVisible()
  })

  test('a type with no journey yet opens its placeholder dashboard', async ({
    page
  }) => {
    await page.goto(`${base}/marine-fish`)

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Wild marine fish' // copy-ok
    )
    await expect(page.locator('main')).toContainText(
      text('marine-fish', 'insetAfter')
    )
  })

  for (const layout of [
    'choose-2',
    'choose-3',
    'choose-4',
    'choose-5',
    'choose-6'
  ]) {
    test(`${layout} lists the four import types`, async ({ page }) => {
      await page.goto(`${base}/${layout}`)

      await expectHeading(page, layout)
      await expect(page.locator('main a[href*="/go/"]')).toHaveCount(
        IMPORT_TYPE_LINK_COUNT
      )
    })
  }

  test('creating a template opens its name page with the page file heading', async ({
    page
  }) => {
    await page.goto(`${base}/create-template`)

    await expectHeading(page, 'create-template')
    await expect(page.locator('main')).toContainText(
      text('create-template', 'caption')
    )
  })

  test('viewing a template opens its page with the page file caption and a link to delete it', async ({
    page
  }) => {
    const templateId = exampleParameter('templateId')
    await page.goto(`${base}/view-template?template=${templateId}`)

    await expect(page.locator('main')).toContainText(
      text('view-template', 'caption')
    )
    await expect(
      page.getByRole('button', { name: text('view-template', 'delete') })
    ).toHaveAttribute('href', `${base}/delete-template?template=${templateId}`)
  })

  test('deleting a template asks for confirmation under the page file heading', async ({
    page
  }) => {
    await page.goto(
      `${base}/delete-template?template=${exampleParameter('templateId')}`
    )

    await expectHeading(page, 'delete-template')
    await expect(page.locator('main')).toContainText(
      text('delete-template', 'confirmText')
    )
  })

  test('discarding a template draft opens its page without a draft to discard', async ({
    page
  }) => {
    await page.goto(`${base}/discard-template`)

    await expect(page).toHaveURL(`${base}/templates`)
  })

  test('templates opens as a page of the journey', async ({ page }) => {
    await page.goto(`${base}/templates`)

    await expectHeading(page, 'templates')
  })

  test('the cross-type dashboard links the dashboard of live animals and germinal products', async ({
    page
  }) => {
    await page.goto(`${base}/dashboard-home`)

    await expectHeading(page, 'dashboard-home')
    const dashboardLinks = page.getByRole('link', {
      name: text('dashboard-home', 'viewDashboard')
    })

    await expect(dashboardLinks.nth(0)).toHaveAttribute(
      'href',
      `${base}/live-animals`
    )
    await expect(dashboardLinks.nth(1)).toHaveAttribute(
      'href',
      `${base}/germinal-products`
    )
    await dashboardLinks.first().click()

    await expectOnPage(page, 'live-animals')
  })

  test('a View link on the actions list opens the journey review of that notification, read only', async ({
    page
  }) => {
    const reference = await openFirstActionReview(page)

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(reference)
    await expect(
      page.getByRole('link', {
        name: text('review-notification', 'cardText').change
      })
    ).toHaveCount(0)
  })

  test('the copy button on a reviewed notification copies its reference and says so', async ({
    page,
    context
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    const importReference = text(
      'review-notification',
      'recordHeader'
    ).importReference
    const reference = await openFirstActionReview(page)
    const copyButton = page.locator('.app-import-reference__copy-button')

    await page
      .getByRole('button', {
        name: `${importReference.copy} ${importReference.copyHidden}`
      })
      .click()

    await expect(copyButton).toHaveText(
      `${importReference.copied} ${importReference.copyHidden}`
    )
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      reference
    )
    await expect(page.locator('[data-copy-status]')).toHaveText(
      importReference.copiedStatus
    )
    await expect(copyButton).toHaveText(
      `${importReference.copy} ${importReference.copyHidden}`
    )
  })

  test('deleting a notification returns to its type dashboard without it', async ({
    page
  }) => {
    await page.goto(`${base}/live-animals`)
    const cards = page.locator(NOTIFICATION_CARD)
    const cardCountBefore = await cards.count()
    const reference = await cards.first().locator('h3').innerText()
    await page.goto(`${base}/delete-notification?reference=${reference}`)

    await expectHeading(page, 'delete-notification')
    await page
      .getByRole('button', { name: journey.text.deleteConfirmation.confirm })
      .click()

    await expectOnPage(page, 'live-animals')
    await expect(cards).toHaveCount(cardCountBefore - 1)
    await expect(
      page.locator('.govuk-notification-banner--success')
    ).toContainText(
      journey.text.dashboard.deleted.replace('{reference}', reference)
    )
  })

  test('make template on a notification review opens this journey’s create template page', async ({
    page
  }) => {
    await pressReviewActionFor(page, copy, 'make-template')

    await expectOnPage(page, 'create-template')
  })

  test('copy as new on a notification review opens this journey’s overview', async ({
    page
  }) => {
    await pressReviewActionFor(page, copy, 'copy-as-new')

    await expectOnPage(page, 'notification-hub')
  })

  test('yes, amend starts the amend on this journey, opening its review as Amend with Cancel amend', async ({
    page
  }) => {
    await confirmAmendOnTheJourney(page, copy)
  })

  test('cancel amend, confirmed in its dialog, returns to the notification’s review', async ({
    page
  }) => {
    const reference = await confirmAmendOnTheJourney(page, copy)

    await cancelAmendOnTheJourney(page, copy, reference)
  })

  test('deleting a template returns to the templates with the page file success banner', async ({
    page
  }) => {
    const templateId = exampleParameter('templateId')
    const { title } = dashboardTemplates.find(({ id }) => id === templateId)
    await page.goto(`${base}/delete-template?template=${templateId}`)

    await page
      .getByRole('button', { name: journey.text.deleteConfirmation.confirm })
      .click()

    await expectOnPage(page, 'templates')
    await expect(
      page.locator('.govuk-notification-banner--success')
    ).toContainText(text('templates', 'deleted').replace('{name}', title))
  })

  test.describe('the service navigation', () => {
    const header = journey?.text.header ?? {}
    const typeItems = [header.dashboard, header.templates, header.addressBook]
    const accountItems = (journey?.header.account ?? []).map(({ text }) => text)

    test('the start page shows no service navigation', async ({ page }) => {
      await page.goto(`${base}/start`)

      await expect(page.locator(SERVICE_NAVIGATION_ITEM)).toHaveCount(0)
    })

    test('a signed in visitor with no import type chosen sees only the account items', async ({
      page
    }) => {
      await signInWithOneLogin(page, 'jo@example.com')

      await expectOnPage(page, 'choose')
      await expect(page.locator(SERVICE_NAVIGATION_ITEM)).toHaveText(
        accountItems
      )
    })

    for (const pageId of ['live-animals', 'dashboard-actions']) {
      test(`${pageId} shows the import type items and then the account items`, async ({
        page
      }) => {
        await signInWithOneLogin(page, 'jo@example.com')
        await page.goto(`${base}/go/live-animals`)
        await page.goto(`${base}/${pageId}`)

        await expect(page.locator(SERVICE_NAVIGATION_ITEM)).toHaveText([
          ...typeItems,
          ...accountItems
        ])
      })
    }
  })

  test('the address book opens as a page of the journey', async ({ page }) => {
    await page.goto(`${base}/address-book`)

    await expectHeading(page, 'address-book')
  })

  test('adding a destination address through find address shows the added banner in the address book and saves the consignee use', async ({
    page
  }) => {
    const destination = text('address-book-add', 'categoryOptions').find(
      ({ value }) => value === 'destination-consignee-importer'
    )
    const details = text('address-book-lookup', 'foundAddressFields')
    const { name } = FOUND_ADDRESS_CONTACT
    await page.goto(`${base}/address-book-add`)

    await page.getByLabel(destination.text).check()
    await page
      .getByRole('button', { name: text('address-book-add', 'continue') })
      .click()
    await expectHeading(page, 'find-address')
    await chooseFoundAddress(page, findAddressCopy())
    await expectHeading(page, 'address-book-lookup')
    await expect(page.getByLabel(details.postcode)).toHaveValue(
      POSTCODE_WITH_ADDRESSES
    )
    await page.getByLabel(details.nameOrOrganisation).fill(name)
    await page.getByLabel(details.email).fill(FOUND_ADDRESS_CONTACT.email)
    await page.getByLabel(details.phone).fill(FOUND_ADDRESS_CONTACT.phone)
    await page
      .getByLabel(text('address-book-lookup', 'uses').options.consignee)
      .check()
    await page
      .getByRole('button', { name: text('address-book-lookup', 'save').add })
      .click()

    await expectHeading(page, 'address-book')
    await expect(page.getByRole('cell', { name, exact: true })).toBeVisible()
    await expect(page.locator('.govuk-notification-banner')).toContainText(
      text('address-book', 'banner').added.replace('{name}', name)
    )

    await page
      .getByRole('row')
      .filter({ hasText: name })
      .getByRole('link', { name: text('address-book', 'table').view })
      .click()
    await expect(
      page.getByRole('heading', { level: 1, name, exact: true })
    ).toBeVisible()
    await expect(
      page
        .locator('.govuk-summary-list__row')
        .filter({ hasText: text('address-book-view', 'usesLabel') })
    ).toContainText(text('address-book-view', 'useLabels').consignee)
  })

  test.describe('from the transporter to the submitted page', () => {
    const DOCUMENT_REFERENCE = 'DOC-001'

    test('Save and continue on the transporter opens the journey upload documents page, then roles and addresses, then the review', async ({
      page
    }) => {
      const documents = pageOf('upload-documents').content.text
      const [listedTransporter] = realData.transporters()
      await page.goto(`${base}/go/live-animals`)
      await page.goto(`${base}/transporter`)
      await page
        .getByRole('radio', {
          name: text('transporter', 'table').selectRow.replace(
            '{name}',
            listedTransporter.name
          )
        })
        .check()
      await page
        .getByRole('button', { name: text('transporter', 'continue') })
        .click()

      await expectOnPage(page, 'upload-documents')
      await expectHeading(page, 'upload-documents')
      await page
        .getByLabel(documents.documentReference.label)
        .fill(DOCUMENT_REFERENCE)
      await page
        .getByLabel(documents.documentTypes.label)
        .selectOption({ label: documents.documentTypes.options[0].text })
      await page.getByLabel(documents.dateOfIssue.label).fill('1/3/2026')
      await attachFile(page, {
        input: page.getByLabel(documents.attachment.label),
        file: {
          name: 'certificate.pdf',
          mimeType: 'application/pdf',
          buffer: Buffer.from('certificate')
        }
      })
      await page
        .getByRole('button', { name: documents.saveAndAddAnother })
        .click()
      await expect(
        page.getByRole('cell', { name: DOCUMENT_REFERENCE, exact: true })
      ).toBeVisible()
      await page.getByRole('button', { name: documents.continue }).click()

      await expectOnPage(page, 'roles-and-addresses')
      await expectHeading(page, 'roles-and-addresses')
      await page
        .getByRole('button', { name: text('roles-and-addresses', 'continue') })
        .click()

      await expectOnPage(page, 'review-notification')
      await expectHeading(page, 'review-notification')
      await expect(page.getByText(DOCUMENT_REFERENCE)).toBeVisible()
    })

    test('Save and return on upload documents opens the journey notification overview', async ({
      page
    }) => {
      await page.goto(`${base}/go/live-animals`)
      await page.goto(`${base}/upload-documents`)

      await page
        .getByRole('button', {
          name: text('upload-documents', 'saveAndReturn')
        })
        .click()

      await expectOnPage(page, 'notification-hub')
      await expectHeading(page, 'notification-hub')
    })

    test('a place of destination added through find address is chosen on roles and addresses', async ({
      page
    }) => {
      const sectionId = 'place-of-destination'
      const details = pageOf('consignment-add-address').content.text
      const fields = details.foundAddressFields
      const { name } = FOUND_ADDRESS_CONTACT
      await page.goto(`${base}/go/live-animals`)
      await page.goto(`${base}/consignment-address-select?section=${sectionId}`)

      await page
        .getByRole('button', {
          name: text('consignment-address-select', 'addAddress')
        })
        .click()
      await expectHeading(page, 'find-address')
      await chooseFoundAddress(page, findAddressCopy())

      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        details.headings[sectionId]
      )
      await expect(page.getByLabel(fields.postcode)).toHaveValue(
        POSTCODE_WITH_ADDRESSES
      )
      await page.getByLabel(fields.nameOrOrganisation).fill(name)
      await page.getByLabel(fields.email).fill(FOUND_ADDRESS_CONTACT.email)
      await page.getByLabel(fields.phone).fill(FOUND_ADDRESS_CONTACT.phone)
      await page.getByRole('button', { name: details.save.select }).click()

      await expectOnPage(page, 'roles-and-addresses')
      await expect(page.getByText(name, { exact: true })).toBeVisible()
    })

    test('a ticked declaration opens the submitted page, whose dashboard link opens the live animals dashboard', async ({
      page
    }) => {
      await page.goto(`${base}/go/live-animals`)
      await page.goto(`${base}/declaration`)
      await expectHeading(page, 'declaration')

      await page.getByRole('checkbox').check()
      await page
        .getByRole('button', { name: text('declaration', 'continue') })
        .click()

      await expectOnPage(page, 'notification-submitted')
      await expectHeading(page, 'notification-submitted')
      await page
        .getByRole('link', {
          name: text('notification-submitted', 'amend').dashboard
        })
        .click()
      await expectOnPage(page, 'live-animals')
    })
  })

  test('the service updates demo shows the banner and marking read moves the update to the Read tab', async ({
    page
  }) => {
    await page.goto(`${base}/service-updates-demo`)
    await expectOnPage(page, 'live-animals')
    const banner = page.locator('.govuk-notification-banner')
    const updateTitle = await banner
      .locator('.govuk-notification-banner__heading')
      .innerText()
    await banner
      .getByRole('link', {
        name: new RegExp(text('service-updates', 'markAsRead'))
      })
      .click()
    await page.goto(`${base}/service-updates`)

    await expectHeading(page, 'service-updates')
    await page
      .getByRole('tab', {
        name: new RegExp(`^${text('service-updates', 'readTab')}`)
      })
      .click()
    await expect(page.locator('#read')).toContainText(updateTitle)
    await expect(page.locator('#unread')).not.toContainText(updateTitle)
  })

  test('signing out forgets the account', async ({ page }) => {
    await signInWithOneLogin(page, 'jo@example.com')
    await page.goto(`${base}/defra-register`)
    await expectOnPage(page, 'defra-register')

    await page.goto(`${base}/sign-out`)
    await expectOnPage(page, 'start')
    await page.goto(`${base}/defra-register`)

    await expectOnPage(page, 'sign-in-method')
  })

  test.describe('starting a notification', () => {
    const header = journey?.text.header ?? {}

    test('Create new on the live animals dashboard opens the origin page under the type navigation', async ({
      page
    }) => {
      await signInWithOneLogin(page, 'jo@example.com')
      await page.goto(`${base}/go/live-animals`)
      await expectOnPage(page, 'live-animals')

      await page
        .getByRole('button', { name: journey.text.dashboard.createNew })
        .click()

      await expectOnPage(page, 'origin-of-the-import')
      await expectHeading(page, 'origin-of-the-import')
      await expect(page.locator(SERVICE_NAVIGATION_ITEM)).toContainText([
        header.dashboard,
        header.templates,
        header.addressBook
      ])
    })

    test('Create new on the cross-type home opens the notification type page, which refuses no answer with its page file error', async ({
      page
    }) => {
      await page.goto(`${base}/dashboard-home`)

      await page
        .getByRole('button', { name: text('dashboard-home', 'createNew') })
        .first()
        .click()

      await expectOnPage(page, 'notification-type')
      await expectHeading(page, 'notification-type')
      await page
        .getByRole('button', { name: text('notification-type', 'continue') })
        .click()
      await expect(page.locator('.govuk-error-summary')).toContainText(
        text('notification-type', 'errors').notificationType
      )
    })

    test('choosing germinal products on the notification type page opens the origin page', async ({
      page
    }) => {
      await page.goto(`${base}/create-notification`)
      const germinal = text('notification-type', 'options').find(
        ({ value }) => value === 'germinal-products'
      )

      await page.getByLabel(germinal.text).check()
      await page
        .getByRole('button', { name: text('notification-type', 'continue') })
        .click()

      await expectOnPage(page, 'origin-of-the-import')
    })

    test('Cancel on adding a private transporter opens the dashboard of the chosen import type', async ({
      page
    }) => {
      await page.goto(`${base}/go/germinal-products`)
      await page.goto(`${base}/transporter-add`)
      await page.getByLabel(text('transporter-add', 'options')[0].text).check()
      await page
        .getByRole('button', { name: text('transporter-add', 'continue') })
        .click()
      await expectOnPage(page, 'transporter-add-private')

      await page
        .getByRole('button', {
          name: text('transporter-add-private', 'cancel')
        })
        .click()

      await expectOnPage(page, 'germinal-products')
    })
  })

  for (const pageId of CONVERTED_LAYOUT_PAGE_IDS) {
    test(`${pageId} answers on the converted layout with no lifted stylesheet or script`, async ({
      page
    }) => {
      await expectConvertedLayout(page, addressToOpen(pageOf(pageId)))
    })
  }
})
