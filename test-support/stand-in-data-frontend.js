const { git, commitFiles, initStandInFrontend } = require('./git-repo')

const APP = 'src/server/app'
const SETS = `${APP}/sets`
const PLANTS_FEATURES = `${SETS}/high-risk-plants/journeys/linear/features`

const FLOW_OF = {
  'live-animals': `${SETS}/live-animals/journeys/linear/flow/flow.js`,
  'germinal-products': `${SETS}/germinal-products/journeys/linear/flow/flow.js`,
  'high-risk-plants': `${SETS}/high-risk-plants/journeys/linear/flow/flow.js`
}

const HAPPY_PATH = { warePotatoes: { steps: [] } }

const FLOW_TEXT = `export const sections = [{ id: 'only', pages: [{ id: 'first', slug: 'first' }] }]\n`

const exportsOf = (values) =>
  Object.entries(values)
    .map(([name, value]) => `export const ${name} = ${JSON.stringify(value)}`)
    .join('\n')

const addressBook = (name) => ({
  STUB_BOOK: [
    {
      id: 'a-1',
      name,
      deleted: false,
      roles: ['CONSIGNOR'],
      address: { addressLine1: '1 Road', country: 'France' }
    }
  ]
})

const captureFixtures = ({ portName, commodityCode }) =>
  `${exportsOf({
    countries: [{ code: 'FR', name: 'France' }],
    countriesOrigin: [{ code: 'FR', name: 'France' }],
    portsOfEntry: [{ code: 'GB AAA', name: portName, type: 'airport' }],
    commodityGroups: [
      {
        code: commodityCode,
        species: [{ latinName: 'Bos taurus', commonName: 'Domestic cattle' }]
      }
    ],
    germinalCommodityGroups: [
      {
        code: '05111000',
        species: [{ latinName: 'Bos taurus', commonName: 'Domestic cattle' }]
      }
    ]
  })}
export const countryAndSubdivisionEntriesNamedWithCountry = () => [
  { code: 'FR', name: 'France' }
]
`

const animalsFiles = ({ nvmrc, portName, commodityCode, withHappyPath }) => ({
  '.nvmrc': nvmrc,
  'package.json': JSON.stringify({ name: 'stand-in-animals', type: 'module' }),
  [`${APP}/services/address-book/stub/index.js`]: exportsOf(
    addressBook('Astra')
  ),
  [`${APP}/services/_capture/fixtures.js`]: captureFixtures({
    portName,
    commodityCode
  }),
  [`${APP}/services/transporters/records.js`]: exportsOf({
    TRANSPORTER_OPTIONS: [
      { id: 't-1', type: 'Private', status: 'Approved', name: 'Haulier' }
    ]
  }),
  [`${APP}/services/document-types/stub.js`]: exportsOf({
    DOCUMENT_TYPE_OPTIONS: ['ITAHC']
  }),
  [`${SETS}/live-animals/journeys/linear/features/documents/copy/copy.en.js`]:
    exportsOf({ copy: { types: { ITAHC: 'Health certificate' } } }),
  [`${SETS}/live-animals/services/commodities/stub.js`]: `import { commodityGroups } from '../../../../services/_capture/fixtures.js'\nexport const COMMODITY_GROUPS = commodityGroups\n`,
  [FLOW_OF['live-animals']]: FLOW_TEXT,
  ...(withHappyPath && {
    [`${SETS}/live-animals/journeys/linear/flow/fixtures/happy-path.json`]: `${JSON.stringify(HAPPY_PATH, null, 2)}\n`
  })
})

const plantsCommodities = `export const commodityTypes = () => ['potatoes']
export const categories = () => ['ware-potatoes']
export const genera = () => ['Pinus']
export const originConstraints = () => [{ id: 'ware-potatoes', categories: ['ware-potatoes'], countries: ['PT'] }]
export const categoriesFor = (type) => (type === 'potatoes' ? ['ware-potatoes'] : [])
`

const plantsFiles = ({ nvmrc, portName, commodityCode, genusLabels }) => ({
  '.nvmrc': nvmrc,
  'package.json': JSON.stringify({ name: 'stand-in-plants', type: 'module' }),
  [`${APP}/services/address-book/stub/index.js`]: exportsOf(
    addressBook('Westbrook')
  ),
  [`${APP}/services/_capture/fixtures.js`]: captureFixtures({
    portName,
    commodityCode
  }),
  [`${SETS}/high-risk-plants/services/commodities/index.js`]: plantsCommodities,
  [`${PLANTS_FEATURES}/commodity-type/copy/copy.en.js`]: exportsOf({
    copy: { typeLabels: { potatoes: 'Potatoes (seed or ware)' } }
  }),
  [`${PLANTS_FEATURES}/commodities/copy/copy.en.js`]: exportsOf({
    copy: {
      categoryLabels: { 'ware-potatoes': 'Ware potatoes' },
      genusLabels
    }
  }),
  [FLOW_OF['high-risk-plants']]: FLOW_TEXT,
  [`${SETS}/high-risk-plants/journeys/linear/flow/fixtures/happy-path.json`]: `${JSON.stringify(HAPPY_PATH, null, 2)}\n`
})

const FILES_OF = { animals: animalsFiles, plants: plantsFiles }

const initStandInDataFrontend = ({
  kind = 'animals',
  nvmrc = `${process.version}\n`,
  portName = 'Aberdeen Airport',
  commodityCode = '0102',
  withHappyPath = true,
  genusLabels = { Pinus: 'Pinus (pine)' }
} = {}) =>
  initStandInFrontend({
    files: FILES_OF[kind]({
      nvmrc,
      portName,
      commodityCode,
      withHappyPath,
      genusLabels
    })
  })

const moveStandInMainOn = (
  repoDir,
  { portName = 'Aberdeen Airport', commodityCode = '0102' }
) =>
  commitFiles(
    repoDir,
    {
      [`${APP}/services/_capture/fixtures.js`]: captureFixtures({
        portName,
        commodityCode
      })
    },
    'main moves on'
  )

const addStandInSetOnBranch = (repoDir, { branch, setId }) => {
  git(repoDir, ['checkout', '--quiet', '-b', branch])
  const head = commitFiles(repoDir, { [FLOW_OF[setId]]: FLOW_TEXT }, 'set')
  git(repoDir, ['checkout', '--quiet', 'main'])
  return head
}

const standInRegistry = ({ cloneUrl, frontendKey = 'animals', sets }) => ({
  frontends: {
    [frontendKey]: {
      cloneUrl,
      sets: Object.fromEntries(
        Object.entries(sets).map(([setId, options]) => [
          setId,
          { flow: FLOW_OF[setId], ...options }
        ])
      )
    }
  }
})

module.exports = {
  initStandInDataFrontend,
  moveStandInMainOn,
  addStandInSetOnBranch,
  standInRegistry
}
