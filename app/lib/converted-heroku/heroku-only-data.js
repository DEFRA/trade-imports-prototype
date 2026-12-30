const fs = require('node:fs')
const path = require('node:path')
const realData = require('./real-data')

const DATA_DIR = path.join(__dirname, '..', '..', 'data', 'converted-heroku')

const parsedFiles = new Map()

const PARTY_KEYS_OF_ROLE = {
  'place-of-origin': {
    id: 'placeOfOriginAddressId',
    address: 'placeOfOriginAddress'
  },
  consignor: { id: 'consignorAddressId', address: 'consignorAddress' },
  consignee: { id: 'consigneeAddressId', address: 'consigneeAddress' },
  importer: { id: 'importerAddressId', address: 'importerAddress' },
  'place-of-destination': {
    id: 'placeOfDestinationAddressId',
    address: 'placeOfDestinationAddress'
  }
}

/**
 * One file of data only Heroku has, as committed in app/data/converted-heroku/.
 *
 * @returns {Array<object> | object}
 */
function readHerokuOnlyData(name) {
  if (!parsedFiles.has(name)) {
    parsedFiles.set(
      name,
      JSON.parse(fs.readFileSync(path.join(DATA_DIR, `${name}.json`), 'utf8'))
    )
  }
  return structuredClone(parsedFiles.get(name))
}

const exampleNameOf = (notification) => {
  if (notification.reviewVariant === 'action-required') {
    return 'action-required'
  }
  const commodities = String(notification.commodities || '').trim()
  return commodities.includes('010410') || commodities.includes('010420')
    ? 'sheep-and-goat'
    : 'cattle'
}

const sessionAddressOf = ({ name, addressLines, country }) => ({
  name,
  addressLines: [...(addressLines || [])],
  country
})

const partiesOfExample = (options) =>
  Object.fromEntries(
    Object.entries(PARTY_KEYS_OF_ROLE).flatMap(([role, keys]) => {
      const party = realData.partyWithRole(role, options)
      return [
        [keys.id, party.id],
        [keys.address, sessionAddressOf(party)]
      ]
    })
  )

const transporterOfExample = (options) => {
  const { id, name, address, approvalNumber, type, status } =
    realData.firstApprovedTransporter(options)
  return {
    transporterId: id,
    transporter: { id, name, address, approvalNumber, type, status }
  }
}

const contactAddressOfExample = () => {
  const [contact] = readHerokuOnlyData('contact-addresses')
  return {
    contactAddressId: contact.id,
    contactAddress: [
      contact.name,
      ...(contact.addressLines || []),
      contact.country
    ].join('\n')
  }
}

/**
 * The session data of a dashboard example notification: the Heroku-only
 * fields of its variant, with its parties, transporter and port of entry
 * taken from the newest snapshots.
 *
 * @returns {object}
 */
function dashboardNotificationExample(notification = {}, options) {
  const example = readHerokuOnlyData('dashboard-notification-examples')[
    exampleNameOf(notification)
  ]
  return {
    ...example.fields,
    notificationReference: notification.reference || example.reference,
    countryOfOrigin: notification.origin || example.origin,
    arrivalDateAtPort: notification.arrivalDate || example.arrivalDate,
    portOfEntry: realData.firstAirportName(options),
    uploadedDocuments: example.fields.uploadedDocuments.map((document) => ({
      ...document,
      dateOfIssue:
        notification.documentDateOfIssue || example.documentDateOfIssue
    })),
    ...partiesOfExample(options),
    ...transporterOfExample(options),
    ...contactAddressOfExample()
  }
}

module.exports = { readHerokuOnlyData, dashboardNotificationExample }
