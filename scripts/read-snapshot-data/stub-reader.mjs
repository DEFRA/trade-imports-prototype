import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

const [treeDir, outDir, frontendKey, scope, setId] = process.argv.slice(2)

const APP = 'src/server/app'
const PLANTS_FEATURES = `${APP}/sets/high-risk-plants/journeys/linear/features`

const importFromTree = (file) => import(pathToFileURL(join(treeDir, file)).href)

const writeJson = (file, value) => {
  const target = join(outDir, file)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, `${JSON.stringify(value, null, 2)}\n`)
}

const VALUE_LABELS = [
  {
    list: 'document-types',
    copyFile: `${APP}/sets/live-animals/journeys/linear/features/documents/copy/copy.en.js`,
    copyKey: 'types',
    labelNoun: 'document type'
  },
  {
    list: 'commodity-types',
    copyFile: `${PLANTS_FEATURES}/commodity-type/copy/copy.en.js`,
    copyKey: 'typeLabels',
    labelNoun: 'commodity type'
  },
  {
    list: 'categories',
    copyFile: `${PLANTS_FEATURES}/commodities/copy/copy.en.js`,
    copyKey: 'categoryLabels',
    labelNoun: 'category'
  },
  {
    list: 'genera',
    copyFile: `${PLANTS_FEATURES}/commodities/copy/copy.en.js`,
    copyKey: 'genusLabels',
    labelNoun: 'genus'
  }
]

const labelsOf = async (list, values) => {
  const { copyFile, copyKey, labelNoun } = VALUE_LABELS.find(
    (row) => row.list === list
  )
  const { copy } = await importFromTree(copyFile)
  return values.map((value) => {
    const text = copy[copyKey]?.[value]
    if (text === undefined) {
      throw new Error(
        `${copyFile} has no ${copyKey}.${value} label for the ${labelNoun} ${value}`
      )
    }
    return { value, label: text }
  })
}

const writeAddressBook = async () =>
  writeJson(
    'address-book.json',
    (await importFromTree(`${APP}/services/address-book/stub/index.js`))
      .STUB_BOOK
  )

const readCaptureFixtures = () =>
  importFromTree(`${APP}/services/_capture/fixtures.js`)

const writeCaptureFixtures = (fixtures) => {
  writeJson('countries.json', fixtures.countries)
  writeJson('origin-countries.json', fixtures.countriesOrigin)
  writeJson('ports-of-entry.json', fixtures.portsOfEntry)
}

const readPlantsFrontendData = async () => {
  await writeAddressBook()
  writeCaptureFixtures(await readCaptureFixtures())
}

const readAnimalsFrontendData = async () => {
  await writeAddressBook()
  const fixtures = await readCaptureFixtures()
  writeCaptureFixtures(fixtures)
  writeJson(
    'origin-country-labels.json',
    fixtures.countryAndSubdivisionEntriesNamedWithCountry()
  )
  writeJson(
    'transporters.json',
    (await importFromTree(`${APP}/services/transporters/records.js`))
      .TRANSPORTER_OPTIONS
  )
  const { DOCUMENT_TYPE_OPTIONS } = await importFromTree(
    `${APP}/services/document-types/stub.js`
  )
  writeJson(
    'document-types.json',
    await labelsOf('document-types', DOCUMENT_TYPE_OPTIONS)
  )
}

const copyHappyPath = (flowFolder) => {
  const source = join(treeDir, flowFolder, 'fixtures', 'happy-path.json')
  if (existsSync(source)) {
    copyFileSync(source, join(outDir, 'happy-path.json'))
  }
}

const readHighRiskPlants = async () => {
  const commodities = await importFromTree(
    `${APP}/sets/high-risk-plants/services/commodities/index.js`
  )
  const commodityTypes = commodities.commodityTypes()
  const categories = commodities.categories()
  const genera = commodities.genera()
  writeJson(
    'commodity-types.json',
    await labelsOf('commodity-types', commodityTypes)
  )
  writeJson(
    'categories.json',
    (await labelsOf('categories', categories)).map((category) => ({
      ...category,
      commodityType: commodityTypes.find((type) =>
        commodities.categoriesFor(type).includes(category.value)
      )
    }))
  )
  writeJson('genera.json', await labelsOf('genera', genera))
  writeJson('origin-constraints.json', commodities.originConstraints())
  copyHappyPath(`${APP}/sets/high-risk-plants/journeys/linear/flow`)
}

const readLiveAnimals = async () => {
  const { COMMODITY_GROUPS } = await importFromTree(
    `${APP}/sets/live-animals/services/commodities/stub.js`
  )
  writeJson('commodity-groups.json', COMMODITY_GROUPS)
  copyHappyPath(`${APP}/sets/live-animals/journeys/linear/flow`)
}

const readGerminalProducts = async () => {
  const { germinalCommodityGroups } = await importFromTree(
    `${APP}/services/_capture/fixtures.js`
  )
  writeJson('commodity-groups.json', germinalCommodityGroups)
  copyHappyPath(`${APP}/sets/germinal-products/journeys/linear/flow`)
}

const FRONTEND_READS = {
  plants: readPlantsFrontendData,
  animals: readAnimalsFrontendData
}

const SET_READS = {
  'high-risk-plants': readHighRiskPlants,
  'live-animals': readLiveAnimals,
  'germinal-products': readGerminalProducts
}

const read =
  scope === 'frontend' ? FRONTEND_READS[frontendKey] : SET_READS[setId]
if (!read) {
  throw new Error(
    `The stub reader has nothing to read for ${frontendKey} ${scope} ${setId ?? ''}`
  )
}
await read()
