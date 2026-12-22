const CATEGORIES = [
  {
    value: 'origin-and-consignor',
    defaultAddressType: 'place-of-origin',
    uses: ['place-of-origin', 'consignor'],
    findsByPostcode: false,
    addsTransporter: false
  },
  {
    value: 'destination-consignee-importer',
    defaultAddressType: 'place-of-destination',
    uses: ['place-of-destination', 'consignee', 'importer'],
    consignmentUseOrder: ['consignee', 'importer', 'place-of-destination'],
    findsByPostcode: true,
    addsTransporter: false
  },
  {
    value: 'transporter',
    defaultAddressType: 'transporter',
    uses: [],
    findsByPostcode: false,
    addsTransporter: true
  },
  {
    value: 'branch',
    defaultAddressType: 'branch-address',
    uses: ['branch-address'],
    findsByPostcode: true,
    addsTransporter: false
  }
]

/**
 * The address book category of the value given: its default address type,
 * the address types it can be used for, and whether it is found by postcode
 * or added as a transporter.
 */
const addressCategoryNamed = (value) =>
  CATEGORIES.find((category) => category.value === value)

/**
 * The address types a category can be used for, in the order a consignment
 * offers them: its consignment use order when it has one, else its own.
 */
function usesInConsignmentOrder({ uses, consignmentUseOrder }) {
  if (!consignmentUseOrder) {
    return uses
  }
  return [...uses].sort(
    (first, second) =>
      consignmentUseOrder.indexOf(first) - consignmentUseOrder.indexOf(second)
  )
}

/**
 * The address book category an address section's addresses belong to, as
 * `{ category, sectionUse }`: the category, and the use of the category that
 * the section's own address type is. Nothing for a section of no category.
 */
function addressCategoryOfSection(section) {
  for (const category of CATEGORIES) {
    const sectionUse = section.types.find((type) =>
      category.uses.includes(type)
    )
    if (sectionUse) {
      return { category, sectionUse }
    }
  }
  return undefined
}

/**
 * What an address book entry of these address types can be used for: each
 * type as the use it stands for, once each, in order.
 */
function usesOfTypes(types) {
  const typesUsedAs = {
    'consignor-or-exporter': 'consignor',
    exporter: 'consignor'
  }
  return [...new Set(types.map((type) => typesUsedAs[type] ?? type))]
}

/**
 * The uses an entry of these address types can change between: the uses of
 * the category holding its first use when that category has more than one,
 * else none.
 */
function changeableUsesOfTypes(types) {
  const [firstUse] = usesOfTypes(types)
  const category = CATEGORIES.find(({ uses }) => uses.includes(firstUse))
  return category?.uses.length > 1 ? category.uses : []
}

module.exports = {
  addressCategoryNamed,
  addressCategoryOfSection,
  changeableUsesOfTypes,
  usesInConsignmentOrder,
  usesOfTypes
}
