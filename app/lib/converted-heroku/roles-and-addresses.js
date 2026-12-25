const {
  copyAddressInto,
  parseCopyAction,
  removeFromSection,
  sectionIdRemovedBy,
  sectionStates
} = require('./address-sections')
const { TYPE_ADDED_BANNER_KEY } = require('./consignment-address-select')
const { followsAddressTypesDesign } = require('./design-switches')
const { filled } = require('./filled-text')
const { isNotificationComplete } = require('./notification-completeness')
const { trimmed } = require('./posted-values')
const { takeBannerChange, takeBannerName } = require('./success-banner')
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

function addedMessageOf(ctx) {
  const words = ctx.page.content.text
  const addedName = takeBannerName(ctx.data, 'consignmentAddressSuccessMessage')
  return addedName ? filled(words.addedBanner, { name: addedName }) : ''
}

function typeAddedMessageOf(ctx) {
  const typeAdded = takeBannerChange(ctx.data, TYPE_ADDED_BANNER_KEY)
  if (!typeAdded?.name) {
    return ''
  }
  const designWords = ctx.page.content.text.addressTypesDesign
  return filled(designWords.typeAddedBanners[typeAdded.sectionId], {
    name: typeAdded.name
  })
}

function sectionWordsWithDesignHints(words) {
  const { hints } = words.addressTypesDesign
  return Object.fromEntries(
    Object.entries(words.sections).map(([sectionId, sectionWords]) => [
      sectionId,
      Object.hasOwn(hints, sectionId)
        ? { ...sectionWords, hint: hints[sectionId] }
        : sectionWords
    ])
  )
}

function addressTypesModelOf(ctx, { offersRemove }) {
  const words = ctx.page.content.text
  return {
    addedMessage: typeAddedMessageOf(ctx) || addedMessageOf(ctx),
    showsAddressTypesDesign: true,
    sections: sectionStates(
      ctx.journey,
      ctx.data,
      sectionWordsWithDesignHints(words),
      { offersRemove }
    )
  }
}

function defaultSectionsModelOf(ctx, { offersRemove }) {
  return {
    addedMessage: addedMessageOf(ctx),
    sections: sectionStates(
      ctx.journey,
      ctx.data,
      ctx.page.content.text.sections,
      { offersRemove }
    )
  }
}

/**
 * The roles and addresses page's hooks.
 * @param {object} options
 * @param {boolean} options.asksForContactAddress Whether a notification needs a contact address to be complete.
 * @param {boolean} [options.offersRemove] Whether a section holding an address or CPH number offers to remove it.
 * @param {object} [options.identificationOptions] The options the journey names species and chooses identification fields with.
 * @param {boolean} [options.offersAddressDesigns] Follows the session's address types design: with it on, the sections show the page file's `addressTypesDesign` hints, the banner takes its title and says which address gained a type by being chosen, and each section is set apart.
 * @param {boolean} [options.linksBelowAddress] Puts Change below the box of a chosen address, address summary or CPH number rather than inside it, with the page file's `editDetails` link beside it for an address or address summary.
 */
function rolesAndAddressesPageOf({
  asksForContactAddress,
  offersRemove = false,
  identificationOptions,
  offersAddressDesigns = false,
  linksBelowAddress = false
}) {
  return {
    get(ctx, model) {
      const followsAddressTypes = followsAddressTypesDesign(ctx.data, {
        offersAddressDesigns
      })
      const sectionsModel = followsAddressTypes
        ? addressTypesModelOf(ctx, { offersRemove })
        : defaultSectionsModelOf(ctx, { offersRemove })
      Object.assign(model, sectionsModel, {
        overviewAddress: overviewAddressOf(ctx),
        linksBelowAddress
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
