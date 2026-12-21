const {
  copyAddressInto,
  parseCopyAction,
  removeFromSection,
  sectionIdRemovedBy,
  sectionStates
} = require('./address-sections')
const { filled } = require('./filled-text')
const { isNotificationComplete } = require('./notification-completeness')
const { trimmed } = require('./posted-values')
const { takeBannerName } = require('./success-banner')
const { overviewAddressOf, returnToOverview } = require('./save-and-return')

function copyIntoSection(ctx, copy) {
  if (!copyAddressInto(ctx.data, copy.sectionId, copy.sourceSectionId)) {
    console.warn('Same-as action refused, nothing copied', {
      journeyId: ctx.journey.id,
      pageId: ctx.page.id,
      sectionId: copy.sectionId
    })
  }
}

function removeSection(ctx, sectionId) {
  if (removeFromSection(ctx.data, sectionId)) {
    console.info('Consignment address section cleared', {
      journeyId: ctx.journey.id,
      pageId: ctx.page.id,
      sectionId
    })
  } else {
    console.warn('Remove action names no section, nothing cleared', {
      journeyId: ctx.journey.id,
      pageId: ctx.page.id,
      sectionId
    })
  }
}

/**
 * The roles and addresses page's hooks.
 * @param {object} options
 * @param {boolean} options.asksForContactAddress Whether a notification needs a contact address to be complete.
 * @param {boolean} [options.offersRemove] Whether a section holding an address or CPH number offers to remove it.
 * @param {object} [options.identificationOptions] The options the journey names species and chooses identification fields with.
 */
function rolesAndAddressesPageOf({
  asksForContactAddress,
  offersRemove = false,
  identificationOptions
}) {
  return {
    get(ctx, model) {
      const words = ctx.page.content.text
      const addedName = takeBannerName(
        ctx.data,
        'consignmentAddressSuccessMessage'
      )
      Object.assign(model, {
        addedMessage: addedName
          ? filled(words.addedBanner, { name: addedName })
          : '',
        overviewAddress: overviewAddressOf(ctx),
        sections: sectionStates(ctx.journey, ctx.data, words.sections, {
          offersRemove
        })
      })
    },

    validate(ctx) {
      const action = trimmed(ctx.body.action)
      return {
        ok: true,
        value: {
          copy: parseCopyAction(action),
          removedSectionId: offersRemove
            ? sectionIdRemovedBy(action)
            : undefined
        }
      }
    },

    process(ctx, { copy, removedSectionId }) {
      if (copy) {
        copyIntoSection(ctx, copy)
        return { redirect: ctx.page.path }
      }
      if (removedSectionId) {
        removeSection(ctx, removedSectionId)
        return { redirect: ctx.page.path }
      }
      ctx.data.notificationComplete = isNotificationComplete(ctx, {
        asksForContactAddress,
        identificationOptions
      })
      return returnToOverview(ctx)
    }
  }
}

module.exports = { rolesAndAddressesPageOf }
