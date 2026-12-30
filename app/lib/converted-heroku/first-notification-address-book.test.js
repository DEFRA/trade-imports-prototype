import { describe, expect, it } from 'vitest'
import { itLeavesTheAddressDesignsOff } from '../../../test-support/converted-journey-context'
import {
  JOURNEY_ID,
  contextForPage,
  pageAddressOf
} from '../../../test-support/heroku-first-notification-context'

const {
  firstNotificationAddressBookPage
} = require('./first-notification-address-book')
const { filled } = require('./filled-text')

describe('the address book page', () => {
  it('lists the first entries and shows the banner once with the name', () => {
    const data = {
      addressBookSuccessMessage: { kind: 'deleted', name: 'ACME' }
    }
    const ctx = contextForPage('address-book', { data })
    const model = {}

    firstNotificationAddressBookPage.get(ctx, model)

    expect(model.rows).toHaveLength(8)
    expect(model.successMessage).toBe(
      filled(ctx.page.content.text.banner.deleted, { name: 'Acme' })
    )
    const second = {}
    firstNotificationAddressBookPage.get(ctx, second)
    expect(second.successMessage).toBe('')
  })

  it('offers each row the view page for its id', () => {
    const ctx = contextForPage('address-book', { data: {} })
    const model = {}

    firstNotificationAddressBookPage.get(ctx, model)

    expect(model.rows[0].viewHref).toBe(
      `${pageAddressOf('address-book-view')}?addressId=${model.rows[0].id}`
    )
  })
})

describe('the address designs on the address book page', () => {
  itLeavesTheAddressDesignsOff(JOURNEY_ID, {
    'address-book': firstNotificationAddressBookPage
  })
})
