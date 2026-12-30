import { afterEach, describe, expect, it } from 'vitest'
import { load } from 'cheerio'
import {
  journeyContext,
  modelOf
} from '../../../../test-support/converted-journey-context'

const { trackTempDirs } = require('../../../../test-support/content-folder')
const {
  shownText,
  viewEngine
} = require('../../../../test-support/view-engine')
const {
  amendingViewContextOf,
  buildDifferencesNoteWords,
  buildDifferencesPageTextOf,
  includeCases,
  twoBuildDifferences
} = require('../../../../test-support/converted-include-cases')

const {
  addressBookLookupPageOf
} = require('../../../lib/converted-heroku/address-book-lookup')

const { tempDir, removeAll } = trackTempDirs()

const originPageWords = journeyContext('import-notification').pageWordsOf(
  'origin-of-the-import'
)

const renderWith = (template, context) =>
  viewEngine({ layoutDir: tempDir('layout') }).renderString(template, context)

const visibleMarkersOf = (html) => {
  const page = load(html)
  const labels = page('[aria-label]')
    .map((_, element) => element.attribs['aria-label'])
    .get()
  return [page.text(), ...labels].flatMap(
    (shown) => shown.match(/\[CALLER-[^\]]+\]/g) ?? []
  )
}

const markWords = (text, suffix) =>
  Object.fromEntries(
    Object.entries(text).map(([key, value]) => [
      key,
      typeof value === 'string'
        ? `[CALLER-${key}${suffix}]`
        : value.map((_, index) => `[CALLER-${key}-${index}${suffix}]`)
    ])
  )

const wordsOf = (text) => Object.values(text).flat()

const casesWithWords = includeCases.filter(
  ({ name, context }) => context.text && !name.startsWith('notification status')
)

afterEach(removeAll)

describe('the converted Heroku includes', () => {
  it.each(
    Object.entries(
      Object.groupBy(casesWithWords, ({ include, name }) => include ?? name)
    )
  )('%s shows every word its caller gives and none of its own', (_, cases) => {
    const shownWith = (suffix) =>
      cases.flatMap(({ template, context }) =>
        visibleMarkersOf(
          renderWith(template, {
            ...context,
            text: markWords(context.text, suffix)
          })
        )
      )
    const wordsWith = (suffix) =>
      cases.flatMap(({ context }) => wordsOf(markWords(context.text, suffix)))
    const shownFirst = shownWith('')
    const shownSecond = shownWith('-2')

    for (const marker of wordsWith('')) {
      expect(shownFirst).toContain(marker)
      expect(shownSecond).not.toContain(marker)
    }
    for (const marker of wordsWith('-2')) {
      expect(shownSecond).toContain(marker)
      expect(shownFirst).not.toContain(marker)
    }
  })

  it('puts the county, parish and holding it was given in their boxes', () => {
    const [{ template, context }] = casesWithWords.filter(
      ({ name }) => name === 'cph number input'
    )

    const fields = load(renderWith(template, context))('input')
      .map((_, input) => input.attribs.value)
      .get()

    expect(fields).toEqual(['12', '345', '6789'])
  })

  it('asks for every address field but the county when the caller omits the county', () => {
    const [{ template, context }] = casesWithWords.filter(
      ({ name }) => name === 'address book manual address fields'
    )

    const fieldsShown = load(
      renderWith(template, { ...context, omitsCounty: true })
    )('input[data-manual-field]')
      .map((_, input) => input.attribs['data-manual-field'])
      .get()

    expect(fieldsShown).toEqual([
      'nameOrOrganisation',
      'addressLine1',
      'addressLine2',
      'townOrCity',
      'postcode',
      'email',
      'phone'
    ])
  })
})

describe('the notification status include', () => {
  const statusCase = (name) =>
    includeCases.find(
      ({ name: candidate }) => candidate === `notification status, ${name}`
    )
  const statusOf = (name) =>
    load(renderWith(statusCase(name).template, statusCase(name).context))

  it('shows a draft as a blue tag beside the reference in the standard style', () => {
    const status = statusOf('a draft in the standard style')

    expect(status('.govuk-tag').text().trim()).toBe('Draft')
    expect(status('.govuk-tag').hasClass('govuk-tag--blue')).toBe(true)
    expect(status('.app-notification-status__reference').text()).toBe(
      'GBN-AG-1'
    )
  })

  it('shows a template as a grey tag with the template name as its reference', () => {
    const status = statusOf('a template in the standard style')

    expect(status('.govuk-tag').text().trim()).toBe('Template')
    expect(status('.govuk-tag').hasClass('govuk-tag--grey')).toBe(true)
    expect(status('.app-notification-status__reference').text()).toBe(
      'My template'
    )
  })

  it('shows any other status as a purple tag', () => {
    const status = statusOf('a submitted notification in the standard style')

    expect(status('.govuk-tag').hasClass('govuk-tag--purple')).toBe(true)
  })

  it('shows the compact style with the status as its modifier and no cancel control unless amending', () => {
    const status = statusOf('a submitted notification in the compact style')

    expect(status('.app-status-tag--action-needed').text()).toBe(
      'Action needed'
    )
    expect(status('.app-notification-status__cancel-link')).toHaveLength(0)
  })

  it('shows an amend in the compact style as its tag, its reference and a cancel link to the address the caller gives', () => {
    const status = statusOf(
      'an amend with a cancel link that opens the cancel dialog'
    )

    expect(status('.app-status-tag--amend').text()).toBe('Amend')
    expect(status('.app-notification-status__reference').text()).toBe(
      'GBN-AG-3'
    )
    expect(status('a.app-notification-status__cancel-link').attr('href')).toBe(
      '/testing3/notifications/cancel-amend?returnTo=%2Ftesting3%2Freview'
    )
    expect(status('.app-notification-status--amend')).toHaveLength(1)
  })

  it('offers no cancel control for a status of any kind but amend, even when its words are the amend word', () => {
    const { template, context } = statusCase(
      'an amend with a cancel link that opens the cancel dialog'
    )
    const statusOfKind = (kind) =>
      load(
        renderWith(template, {
          ...context,
          statusModel: { ...context.statusModel, kind }
        })
      )

    for (const kind of ['notification', 'draft', 'template']) {
      const status = statusOfKind(kind)
      expect(status('.app-status-tag--amend').text()).toBe('Amend')
      expect(status('.app-notification-status__cancel-link')).toHaveLength(0)
      expect(status('.app-notification-status--amend')).toHaveLength(0)
    }
  })

  it('makes the cancel link of an amend open the cancel amend dialog', () => {
    const status = statusOf(
      'an amend with a cancel link that opens the cancel dialog'
    )

    expect(
      status('a.app-notification-status__cancel-link').attr('data-dialog-open')
    ).toBe('cancel-amend-dialog')
  })

  it('shows an amend in the standard style with its cancel link', () => {
    const { template, context } = statusCase(
      'an amend with a cancel link that opens the cancel dialog'
    )
    const status = load(
      renderWith(template, { ...context, statusStyle: 'standard' })
    )

    expect(status('.govuk-tag').text().trim()).toBe('Amend')
    expect(status('a.app-notification-status__cancel-link').attr('href')).toBe(
      context.statusModel.cancelAmendHref
    )
  })
})

describe('the notification status of a converted notification page', () => {
  const amendStatusOf = (cancelAmendHref) =>
    load(
      renderWith(
        '{% include "includes/converted-heroku/notification-pages/_notification-status.html" %}',
        amendingViewContextOf({ cancelAmendHref })
      )
    )

  it('links its cancel amend control and its dialog to the cancel amend address given, with a link styled back button', () => {
    const status = amendStatusOf('/import-notification/cancel-amend')

    expect(status('a.app-notification-status__cancel-link').attr('href')).toBe(
      '/import-notification/cancel-amend'
    )
    expect(status('#cancel-amend-dialog a.govuk-button').attr('href')).toBe(
      '/import-notification/cancel-amend'
    )
    expect(
      status('#cancel-amend-dialog [data-dialog-close]').hasClass('govuk-link')
    ).toBe(true)
  })
})

describe('the success banner', () => {
  const bannerWith = (classes) =>
    load(
      renderWith(
        `{% from "includes/converted-heroku/dashboard-pages/_success-banner.html" import successBanner with context %}{{ successBanner("Cattle is ready.","${classes}") }}`,
        { content: { text: { dashboard: { successTitle: 'Success' } } } }
      )
    )('.govuk-notification-banner')

  it('shows the message as its heading under the success title, with the class it is given, dismissed after 5 seconds', () => {
    const classes = 'app-view-template-page__success-banner'

    const banner = bannerWith(classes)

    expect(banner.hasClass('govuk-notification-banner--success')).toBe(true)
    expect(banner.hasClass(classes)).toBe(true)
    expect(banner.find('.govuk-notification-banner__title').text().trim()).toBe(
      'Success'
    )
    expect(banner.find('h3.govuk-notification-banner__heading').text()).toBe(
      'Cattle is ready.'
    )
    expect(banner.attr('data-auto-dismiss-ms')).toBe('5000')
  })
})

describe('the form actions of a question page', () => {
  const formActionsCase = (name) =>
    includeCases.find(
      ({ name: candidate }) => candidate === `form actions, ${name}`
    )
  const actionsShown = (page) => ({
    buttons: page('.govuk-button')
      .map((_, button) => ({
        text: page(button).text().trim(),
        value: button.attribs.value
      }))
      .get(),
    cancel: page('.app-origin-form-actions__cancel a')
      .map((_, link) => ({
        text: page(link).text().trim(),
        href: link.attribs.href
      }))
      .get(),
    returnToOverview: page('.app-origin-form-actions__cancel button')
      .map((_, button) => page(button).text().trim())
      .get()
  })
  const actionsOf = (name, extra = {}) => {
    const { template, context } = formActionsCase(name)
    return actionsShown(load(renderWith(template, { ...context, ...extra })))
  }
  const words = formActionsCase('a notification').context.content.text

  it('offers continue, save and return and a cancel to the overview for a notification', () => {
    expect(actionsOf('a notification')).toEqual({
      buttons: [
        { text: words.continue, value: 'continue' },
        { text: words.saveAndReturn, value: 'hub' }
      ],
      cancel: [{ text: words.cancelAndReturn, href: '/notification-hub' }],
      returnToOverview: []
    })
  })

  it('offers continue alone on a continue only page for a notification and a template', () => {
    const continueAlone = {
      buttons: [{ text: words.continue, value: 'continue' }],
      cancel: [],
      returnToOverview: []
    }

    expect(actionsOf('a notification on a continue only page')).toEqual(
      continueAlone
    )
    expect(actionsOf('a template on a continue only page')).toEqual(
      continueAlone
    )
  })

  it('offers save and return and a cancel to the template while a template section is changed', () => {
    const { formActions } = formActionsCase('a template section').context

    expect(actionsOf('a template section')).toEqual({
      buttons: [{ text: formActions.saveAndReturn, value: 'continue' }],
      cancel: [{ text: formActions.cancel, href: formActions.cancelHref }],
      returnToOverview: []
    })
  })

  it('offers save and return to the template and a cancel to the review while a template is made', () => {
    const { formActions } = formActionsCase('a template').context

    expect(actionsOf('a template')).toEqual({
      buttons: [
        { text: words.continue, value: 'continue' },
        { text: formActions.saveAndReturn, value: 'hub' }
      ],
      cancel: [{ text: formActions.cancel, href: '/review-notification' }],
      returnToOverview: []
    })
  })

  it('offers save and return to the review, save and continue and save and return to the overview while amending', () => {
    const { formActions } = formActionsCase('an amend').context

    expect(actionsOf('an amend')).toEqual({
      buttons: [
        { text: formActions.saveAndReturn, value: 'review' },
        { text: words.continue, value: 'continue' }
      ],
      cancel: [],
      returnToOverview: [formActions.returnToOverview]
    })
  })

  it('gives the origin of the import page the same actions as its continue only form actions in each mode', () => {
    const originActionsOf = (name) => {
      const { context } = formActionsCase(name)
      return actionsShown(
        load(
          renderWith(
            '{% include "includes/converted-heroku/notification-pages/origin-of-the-import.html" %}',
            {
              ...context,
              continueOnly: undefined,
              data: {},
              answers: {},
              content: {
                heading: 'Origin',
                text: { ...originPageWords, ...context.content.text }
              }
            }
          )
        )
      )
    }

    expect(originActionsOf('a notification')).toEqual(
      actionsOf('a notification on a continue only page')
    )
    expect(originActionsOf('a template')).toEqual(
      actionsOf('a template on a continue only page')
    )
    expect(originActionsOf('a template section')).toEqual(
      actionsOf('a template section')
    )
    expect(originActionsOf('an amend')).toEqual(actionsOf('an amend'))
  })
})

describe('the transporter field includes', () => {
  const rendered = (name) => {
    const { template, context } = includeCases.find(
      ({ name: candidate }) => candidate === name
    )
    return load(renderWith(template, context))
  }

  it('shows the postcode step of the lookup with its own field, button and manual entry', () => {
    const page = rendered(
      'transporter private fields, the postcode step of the lookup'
    )

    expect(page('#address-postcode')).toHaveLength(1)
    expect(page('button[value="find"]').text().trim()).toBe('Find address')
    expect(page('button[value="manual"]').text()).toBe('Enter address manually')
    expect(page('#transporter-private-address-line-1')).toHaveLength(0)
  })

  it('shows the results step as a select that counts the addresses found and keeps the name and postcode as hidden fields', () => {
    const page = rendered(
      'transporter private fields, the results step of the lookup'
    )

    expect(page('#address-result option').first().text()).toBe(
      '2 addresses found'
    )
    expect(
      page('input[type="hidden"]')
        .map((_, input) => input.attribs.name)
        .get()
    ).toEqual(['transporterPrivateName', 'addressPostcode'])
  })

  it('shows the commercial transporter’s country as a disabled select with the value kept in a hidden field', () => {
    const page = rendered(
      'transporter commercial fields, details without the lookup'
    )

    expect(
      page('#transporter-commercial-country').attr('disabled')
    ).toBeDefined()
    expect(
      page('input[name="transporterCommercialCountry"]').attr('value')
    ).toBe('France')
  })
})

const cancelAmendHref = '/journey/cancel-amend?return=%2Fjourney%2Freview'

describe('the cancel amend control of a journey that confirms the cancel on its own page', () => {
  const renderedIn = (template, { cancelAmendOpensPage }) =>
    load(
      renderWith(
        template,
        amendingViewContextOf({ cancelAmendHref, cancelAmendOpensPage })
      )
    )
  const statusTemplate =
    '{% include "includes/converted-heroku/notification-pages/_notification-status.html" %}'
  const dialogScriptTemplate =
    '{% include "includes/converted-heroku/notification-pages/_cancel-amend-dialog-script.html" %}'
  const dialogScriptsIn = (page) =>
    page('script[src="/public/javascripts/confirmation-dialog.js"]')

  it('links the cancel amend control to the cancel amend page, with no dialog to open', () => {
    const status = renderedIn(statusTemplate, { cancelAmendOpensPage: true })

    expect(status('a.app-notification-status__cancel-link').attr('href')).toBe(
      cancelAmendHref
    )
    expect(status('[data-dialog-open]')).toHaveLength(0)
    expect(status('#cancel-amend-dialog')).toHaveLength(0)
  })

  it('loads no confirmation dialog script when the cancel amend opens its own page', () => {
    const page = renderedIn(dialogScriptTemplate, {
      cancelAmendOpensPage: true
    })

    expect(dialogScriptsIn(page)).toHaveLength(0)
  })

  it('loads the confirmation dialog script once when the cancel amend opens a dialog', () => {
    const page = renderedIn(dialogScriptTemplate, {
      cancelAmendOpensPage: false
    })

    expect(dialogScriptsIn(page)).toHaveLength(1)
  })
})

describe('the cancel amend button of the review of an amended notification', () => {
  const reviewWith = ({ cancelAmendOpensPage }) => {
    const context = amendingViewContextOf({
      cancelAmendHref,
      cancelAmendOpensPage,
      text: { continue: 'Continue' }
    })
    const page = load(
      renderWith(
        '{% include "includes/converted-heroku/notification-pages/review-notification.html" %}',
        { ...context, sections: [], page: { path: '/journey/review' } }
      )
    )
    const cancelAmendButton = page('a.govuk-button').filter(
      (_, element) =>
        page(element).text().trim() ===
        context.content.text.notificationStatus.cancelAmend
    )
    return { page, cancelAmendButton }
  }

  it('links the button to the cancel amend page, with no dialog to open, when the cancel amend opens its own page', () => {
    const { page, cancelAmendButton } = reviewWith({
      cancelAmendOpensPage: true
    })

    expect(cancelAmendButton.attr('href')).toBe(cancelAmendHref)
    expect(cancelAmendButton.attr('data-dialog-open')).toBeUndefined()
    expect(page('#cancel-amend-dialog')).toHaveLength(0)
  })

  it('makes the button open the cancel amend dialog when the cancel amend opens a dialog', () => {
    const { cancelAmendButton } = reviewWith({ cancelAmendOpensPage: false })

    expect(cancelAmendButton.attr('href')).toBe(cancelAmendHref)
    expect(cancelAmendButton.attr('data-dialog-open')).toBe(
      'cancel-amend-dialog'
    )
  })
})

describe('the build differences note', () => {
  const noteOf = (differences) =>
    load(
      renderWith(
        '{% include "includes/converted-heroku/build-differences-note.html" %}',
        { content: { text: buildDifferencesPageTextOf(differences) } }
      )
    )
  const itemsIn = (note, container) =>
    note(`${container} .app-build-differences__item`)
      .map((_, item) => shownText(note(item)))
      .get()
  const shownItemOf = ({ what, built, designed }) =>
    `${what} ${buildDifferencesNoteWords.built} ${built} ${buildDifferencesNoteWords.designed} ${designed}`
  const noteSummaryFor = (count) =>
    buildDifferencesNoteWords.summary.replace('{count}', String(count))

  it('shows the note words and each difference with its built and designed labels in the wide screen panel', () => {
    const note = noteOf(twoBuildDifferences)

    expect(shownText(note('aside .app-build-differences__tag'))).toBe(
      buildDifferencesNoteWords.tag
    )
    expect(shownText(note('aside h2'))).toBe(buildDifferencesNoteWords.heading)
    expect(itemsIn(note, 'aside')).toEqual(twoBuildDifferences.map(shownItemOf))
  })

  it('shows the same differences in a closed details element whose summary counts them', () => {
    const note = noteOf(twoBuildDifferences)

    expect(note('details').attr('open')).toBeUndefined()
    expect(shownText(note('details summary'))).toBe(
      noteSummaryFor(twoBuildDifferences.length)
    )
    expect(itemsIn(note, 'details')).toEqual(
      twoBuildDifferences.map(shownItemOf)
    )
  })

  it("shows the page's as-designed line and a count of 0 for an empty list", () => {
    const note = noteOf([])

    expect(shownText(note('aside p'))).toBe(
      buildDifferencesNoteWords.builtAsDesigned
    )
    expect(shownText(note('details summary'))).toBe(noteSummaryFor(0))
    expect(note('.app-build-differences__item')).toHaveLength(0)
  })

  it('shows nothing for a page that declares no list of differences', () => {
    expect(noteOf(undefined)('.app-build-differences')).toHaveLength(0)
  })

  it("shows the list its page hook gives, and its count, in place of the page text's list", () => {
    const [hookDifference] = twoBuildDifferences
    const note = load(
      renderWith(
        '{% include "includes/converted-heroku/build-differences-note.html" %}',
        {
          content: { text: buildDifferencesPageTextOf(twoBuildDifferences) },
          buildDifferences: [hookDifference]
        }
      )
    )

    expect(itemsIn(note, 'aside')).toEqual([shownItemOf(hookDifference)])
    expect(shownText(note('details summary'))).toBe(noteSummaryFor(1))
  })
})

describe('the address details page', () => {
  const asBuilt = journeyContext('first-notification-as-built')
  const asBuiltWords = asBuilt.pageWordsOf('address-book-lookup')
  const renderedDetailsPage = (hooks, ctx) =>
    load(
      renderWith(
        '{% extends "includes/converted-heroku/notification-pages/address-book-lookup.html" %}',
        {
          ...modelOf(hooks, ctx),
          page: {},
          data: ctx.data,
          content: ctx.page.content
        }
      )
    )
  const actionsOf = (page) =>
    page('button[name="action"]')
      .map((_, button) => ({
        value: button.attribs.value,
        text: shownText(page(button))
      }))
      .get()
  const asBuiltPage = addressBookLookupPageOf({
    detailsForm: 'as-built',
    opensFindAddress: false
  })

  it('shows the caption and status above the heading, and the section add words on its two save buttons and its cancel link to the overview, when the as-built form adds for a section', () => {
    const page = renderedDetailsPage(
      asBuiltPage,
      asBuilt.contextForPage('address-book-lookup', {
        query: { from: 'place-of-origin' }
      })
    )

    expect(shownText(page('.govuk-caption-l'))).toBe(asBuiltWords.caption)
    expect(page('.app-notification-status')).toHaveLength(1)
    expect(shownText(page('legend'))).toBe(asBuiltWords.sectionAdd.uses.legend)
    expect(actionsOf(page)).toEqual([
      { value: 'select', text: asBuiltWords.sectionAdd.save.select },
      { value: 'return', text: asBuiltWords.sectionAdd.save.return }
    ])
    expect(page('form a.govuk-link').attr('href')).toBe(
      asBuilt.pageAddressOf('notification-hub')
    )
    expect(shownText(page('form a.govuk-link'))).toBe(
      asBuiltWords.sectionAdd.cancel
    )
  })

  it('shows one save button and a cancel link to the address book when the as-built form adds from the address book', () => {
    const page = renderedDetailsPage(
      asBuiltPage,
      asBuilt.contextForPage('address-book-lookup', {
        data: {
          addressBookAddressCategory: 'origin-and-consignor',
          addressBookAddressType: 'place-of-origin'
        }
      })
    )

    expect(page('.app-notification-status')).toHaveLength(0)
    expect(actionsOf(page)).toEqual([
      { value: 'continue', text: asBuiltWords.save.add }
    ])
    expect(page('form a.govuk-link').attr('href')).toBe(
      asBuilt.pageAddressOf('address-book')
    )
    expect(shownText(page('form a.govuk-link'))).toBe(
      asBuiltWords.cancel.addressBook
    )
  })

  it('shows its save and cancel buttons with the designed form', () => {
    const designed = journeyContext('heroku-first-notification')
    const words = designed.pageWordsOf('address-book-lookup')

    const page = renderedDetailsPage(
      addressBookLookupPageOf(),
      designed.contextForPage('address-book-lookup', {
        data: { addressBookAddressType: 'consignee' }
      })
    )

    expect(page('.govuk-caption-l')).toHaveLength(0)
    expect(actionsOf(page)).toEqual([
      { value: 'continue', text: words.save.add },
      { value: 'cancel', text: words.cancel.addressBook }
    ])
  })
})

describe('the notification card of a dashboard', () => {
  const cardOf = (notification) =>
    load(
      renderWith(
        '{% from "includes/converted-heroku/dashboard-pages/_notification-card.html" import notificationCard %}{{ notificationCard(notification, { notification: "Notification" }) }}',
        { notification }
      )
    )

  it('captions the card with the caption given, above its reference', () => {
    const card = cardOf({
      reference: 'GB.2026.7963913 - CHEDA',
      caption: 'Live animals'
    })

    expect(
      card(
        '.app-notification-dashboard-notification-card__heading .govuk-caption-m'
      ).text()
    ).toBe('Live animals')
  })

  it('has no caption when none is given', () => {
    expect(
      cardOf({ reference: 'GB.2026.7963913 - CHEDA' })('.govuk-caption-m')
    ).toHaveLength(0)
  })
})

describe('the links of a chosen address on the roles and addresses page', () => {
  const rolesWords = journeyContext('first-notification-as-built').pageWordsOf(
    'roles-and-addresses'
  )
  const rolesPageWith = ({ linksBelowAddress }) =>
    load(
      renderWith(
        '{% include "includes/converted-heroku/notification-pages/roles-and-addresses.html" %}',
        {
          data: {},
          answers: {},
          page: { path: '/journey/roles-and-addresses' },
          content: { heading: 'Roles heading', text: rolesWords },
          linksBelowAddress,
          sections: [
            {
              heading: 'Address section',
              hint: 'Address hint',
              selectedAddress: { name: 'Origin Farm', lines: ['1 Farm Lane'] },
              changeHref: '/journey/consignment-address-select'
            },
            {
              heading: 'CPH section',
              hint: 'CPH hint',
              selectedCphNumber: '12/345/6789',
              changeHref: '/journey/cph-number'
            }
          ]
        }
      )
    )
  const linksAfterBoxes = (page) =>
    page('.app-roles-and-addresses-page__selected-address')
      .map((_, box) =>
        page(box)
          .next()
          .find('a')
          .map((_, link) => ({
            text: shownText(page(link)),
            href: page(link).attr('href')
          }))
          .get()
      )
      .get()

  it('puts Change and Edit details after the box of a chosen address, and Change alone after the box of a CPH number, with the links below the address', () => {
    const page = rolesPageWith({ linksBelowAddress: true })

    expect(linksAfterBoxes(page)).toEqual([
      { text: rolesWords.change, href: '/journey/consignment-address-select' },
      { text: rolesWords.editDetails, href: '#' },
      { text: rolesWords.change, href: '/journey/cph-number' }
    ])
  })

  it('puts Change inside the box of each chosen address otherwise', () => {
    const page = rolesPageWith({ linksBelowAddress: false })

    expect(
      page('.app-roles-and-addresses-page__selected-address a')
        .map((_, link) => page(link).attr('href'))
        .get()
    ).toEqual(['/journey/consignment-address-select', '/journey/cph-number'])
  })
})

describe('the View link on each row of the address picker', () => {
  const pickerWordsOf = (journeyId) =>
    journeyContext(journeyId).pageWordsOf('consignment-address-select')
  const viewLinkOf = (words) => {
    const page = load(
      renderWith(
        '{% include "includes/converted-heroku/notification-pages/consignment-address-select.html" %}',
        {
          data: {},
          answers: {},
          page: { path: '/journey/consignment-address-select' },
          content: { heading: 'Picker heading', text: words },
          sectionHeading: 'Place of origin',
          addresses: [
            {
              id: 'origin-farm',
              name: 'Origin Farm',
              addressLines: ['1 Farm Lane'],
              country: 'Ireland',
              viewHref: '/journey/address-book-view?addressId=origin-farm'
            }
          ]
        }
      )
    )
    return page('.app-consignment-address-select-table__cell--action a')
  }

  it('follows the shown word with the page file’s hidden word when it gives one', () => {
    const words = pickerWordsOf('first-notification-as-built')

    const link = viewLinkOf(words)

    expect(link.text()).toBe(
      `${words.table.viewDetails.text} ${words.table.viewDetails.hiddenText}`
    )
    expect(link.find('.govuk-visually-hidden').text()).toBe(
      ` ${words.table.viewDetails.hiddenText}`
    )
  })

  it('shows the page file’s word alone when it gives no hidden word', () => {
    const words = pickerWordsOf('heroku-first-notification')

    const link = viewLinkOf(words)

    expect(link.text()).toBe(words.table.viewDetails.text)
  })
})

describe('the type size classes of the address picker', () => {
  const pickerClassesWith = (context) =>
    load(
      renderWith(
        '{% include "includes/converted-heroku/notification-pages/consignment-address-select.html" %}',
        {
          data: {},
          answers: {},
          page: { path: '/journey/consignment-address-select' },
          content: {
            heading: 'Picker heading',
            text: journeyContext('import-notification').pageWordsOf(
              'consignment-address-select'
            )
          },
          sectionHeading: 'Place of origin',
          addresses: [],
          ...context
        }
      )
    )('.app-consignment-address-select-page')
      .attr('class')
      .split(' ')
      .filter((className) =>
        className.startsWith('app-consignment-address-select-page--')
      )

  it.each([
    ['in its standard type', {}, []],
    [
      'in its large type',
      { largeType: true },
      ['app-consignment-address-select-page--large-type']
    ],
    [
      'in its large type with the smaller heading while following the address types design',
      { largeType: true, showsAddressTypesDesign: true },
      [
        'app-consignment-address-select-page--large-type',
        'app-consignment-address-select-page--heading-l'
      ]
    ],
    [
      'in its standard type while following the address types design without the large type',
      { showsAddressTypesDesign: true },
      []
    ]
  ])('sets the page %s', (_, context, modifiers) => {
    expect(pickerClassesWith(context)).toEqual(modifiers)
  })
})

describe('the error summary of the review of a notification', () => {
  const reviewWords = journeyContext('first-notification-as-built').pageWordsOf(
    'review-notification'
  )
  const errorList = [{ text: 'Complete origin of import', href: '#origin' }]
  const classesOfFirstTwoBlocksWith = (context) => {
    const page = load(
      renderWith(
        '{% include "includes/converted-heroku/notification-pages/review-notification.html" %}',
        {
          data: {},
          answers: {},
          sections: [],
          readOnly: true,
          errorList,
          page: { path: '/journey/review-notification' },
          content: { heading: 'Review heading', text: reviewWords },
          ...context
        }
      )
    )
    return page('.app-review-notification-page')
      .children()
      .slice(0, 2)
      .map((_, block) => page(block).attr('class').split(' ')[0])
      .get()
  }

  it('comes before the record header, which holds the heading', () => {
    expect(
      classesOfFirstTwoBlocksWith({
        recordHeader: {
          reference: 'GBN-AG-26-000001',
          form: 'as-built',
          status: { text: reviewWords.recordHeader.statuses.draft },
          actionButtons: [],
          importReferenceRows: []
        }
      })
    ).toEqual(['govuk-error-summary', 'app-record-header'])
  })
})
