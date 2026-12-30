import { describe, expect, it } from 'vitest'

const { researchRoundHooksOf } = require('./research-round-hooks')

describe('the hooks of a research round journey', () => {
  it('maps every template, address book and find address page id to a hook', () => {
    const hooks = researchRoundHooksOf({
      templateNotificationType: 'germinal-products'
    })

    expect(
      [
        'make-template',
        'cancel-make-template',
        'templates',
        'create-template',
        'view-template',
        'delete-template',
        'discard-template',
        'save-template',
        'use-template',
        'change-template-section',
        'address-book',
        'address-book-add',
        'address-book-lookup',
        'address-book-view',
        'delete-address',
        'find-address',
        'find-address-select'
      ].filter((pageId) => !hooks[pageId])
    ).toEqual([])
  })
})
