const {
  GBN_REFERENCE_FORMAT,
  matchDraftReferenceToFormat,
  recordReferenceDrawnBeforeType
} = require('./draft-reference')
const { applyNotificationModeToView } = require('./notification-mode')

/**
 * A journey's context hook: on each page isNotificationPage names, it makes
 * the draft reference match referenceFormat, records a reference drawn
 * before the type, and gives the view what the notification's mode shows.
 *
 * @param {object} options
 * @param {function(object): boolean} options.isNotificationPage whether the
 *   hook context's page is a notification page
 * @param {object} [options.referenceFormat] a format draft-reference exports;
 *   the GBN format when not given
 * @param {object} [options.modeOptions] the options
 *   applyNotificationModeToView takes
 * @returns {{ context: function(object): void }}
 */
const notificationContextHookOf = ({
  isNotificationPage,
  referenceFormat = GBN_REFERENCE_FORMAT,
  modeOptions
}) => ({
  context(ctx) {
    if (!isNotificationPage(ctx)) {
      return
    }
    matchDraftReferenceToFormat(ctx.data, { format: referenceFormat })
    recordReferenceDrawnBeforeType(ctx.data, { format: referenceFormat })
    applyNotificationModeToView(ctx, modeOptions)
  }
})

module.exports = { notificationContextHookOf }
