const SNAPSHOT = 'snapshot'
const THROUGH = 'through'
const HEROKU = 'heroku'

const DATA_MAP = [
  {
    subject: 'Transporters',
    from: 'app/data/transporters.js',
    source: SNAPSHOT,
    transform: 'transporters',
    reads: 'The live animals frontend transporters'
  },
  {
    subject: 'Consignment addresses (parties)',
    from: 'app/data/consignment-addresses.js',
    source: SNAPSHOT,
    transform: 'consignment-addresses',
    reads:
      "The live animals frontend address book, each record's roles as its types"
  },
  {
    subject: 'Countries',
    from: 'app/data/countries.js',
    source: SNAPSHOT,
    transform: 'countries',
    reads:
      'The live animals frontend origin countries, labelled as the frontend labels them. Member states stay as Heroku has them, because the address search lists them (address-book-lookup-addresses.js)'
  },
  {
    subject: 'Ports of entry (every airport, seaport and rail port)',
    from: 'app/data/uk-airports.js',
    source: SNAPSHOT,
    transform: 'ports-of-entry',
    reads: 'The live animals frontend ports of entry, each as a name and code'
  },
  {
    subject: 'Live animals commodities',
    from: 'app/data/commodities.js',
    source: SNAPSHOT,
    transform: 'live-animal-commodities',
    reads:
      "The live animals frontend commodity groups, merged into Heroku's rows: species are the real species, rows and curated fields stay Heroku's"
  },
  {
    subject: 'Germinal products commodities',
    from: 'app/data/commodities-germinal-products.js',
    source: SNAPSHOT,
    transform: 'germinal-commodities',
    reads:
      "The germinal products commodity groups, merged into Heroku's rows the same way"
  },
  {
    subject: 'Address book',
    from: 'app/data/address-book.js',
    source: SNAPSHOT,
    transform: 'address-book',
    reads:
      "The newest snapshot's parties and transporters, with Heroku's contact addresses and branch templates. The padding and mixed-type records are removed"
  },
  {
    subject:
      'Dashboard example notifications: parties, transporter and port of entry',
    from: 'app/data/dashboard-notification-snapshots.js',
    source: SNAPSHOT,
    transform: 'dashboard-snapshots',
    reads:
      'The first party for each role, the first approved transporter and the first airport of the newest snapshot'
  },
  {
    subject: 'Dashboard example templates: horse and chicken species',
    from: 'app/data/dashboard-templates.js',
    source: SNAPSHOT,
    transform: 'dashboard-templates',
    reads:
      "The species ids as the real commodity stubs spell them, so a template's species still resolve"
  },
  {
    subject: 'Address search',
    from: 'app/data/address-book-lookup-addresses.js',
    source: THROUGH,
    reads:
      "The newest snapshot's parties through consignment addresses, among Heroku's generated, Northern Ireland and extra seed addresses"
  },
  {
    subject: 'Places of origin',
    from: 'app/data/place-of-origin-addresses.js',
    source: THROUGH,
    reads: "The newest snapshot's parties through consignment addresses"
  },
  {
    subject: 'Postcode lookup',
    source: HEROKU,
    why: "Neither real frontend has a postcode lookup. The lifted lookup is Heroku's; converted journeys use the prototype's own app/lib/postcode-lookup/ with app/data/postcode-addresses/"
  },
  {
    subject: 'Contact addresses',
    source: HEROKU,
    why: "Neither real frontend has contact addresses. Converted journeys read the prototype's own committed copy in app/data/converted-heroku/"
  },
  {
    subject: 'Branch addresses',
    source: HEROKU,
    why: "The live animals address book holds no branch role. Converted journeys read the prototype's own committed copy in app/data/converted-heroku/"
  },
  {
    subject: 'Address search addresses and placeholder phone prefixes',
    source: HEROKU,
    why: "The real frontends have no address search. Converted journeys read the snapshot parties and contact addresses alongside Heroku's own extra and generated search addresses, and the placeholder phone prefix of each country, from the prototype's own committed copy in app/data/converted-heroku/address-search-addresses.json"
  },
  {
    subject: 'Transporter contact details in the transporter type flow',
    source: HEROKU,
    why: "Keyed by Heroku's transporter ids. A private transporter in the newest snapshot shows the phone and email its record carries. Converted journeys read the prototype's own committed copy in app/data/converted-heroku/transporter-contact-details.json"
  },
  {
    subject: 'Exit border control posts',
    source: HEROKU,
    why: "The real frontends do not stub them. Converted journeys read the prototype's own committed copy in app/data/converted-heroku/exit-border-control-posts.json"
  },
  {
    subject: 'Country region prefixes',
    source: HEROKU,
    why: "The real frontends hold no region-of-origin prefixes. Converted journeys read the prototype's own committed copy in app/data/converted-heroku/country-region-prefixes.json, copied from Heroku's data"
  },
  {
    subject:
      'Great Britain and Northern Ireland transporters and transporter types',
    source: HEROKU,
    why: "The real frontends have one list, with no split by nation. For the transporter type flow, converted journeys read the Great Britain and Northern Ireland transporters from the prototype's own committed copies in app/data/converted-heroku/transporters-great-britain.json and transporters-northern-ireland.json; the transporter types are words in the page files"
  },
  {
    subject:
      'Package types, means of transport, import reasons, certification purposes and internal market purposes',
    source: HEROKU,
    why: 'The real frontends keep them in their own copy, not in a stub'
  },
  {
    subject: 'The earlier research rounds',
    source: HEROKU,
    why: 'A research round shows what it was tested with'
  },
  {
    subject:
      "Dashboard example notifications, templates and the IPAFFS dashboard's fixed consignee and consignor names",
    source: HEROKU,
    why: "Status, reference and dates are not in the real example notifications, and a snapshot does not claim stored notifications. A template's port of entry may not be one the port of entry page offers, so using that template asks for the port again. The IPAFFS dashboard's fixed consignee and consignor names, in app/data/converted-heroku/ipaffs-dashboard-parties.json, are Heroku's own examples and have no real counterpart"
  },
  {
    subject: 'Commodity identifiers and curated fields',
    source: HEROKU,
    why: "The real commodity stubs hold a code and species only. Converted journeys read the prototype's own committed copies in app/data/converted-heroku/live-commodity-rows.json, added-live-commodity-rows.json, germinal-commodity-rows.json, identification-field-definitions.json, commodities-asking-for-packages.json, commodities-asking-about-unweaned-animals.json, identifier-fields-by-commodity-code.json and identifier-fields-by-commodity.json, the lifted merge of Heroku's curated rows with the real species"
  },
  {
    subject:
      'Commodities with no real group, or a group shared by several commodities (cat, dog, ferret and other live mammals)',
    source: HEROKU,
    why: 'A real group cannot say which of its species belongs to which commodity, so Heroku keeps the species'
  },
  {
    subject: 'Document type options inside lifted views',
    source: HEROKU,
    why: 'The converted upload documents page lists them in its page file, and the lifted views still hold them inline'
  },
  {
    subject:
      'Consignment address sections by commodity code, and the commodities that ask for a permanent address',
    source: HEROKU,
    why: "The real frontends hold no such list, so the converted addresses page keeps Heroku's two committed files"
  }
]

const entryOfFile = (from) => DATA_MAP.find((entry) => entry.from === from)

const filesNeeded = () =>
  DATA_MAP.filter((entry) => entry.from).map((entry) => entry.from)

module.exports = {
  DATA_MAP,
  SNAPSHOT,
  THROUGH,
  HEROKU,
  entryOfFile,
  filesNeeded
}
