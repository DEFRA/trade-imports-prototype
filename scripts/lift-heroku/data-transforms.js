const { replaceBetween, replaceEvery, replaceOnce } = require('./anchors')

const REAL_DATA = "require('../../../converted-heroku/real-data')"

const exportRealData = (call) => () =>
  `const realData = ${REAL_DATA}\n\nmodule.exports = realData.${call}\n`

const withoutUnusedCountryLists = (text, file) => {
  const unusedExportLines = [
    'module.exports.territories = territories\n',
    'module.exports.crownDependencies = crownDependencies\n'
  ]
  return unusedExportLines.reduce(
    (current, anchor) =>
      replaceOnce({
        transform: 'real-countries',
        file,
        text: current,
        anchor,
        replacement: ''
      }),
    replaceBetween({
      transform: 'real-countries',
      file,
      text,
      from: 'const territories = [',
      through: 'return `${name} (${parent})`\n}\n\n',
      replacement: ''
    })
  )
}

const useRealCountries = (text, file) => {
  const withRealDataImport = replaceOnce({
    transform: 'real-countries',
    file,
    text: withoutUnusedCountryLists(text, file),
    anchor: 'const memberStates = [',
    replacement: `const realData = ${REAL_DATA}\n\nconst memberStates = [`
  })
  return replaceBetween({
    transform: 'real-countries',
    file,
    text: withRealDataImport,
    from: 'const options = [',
    through: '].sort((left, right) => left.label.localeCompare(right.label))',
    replacement: 'const options = realData.originCountryOptions()'
  })
}

const mergeRealCommodities =
  ({ transform, rowsConstant, merge, shapeRow }) =>
  (text, file) => {
    const anchor = 'module.exports = generatedCommodities.map('
    const withRealData = replaceOnce({
      transform,
      file,
      text,
      anchor,
      replacement: `const ${rowsConstant} = generatedCommodities.map(`
    })
    return `const realData = ${REAL_DATA}\n${withRealData}\nmodule.exports = realData.${merge}({\n  rows: ${rowsConstant},\n  shapeAddedRow: ${shapeRow}\n})\n`
  }

const useRealAddressBookEntries = (text, file) => {
  const transform = 'real-address-book'
  const withHerokuTemplatesNamed = replaceOnce({
    transform,
    file,
    text,
    anchor: 'const prototypeTemplates = [',
    replacement: 'const herokuTemplates = ['
  })
  const withBranchTemplatesOnly = replaceBetween({
    transform,
    file,
    text: withHerokuTemplatesNamed,
    from: 'const mixedTypeAddresses = [',
    until: 'const baseAddresses = [',
    replacement:
      "const branchAddressTemplates = herokuTemplates.filter((template) => template.type === 'branch-address')\n\n"
  })
  const withoutMixedTypes = replaceOnce({
    transform,
    file,
    text: withBranchTemplatesOnly,
    anchor: `  ...mixedTypeAddresses.map((address, index) =>
    mapAddress(address, address.types[0], null, index, address.types)
  ),
`,
    replacement: ''
  })
  const withoutCreateFilledAddress = replaceBetween({
    transform,
    file,
    text: withoutMixedTypes,
    from: 'function createFilledAddress (type, duplicateIndex) {',
    through: "ensureCategoryCount('branch', 3)\n\n",
    replacement: ''
  })
  return replaceEvery({
    transform,
    file,
    text: withoutCreateFilledAddress,
    anchor: '...prototypeTemplates',
    replacement: '...branchAddressTemplates'
  })
}

const SNAPSHOT_ROLES = [
  ['green-valley-livestock-farm', 'place-of-origin'],
  ['nordic-livestock-export', 'consignor'],
  ['northern-livestock-imports-consignee', 'consignee'],
  ['northern-livestock-imports-importer', 'importer'],
  ['riverside-holding-facility', 'place-of-destination']
]

const SNAPSHOT_PORTS = ["'Liverpool - SOLV'", "'London Heathrow'"]

const useRealSnapshotData = (text, file) => {
  const transform = 'real-dashboard-snapshots'
  const withParties = SNAPSHOT_ROLES.reduce(
    (current, [id, role]) =>
      replaceEvery({
        transform,
        file,
        text: current,
        anchor: `findConsignmentAddress('${id}')`,
        replacement: `partyWithRole('${role}')`
      }),
    text
  )
  const withPorts = SNAPSHOT_PORTS.reduce(
    (current, port) =>
      replaceOnce({
        transform,
        file,
        text: current,
        anchor: `portOfEntry: ${port}`,
        replacement: 'portOfEntry: firstAirportName()'
      }),
    withParties
  )
  const withTransporter = replaceEvery({
    transform,
    file,
    text: withPorts,
    anchor: "transporters.find((entry) => entry.id === 'aberdeen-livestock')",
    replacement: 'firstApprovedTransporter()'
  })
  const withoutConsignmentAddressesRequire = replaceOnce({
    transform,
    file,
    text: withTransporter,
    anchor: "const consignmentAddresses = require('./consignment-addresses')\n",
    replacement: ''
  })
  const withRealDataImport = replaceOnce({
    transform,
    file,
    text: withoutConsignmentAddressesRequire,
    anchor: "const transporters = require('./transporters')",
    replacement: `const { partyWithRole, firstApprovedTransporter, firstAirportName } = ${REAL_DATA}`
  })
  return replaceBetween({
    transform,
    file,
    text: withRealDataImport,
    from: 'function findConsignmentAddress (id) {',
    through: 'address.id === id)\n}\n\n',
    replacement: ''
  })
}

const SPECIES_IDS_AS_REAL_STUBS_SPELL_THEM = [
  ['horse-equus-caballus', 'horse-equus-cabalus'],
  ['chicken-gallus-domesticus', 'chicken-gallus-gallus']
]

const useRealSpeciesIds = (text, file) =>
  SPECIES_IDS_AS_REAL_STUBS_SPELL_THEM.reduce(
    (current, [herokuId, realId]) =>
      replaceEvery({
        transform: 'real-template-species',
        file,
        text: current,
        anchor: `'${herokuId}'`,
        replacement: `'${realId}'`
      }),
    text
  )

const DATA_TRANSFORMS = {
  'dashboard-templates': useRealSpeciesIds,
  transporters: exportRealData('transporters()'),
  'consignment-addresses': exportRealData('parties()'),
  countries: useRealCountries,
  'ports-of-entry': exportRealData('portsOfEntry()'),
  'live-animal-commodities': mergeRealCommodities({
    transform: 'real-live-animal-commodities',
    rowsConstant: 'herokuCommodities',
    merge: 'liveAnimalCommodities',
    shapeRow: 'withCuratedFields'
  }),
  'germinal-commodities': mergeRealCommodities({
    transform: 'real-germinal-commodities',
    rowsConstant: 'herokuGerminalCommodities',
    merge: 'germinalCommodities',
    shapeRow: 'germinalCommodity'
  }),
  'address-book': useRealAddressBookEntries,
  'dashboard-snapshots': useRealSnapshotData
}

module.exports = { DATA_TRANSFORMS }
