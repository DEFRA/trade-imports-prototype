const { test, expect } = require('@playwright/test')
const { copyOf, hasJourney } = require('./helpers/journey')
const { signInOf } = require('./helpers/sign-in')
const { exampleParameter } = require('./helpers/heroku')

const journeyId = 'sign-in-to-dashboard'
const present = hasJourney(journeyId)
const copy = present ? copyOf(journeyId) : {}
const { base, text, expectHeading, expectOnPage, submit, fillField } = copy
const { chooseSignIn, signInWithOneLogin, registerDefraAccount } = present
  ? signInOf(journeyId)
  : {}

const IMPORT_TYPE_LINK_COUNT = 4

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
    await expect(page.locator('.app-entry-type-card')).toHaveCount(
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
      .locator('.app-entry-type-card')
      .getByRole('link', { name: text('choose', 'types')['live-animals'].text })
      .click()

    await expectOnPage(page, 'live-animals')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Live animals' // copy-ok
    )
    await expect(
      page.getByRole('button', {
        name: text('live-animals', 'changeImportType')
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
    await page.goto(`${base}/templates/create`)

    await expectHeading(page, 'create-template')
    await expect(page.locator('main')).toContainText(
      text('create-template', 'caption')
    )
  })

  test('viewing a template opens its page with the page file caption and a link to delete it', async ({
    page
  }) => {
    await page.goto(`${base}/templates/${exampleParameter('templateId')}`)

    await expect(page.locator('main')).toContainText(
      text('view-template', 'caption')
    )
    await expect(
      page.getByRole('button', { name: text('view-template', 'delete') })
    ).toHaveAttribute('href', new RegExp(`${base}/templates/.+/delete$`))
  })

  test('deleting a template asks for confirmation under the page file heading', async ({
    page
  }) => {
    await page.goto(
      `${base}/templates/${exampleParameter('templateId')}/delete`
    )

    await expectHeading(page, 'delete-template')
    await expect(page.locator('main')).toContainText(
      text('delete-template', 'confirmText')
    )
  })

  test('discarding a template draft opens its page without a draft to discard', async ({
    page
  }) => {
    await page.goto(`${base}/templates/discard`)

    await expect(page).toHaveURL(`${base}/templates`)
  })

  test('templates opens as a page of the journey', async ({ page }) => {
    await page.goto(`${base}/templates`)

    await expectHeading(page, 'templates')
  })

  test('the address book opens as a page of the journey', async ({ page }) => {
    await page.goto(`${base}/address-book`)

    await expectHeading(page, 'address-book')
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
})
