const {
  ADDRESS_BOOK_DESIGN_QUERY_NAME,
  ADDRESS_TYPES_DESIGN_QUERY_NAME,
  TRANSPORTER_DESIGN_QUERY_NAME,
  requestedValue
} = require('./page-subject')

const TRANSPORTER_TYPE_FLOW_KEY = 'transporterTypeFlow'
const ADDRESS_BOOK_DESIGN_KEY = 'addressBookDesign'
const ADDRESS_TYPES_DESIGN_KEY = 'addressTypesDesign'

const TRANSPORTER_DESIGN_SWITCH = {
  queryName: TRANSPORTER_DESIGN_QUERY_NAME,
  sessionKey: TRANSPORTER_TYPE_FLOW_KEY,
  sessionValueOf: { new: true, original: false }
}

const ADDRESS_BOOK_DESIGN_SWITCH = {
  queryName: ADDRESS_BOOK_DESIGN_QUERY_NAME,
  sessionKey: ADDRESS_BOOK_DESIGN_KEY,
  sessionValueOf: {
    combined: 'combined',
    'transporters-tab': 'transporters-tab',
    original: null
  }
}

const DESIGN_SWITCHES = [
  TRANSPORTER_DESIGN_SWITCH,
  ADDRESS_BOOK_DESIGN_SWITCH,
  {
    queryName: ADDRESS_TYPES_DESIGN_QUERY_NAME,
    sessionKey: ADDRESS_TYPES_DESIGN_KEY,
    sessionValueOf: { inferred: true, original: false }
  }
]

function writeDesignChoice(ctx, designSwitch, choice) {
  ctx.data[designSwitch.sessionKey] = designSwitch.sessionValueOf[choice]
  console.info('Design switched for the session', {
    journeyId: ctx.journey.id,
    pageId: ctx.page.id,
    notificationReference: ctx.data.notificationReference,
    designSwitch: designSwitch.queryName,
    choice
  })
}

function applyDesignChoice(ctx, designSwitch) {
  const choice = requestedValue(ctx, designSwitch.queryName).toLowerCase()
  if (Object.hasOwn(designSwitch.sessionValueOf, choice)) {
    writeDesignChoice(ctx, designSwitch, choice)
  }
}

/**
 * Writes to the session each design the query chooses, and logs each choice
 * once: `transporter-design` (`new` or `original`), `address-book-design`
 * (`combined`, `transporters-tab` or `original`) and `address-types`
 * (`inferred` or `original`). A missing or unknown value leaves its design as
 * it is.
 *
 * @param {object} ctx the hook context
 */
function applyDesignChoices(ctx) {
  for (const designSwitch of DESIGN_SWITCHES) {
    applyDesignChoice(ctx, designSwitch)
  }
}

/**
 * Switches the transporter type flow on for the session, logging the switch.
 *
 * @param {object} ctx the hook context
 */
function switchTransporterTypeFlowOn(ctx) {
  writeDesignChoice(ctx, TRANSPORTER_DESIGN_SWITCH, 'new')
}

/**
 * Whether the session's transporter type flow is on.
 *
 * @param {object} data the session data
 * @returns {boolean}
 */
const isTransporterTypeFlowOn = (data) =>
  data[TRANSPORTER_TYPE_FLOW_KEY] === true

/**
 * The address book list design the session chose, `combined` or
 * `transporters-tab`, or an empty string for the tabbed address book.
 *
 * @param {object} data the session data
 * @returns {''|'combined'|'transporters-tab'}
 */
function addressBookListDesignOf(data) {
  const listDesigns = Object.values(
    ADDRESS_BOOK_DESIGN_SWITCH.sessionValueOf
  ).filter(Boolean)
  const chosen = data[ADDRESS_BOOK_DESIGN_KEY]
  return listDesigns.includes(chosen) ? chosen : ''
}

/**
 * The address book list design a page shows: the session's, when the page
 * offers the address designs, or an empty string for the tabbed address book.
 *
 * @param {object} data the session data
 * @param {object} options
 * @param {boolean} options.offersAddressDesigns whether the page offers the address designs
 * @returns {''|'combined'|'transporters-tab'}
 */
const listDesignFor = (data, { offersAddressDesigns }) =>
  offersAddressDesigns ? addressBookListDesignOf(data) : ''

/**
 * Whether the session's address types design is on: an address gains a type
 * by being chosen for it.
 *
 * @param {object} data the session data
 * @returns {boolean}
 */
const isAddressTypesDesignOn = (data) => data[ADDRESS_TYPES_DESIGN_KEY] === true

/**
 * Whether a page follows the address types design: it offers the address
 * designs and the session's address types design is on.
 *
 * @param {object} data the session data
 * @param {object} options
 * @param {boolean} options.offersAddressDesigns whether the page offers the address designs
 * @returns {boolean}
 */
const followsAddressTypesDesign = (data, { offersAddressDesigns }) =>
  offersAddressDesigns && isAddressTypesDesignOn(data)

/**
 * The options a page reads the address book with: merged address types when
 * the page follows the address types design.
 *
 * @param {object} data the session data
 * @param {object} options
 * @param {boolean} options.offersAddressDesigns whether the page offers the address designs
 * @returns {{ mergesAddressTypes: boolean }}
 */
const addressReadOptionsFor = (data, { offersAddressDesigns }) => ({
  mergesAddressTypes: followsAddressTypesDesign(data, { offersAddressDesigns })
})

module.exports = {
  ADDRESS_BOOK_DESIGN_KEY,
  ADDRESS_TYPES_DESIGN_KEY,
  addressBookListDesignOf,
  addressReadOptionsFor,
  applyDesignChoices,
  followsAddressTypesDesign,
  isAddressTypesDesignOn,
  isTransporterTypeFlowOn,
  listDesignFor,
  switchTransporterTypeFlowOn
}
