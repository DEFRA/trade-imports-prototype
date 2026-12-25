const {
  ADDRESS_BOOK_DESIGN_KEY,
  ADDRESS_TYPES_DESIGN_KEY
} = require('./design-switches')

const KEYS_KEPT_ACROSS_NOTIFICATIONS = [
  'account',
  'addressBookAddedAddresses',
  'draftNotifications',
  'deletedNotificationReferences',
  'submittedNotifications',
  'savedTemplates',
  'deletedTemplateIds',
  ADDRESS_BOOK_DESIGN_KEY,
  ADDRESS_TYPES_DESIGN_KEY
]

/**
 * Removes each key of sessionKeys apart from the kept keys, keeps every key it
 * does not name, and starts a draft of notificationType: it writes
 * notificationType, notificationStatus 'Draft' and
 * startedFromCategoryDashboard.
 */
function startNotification(
  data,
  { sessionKeys, notificationType = null, startedFromCategoryDashboard = false }
) {
  for (const key of sessionKeys.filter(
    (name) => !KEYS_KEPT_ACROSS_NOTIFICATIONS.includes(name)
  )) {
    delete data[key]
  }
  Object.assign(data, {
    notificationType,
    notificationStatus: 'Draft',
    startedFromCategoryDashboard
  })
}

module.exports = { KEYS_KEPT_ACROSS_NOTIFICATIONS, startNotification }
