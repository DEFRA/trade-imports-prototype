/**
 * Whether the value names a type a notification can be started with.
 */
function isNotificationType(value) {
  const notificationTypes = ['live-animals', 'germinal-products']
  return notificationTypes.includes(value)
}

/**
 * Whether the notification type name, in any case, names germinal products.
 */
const isGerminalNotificationType = (notificationTypeName) =>
  String(notificationTypeName || '')
    .toLowerCase()
    .includes('germinal')

/**
 * The notification type a category label names: germinal products when it
 * names germinal products, live animals otherwise.
 */
const notificationTypeOfCategoryLabel = (categoryLabel) =>
  isGerminalNotificationType(categoryLabel)
    ? 'germinal-products'
    : 'live-animals'

/**
 * Whether a notification of the type searches the live animals commodities:
 * a live animals notification, or one with no type yet.
 */
const searchesLiveAnimals = (notificationType) =>
  !notificationType || notificationType === 'live-animals'

/**
 * Whether a notification of the type searches the germinal products
 * commodities.
 */
const searchesGerminalProducts = (notificationType) =>
  notificationType === 'germinal-products'

/**
 * Whether the transporter pages show the authorisation guidance for a
 * notification of the type. With `needsChosenLiveAnimals` set, a notification
 * with no type yet does not show it.
 */
const showsAuthorisationGuidance = (
  notificationType,
  { needsChosenLiveAnimals = false } = {}
) =>
  needsChosenLiveAnimals
    ? notificationType === 'live-animals'
    : searchesLiveAnimals(notificationType)

/**
 * Whether the add transporter page shows its banner for a notification of the
 * type: every type except germinal products.
 */
const showsAddTransporterBanner = (notificationType) =>
  !searchesGerminalProducts(notificationType)

module.exports = {
  isNotificationType,
  isGerminalNotificationType,
  notificationTypeOfCategoryLabel,
  searchesLiveAnimals,
  searchesGerminalProducts,
  showsAuthorisationGuidance,
  showsAddTransporterBanner
}
