const realData = require('../converted-heroku/real-data')

const searchTextOf = ({ name, address, approvalNumber, type, status }) =>
  [name, address, approvalNumber, type, status].join(' ').toLowerCase()

const addressViewHrefOf = (transporterId, returnPath) =>
  `/address-book/${encodeURIComponent(transporterId)}?return=${encodeURIComponent(returnPath)}`

const allTransporters = (data) => [
  ...(data.addedTransporters ?? []),
  ...realData.transporters()
]

/**
 * The transporters to choose from: those added in this notification, then
 * those of the newest snapshot, each with its search text and the address of
 * its details, which return to the page at returnPath.
 */
const listedTransporters = (data, returnPath) =>
  allTransporters(data).map((transporter) => ({
    ...transporter,
    searchText: searchTextOf(transporter),
    viewHref: addressViewHrefOf(transporter.id, returnPath)
  }))

/**
 * Stores the transporter with the id, and returns whether there is one.
 */
function chooseTransporter(data, transporterId) {
  const transporter = allTransporters(data).find(
    ({ id }) => id === transporterId
  )
  if (!transporter) {
    return false
  }
  data.transporterId = transporter.id
  data.transporter = {
    name: transporter.name,
    address: transporter.address,
    approvalNumber: transporter.approvalNumber,
    type: transporter.type,
    status: transporter.status
  }
  return true
}

module.exports = { listedTransporters, chooseTransporter }
