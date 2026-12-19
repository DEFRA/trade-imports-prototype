const KEPT_KEYS = [
  'account',
  'addressBookAddedAddresses',
  'draftNotifications',
  'deletedNotificationReferences',
  'submittedNotifications',
  'savedTemplates',
  'deletedTemplateIds'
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
  for (const key of sessionKeys.filter((name) => !KEPT_KEYS.includes(name))) {
    delete data[key]
  }
  Object.assign(data, {
    notificationType,
    notificationStatus: 'Draft',
    startedFromCategoryDashboard
  })
}

module.exports = { startNotification }
