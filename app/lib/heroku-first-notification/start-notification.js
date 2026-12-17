const KEPT_LISTS = [
  'addressBookAddedAddresses',
  'draftNotifications',
  'deletedNotificationReferences',
  'submittedNotifications',
  'savedTemplates',
  'deletedTemplateIds'
]

const KEPT_RECORDS = [
  '_testing',
  '_designRelease21',
  '_testing2',
  '_testing3',
  '_testing4',
  '_entry',
  '_crossJourney',
  '_designRelease1Built'
]

const keptEntriesOf = (data) => [
  ...KEPT_LISTS.filter((key) => data[key]?.length).map((key) => [
    key,
    data[key]
  ]),
  ...KEPT_RECORDS.filter(
    (key) => data[key] && typeof data[key] === 'object'
  ).map((key) => [key, data[key]])
]

/**
 * Starts a new draft notification in the session: removes every answer except
 * the saved address book additions, drafts, deleted references, submitted
 * notifications, saved templates and the version markers.
 */
function startNotification(data) {
  const kept = keptEntriesOf(data)
  for (const key of Object.keys(data)) {
    delete data[key]
  }
  Object.assign(data, Object.fromEntries(kept), {
    notificationType: null,
    notificationStatus: 'Draft',
    startedFromCategoryDashboard: false
  })
}

module.exports = { startNotification }
