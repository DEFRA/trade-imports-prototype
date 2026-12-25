import { describe, expect, it } from 'vitest'

const { CHED_REFERENCE_FORMAT } = require('./draft-reference')
const {
  researchRoundNotificationHooksOf
} = require('./research-round-notification-hooks')

describe('a research round notification hooks', () => {
  it('maps both type dashboards to one dashboard page and the delete, amend, cancel amend and copy as new ids to their action pages', () => {
    const { hooks, actionPages } = researchRoundNotificationHooksOf()

    expect(hooks['live-animals']).toBe(hooks['germinal-products'])
    expect(hooks['delete-notification']).toBe(
      actionPages.deleteNotificationPage
    )
    expect(hooks['amend-notification']).toBe(actionPages.amendNotificationPage)
    expect(hooks['cancel-amend']).toBe(actionPages.cancelAmendPage)
    expect(hooks['copy-as-new']).toBe(actionPages.copyAsNewPage)
  })

  it('maps the actions, changes and inspection ids to three distinct list pages, none of them the type dashboard page', () => {
    const { hooks } = researchRoundNotificationHooksOf()
    const listPages = [hooks.actions, hooks.changes, hooks.inspection]

    listPages.forEach((listPage) => {
      expect(listPage).toEqual(expect.any(Object))
      expect(listPage).not.toBe(hooks['live-animals'])
    })
    expect(new Set(listPages).size).toBe(3)
  })

  it('hands back make template and cancel make template pages with a load hook', () => {
    const { actionPages } = researchRoundNotificationHooksOf()

    expect(actionPages.makeTemplatePage).toEqual(
      expect.objectContaining({ load: expect.any(Function) })
    )
    expect(actionPages.cancelMakeTemplatePage).toEqual(
      expect.objectContaining({ load: expect.any(Function) })
    )
  })

  it('hands back the CHED reference format', () => {
    expect(researchRoundNotificationHooksOf().referenceFormat).toBe(
      CHED_REFERENCE_FORMAT
    )
  })
})
