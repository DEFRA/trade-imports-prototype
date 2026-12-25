const realData = require('./real-data')
const { readHerokuOnlyData } = require('./heroku-only-data')

const TRANSPORTER_TYPES = ['commercial', 'private']
const TRANSPORTER_BANNER_KEY = 'transporterSuccessMessage'
const ADDING_TRANSPORTER_FROM_ADDRESS_BOOK_KEY =
  'addingTransporterFromAddressBook'
const COMMERCIAL_TRANSPORTER_COUNTRY = 'Northern Ireland'
const NORTHERN_IRELAND_APPROVER = 'Northern Ireland'

const searchTextOf = ({ name, address, approvalNumber, type, status }) =>
  [name, address, approvalNumber, type, status].join(' ').toLowerCase()

/**
 * The transporter type, commercial or private, the value names without
 * regard to case, or an empty string when it names neither.
 */
const transporterTypeOf = (value) => {
  const type = String(value ?? '')
    .trim()
    .toLowerCase()
  return TRANSPORTER_TYPES.includes(type) ? type : ''
}

const isPrivateTransporter = (transporter) =>
  transporterTypeOf(transporter?.type) === 'private'

function transporterTypeFlowTransporters(data) {
  const deletedIds = data.deletedTransporterIds ?? []
  const edits = data.transporterEdits ?? {}
  const contactDetails = readHerokuOnlyData('transporter-contact-details')
  return [
    ...(data.addedTransporters ?? []),
    ...readHerokuOnlyData('transporters-northern-ireland'),
    ...readHerokuOnlyData('transporters-great-britain').transporters,
    ...realData.transporters()
  ]
    .filter(({ id }) => !deletedIds.includes(id))
    .map((transporter) => ({
      ...transporter,
      ...contactDetails[transporter.id],
      ...edits[transporter.id]
    }))
}

const allTransporters = (data, { transporterTypeFlow = false } = {}) =>
  transporterTypeFlow
    ? transporterTypeFlowTransporters(data)
    : [...(data.addedTransporters ?? []), ...realData.transporters()]

const addedTransporterIdsOf = (data) =>
  new Set((data.addedTransporters ?? []).map(({ id }) => id))

const isNorthernIrelandTransporter = (transporter, addedIds) =>
  transporterTypeOf(transporter?.type) === 'commercial' &&
  (transporter.approvedBy === NORTHERN_IRELAND_APPROVER ||
    addedIds.has(transporter.id))

const isManageableTransporter = (transporter, addedIds) =>
  isNorthernIrelandTransporter(transporter, addedIds) ||
  isPrivateTransporter(transporter)

const approverKeyOf = (transporter, addedIds) =>
  isNorthernIrelandTransporter(transporter, addedIds)
    ? 'northernIreland'
    : 'greatBritain'

/**
 * The transporter's phone and email, each an empty string when it has none.
 */
const contactLinesOf = (transporter) => ({
  phone: transporter.telephone ?? transporter.details?.phone ?? '',
  email: transporter.email ?? transporter.details?.email ?? ''
})

/**
 * The transporters to choose from.
 *
 * Without `transporterTypeFlow`: those added in this notification, then
 * those of the newest snapshot. With it: those added, then the Northern
 * Ireland and then the Great Britain transporters, then the snapshot's, less
 * the session's deletions, each with its contact details and then its change. Only those of
 * `transporterType` when one is given.
 *
 * Each carries its search text, whether it may be managed, its approver key
 * and its contact lines, and, when `viewAddressOf` is given, `viewHref`, the
 * address of its details that `viewAddressOf(transporterId)` gives.
 * @param {object} data The session data.
 * @param {object} [options]
 * @param {boolean} [options.transporterTypeFlow] Lists the transporter type flow's transporters.
 * @param {string} [options.transporterType] Lists only transporters of this type.
 * @param {(transporterId: string) => string} [options.viewAddressOf] Gives each transporter's details address.
 */
function listedTransporters(
  data,
  { transporterTypeFlow = false, transporterType = '', viewAddressOf } = {}
) {
  const addedIds = addedTransporterIdsOf(data)
  return allTransporters(data, { transporterTypeFlow })
    .filter(
      (transporter) =>
        !transporterType ||
        transporterTypeOf(transporter.type) === transporterType
    )
    .map((transporter) => ({
      ...transporter,
      searchText: searchTextOf(transporter),
      ...(viewAddressOf ? { viewHref: viewAddressOf(transporter.id) } : {}),
      manageable: isManageableTransporter(transporter, addedIds),
      approverKey: approverKeyOf(transporter, addedIds),
      contactLines: contactLinesOf(transporter)
    }))
}

/**
 * The transporter of the transporter type flow with the id, when the visitor
 * may change or delete it.
 */
const manageableTransporter = (data, transporterId) => {
  const transporter = transporterTypeFlowTransporters(data).find(
    ({ id }) => id === transporterId
  )
  return isManageableTransporter(transporter, addedTransporterIdsOf(data))
    ? transporter
    : undefined
}

const storeChosenTransporter = (data, transporter) => {
  data.transporterId = transporter.id
  data.transporter = {
    name: transporter.name,
    address: transporter.address,
    approvalNumber: transporter.approvalNumber,
    type: transporter.type,
    status: transporter.status
  }
}

const clearChosenTransporter = (data) => {
  data.transporterId = null
  data.transporter = null
}

/**
 * Stores the transporter with the id, and returns whether there is one.
 */
function chooseTransporter(data, transporterId, options) {
  const transporter = allTransporters(data, options).find(
    ({ id }) => id === transporterId
  )
  if (!transporter) {
    return false
  }
  storeChosenTransporter(data, transporter)
  return true
}

/**
 * Stores the change to the transporter of the transporter type flow, and
 * updates the chosen transporter when it is that one.
 */
function changeTransporter(data, transporterId, change) {
  data.transporterEdits = {
    ...data.transporterEdits,
    [transporterId]: change
  }
  if (data.transporterId === transporterId) {
    chooseTransporter(data, transporterId, { transporterTypeFlow: true })
  }
}

/**
 * Stores the deletion of the transporter of the transporter type flow, clears
 * the chosen transporter when it is that one, and returns whether it was.
 */
function deleteTransporter(data, transporterId) {
  data.deletedTransporterIds = [
    ...(data.deletedTransporterIds ?? []),
    transporterId
  ]
  const wasChosen = data.transporterId === transporterId
  if (wasChosen) {
    clearChosenTransporter(data)
  }
  return wasChosen
}

module.exports = {
  ADDING_TRANSPORTER_FROM_ADDRESS_BOOK_KEY,
  COMMERCIAL_TRANSPORTER_COUNTRY,
  TRANSPORTER_BANNER_KEY,
  isPrivateTransporter,
  transporterTypeOf,
  contactLinesOf,
  listedTransporters,
  manageableTransporter,
  clearChosenTransporter,
  chooseTransporter,
  changeTransporter,
  deleteTransporter
}
