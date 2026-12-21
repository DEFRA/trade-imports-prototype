import { afterEach, describe, expect, it } from 'vitest'
import { load } from 'cheerio'

const { trackTempDirs } = require('../../../../test-support/content-folder')
const { viewEngine } = require('../../../../test-support/view-engine')
const {
  includeCases
} = require('../../../../test-support/converted-include-cases')

const { tempDir, removeAll } = trackTempDirs()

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
    const status = statusOf('an amend with a cancel link')

    expect(status('.app-status-tag--amend').text()).toBe('Amend')
    expect(status('.app-notification-status__reference').text()).toBe(
      'GBN-AG-3'
    )
    expect(status('a.app-notification-status__cancel-link').attr('href')).toBe(
      '/testing3/notifications/cancel-amend?returnTo=%2Ftesting3%2Freview'
    )
    expect(status('.app-notification-status--amend')).toHaveLength(1)
  })

  it('shows an amend as a button that opens the cancel modal', () => {
    const status = statusOf('an amend with a cancel modal')

    expect(
      status('button.app-notification-status__cancel-link').attr(
        'data-modal-open'
      )
    ).toBe('cancel-amend-modal')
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
