const {
  copyAddressInto,
  parseCopyAction,
  sectionStates
} = require('./address-sections')
const { isNotificationComplete } = require('./notification-completeness')
const { trimmed } = require('../converted-heroku/posted-values')
const {
  overviewAddressOf,
  returnToOverview
} = require('../converted-heroku/save-and-return')

const rolesAndAddressesPage = {
  get(ctx, model) {
    Object.assign(model, {
      overviewAddress: overviewAddressOf(ctx),
      sections: sectionStates(
        ctx.journey,
        ctx.data,
        ctx.page.content.text.sections
      )
    })
  },

  validate(ctx) {
    const copy = parseCopyAction(trimmed(ctx.body.action))
    return {
      ok: true,
      value: { copy }
    }
  },

  process(ctx, { copy }) {
    if (copy) {
      if (!copyAddressInto(ctx.data, copy.sectionId, copy.sourceSectionId)) {
        console.warn('Same-as action refused, nothing copied', {
          journeyId: ctx.journey.id,
          pageId: ctx.page.id,
          sectionId: copy.sectionId
        })
      }
      return { redirect: ctx.page.path }
    }
    ctx.data.notificationComplete = isNotificationComplete(ctx)
    return returnToOverview(ctx)
  }
}

module.exports = { rolesAndAddressesPage }
