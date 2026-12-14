import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
const { trackTempDirs } = require('../../../test-support/content-folder')
const realData = require('./real-data')

const { tempDir, removeAll } = trackTempDirs()

const writeSynced = (files) => {
  const dataDir = tempDir('synced')
  for (const [file, value] of Object.entries(files)) {
    const target = path.join(dataDir, file)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, JSON.stringify(value))
  }
  return { dataDir }
}

const record = (id, roles) => ({
  id,
  name: id.toUpperCase(),
  roles,
  address: {
    addressLine1: '1 Road',
    townOrCity: 'Town',
    postcode: 'AB1 2CD',
    country: 'France',
    phone: '01632 960000',
    email: `${id}@example.com`
  }
})

const privateTransporter = {
  id: 'p-1',
  type: 'Private',
  status: 'New',
  name: 'Private Haulier',
  address: {
    addressLine1: '2 Lane',
    townOrCity: 'Turku',
    postcode: '20100',
    country: 'Finland',
    phone: '+358 2 000 444',
    email: 'kuljetus@example.com'
  }
}

const commercialTransporter = {
  id: 'c-1',
  type: 'Commercial',
  status: 'Approved',
  name: 'Commercial Haulier',
  approvalNumber: 'ES-T2-1',
  address: {
    addressLine1: '3 Street',
    addressLine2: '1040 Brussels',
    country: 'Belgium'
  }
}

const group = (code, ...latinAndCommonNames) => ({
  code,
  species: latinAndCommonNames.map(([latinName, commonName]) => ({
    latinName,
    commonName
  }))
})

const row = (id, code, species, extra = {}) => ({
  id,
  name: id,
  code,
  tariffCodes: [code],
  species,
  identifiers: ['curated'],
  ...extra
})

const shapeAddedRow = (entry) => ({ ...entry, identifiers: [], added: true })

afterEach(removeAll)

describe('#transporters', () => {
  it('gives one transporter per synced record, with the status tag class, address text and the contact details the record carries', () => {
    const options = writeSynced({
      'transporters.json': [commercialTransporter, privateTransporter]
    })

    expect(realData.transporters(options)).toEqual([
      {
        id: 'c-1',
        name: 'Commercial Haulier',
        address: '3 Street, 1040 Brussels, Belgium',
        approvalNumber: 'ES-T2-1',
        type: 'Commercial',
        status: 'Approved',
        statusTagClass: 'govuk-tag--green'
      },
      {
        id: 'p-1',
        name: 'Private Haulier',
        address: '2 Lane, Turku, 20100, Finland',
        approvalNumber: '',
        type: 'Private',
        status: 'New',
        statusTagClass: 'app-transporter-table__tag--new',
        telephone: '+358 2 000 444',
        email: 'kuljetus@example.com'
      }
    ])
  })
})

describe('#parties', () => {
  it('gives each record the type of each of its roles, and no type to a record with no role', () => {
    const options = writeSynced({
      'address-book.json': [
        record('both', ['CONSIGNOR', 'PLACE_OF_ORIGIN']),
        record('importer', ['IMPORTER']),
        record('none', [])
      ]
    })

    expect(
      realData.parties(options).map(({ id, types }) => [id, types])
    ).toEqual([
      ['both', ['consignor', 'place-of-origin']],
      ['importer', ['importer']],
      ['none', []]
    ])
  })

  it('refuses a role it has no type for, naming the role', () => {
    const options = writeSynced({
      'address-book.json': [record('x', ['BRANCH_ADDRESS'])]
    })

    expect(() => realData.parties(options)).toThrow(/BRANCH_ADDRESS/)
  })
})

describe('#partyWithRole', () => {
  it('gives the first record carrying the role', () => {
    const options = writeSynced({
      'address-book.json': [
        record('first', ['CONSIGNEE']),
        record('second', ['CONSIGNEE'])
      ]
    })

    expect(realData.partyWithRole('consignee', options).id).toBe('first')
  })

  it('throws, naming the role, when no record carries it', () => {
    const options = writeSynced({
      'address-book.json': [record('only', ['CONSIGNEE'])]
    })

    expect(() => realData.partyWithRole('importer', options)).toThrow(
      /role importer/
    )
  })
})

describe('#portsOfEntry', () => {
  it('gives every synced port as a name and code, seaports and rail included, in synced order', () => {
    const options = writeSynced({
      'ports-of-entry.json': [
        { code: 'GB AAA', name: 'First Airport', type: 'airport' },
        { code: 'GB BBB', name: 'Second Port', type: 'seaport' },
        { code: 'GB CCC', name: 'Third Rail', type: 'rail' }
      ]
    })

    expect(realData.portsOfEntry(options)).toEqual([
      { name: 'First Airport', code: 'GB AAA' },
      { name: 'Second Port', code: 'GB BBB' },
      { name: 'Third Rail', code: 'GB CCC' }
    ])
  })
})

describe('#mergeCommodityGroups', () => {
  it("gives a row matched by one group that group's species in Heroku's shape and keeps its curated fields", () => {
    const rows = [
      row('cattle', '0102', [
        {
          id: 'cattle-bos-taurus',
          label: 'Bos taurus',
          searchTerms: ['cow', 'Bull']
        }
      ])
    ]
    const groups = [
      group('0102', ['Bos taurus', 'Domestic cattle'], ['Bison bison', 'Bison'])
    ]

    const [merged] = realData.mergeCommodityGroups({
      rows,
      groups,
      shapeAddedRow
    })

    expect(merged.identifiers).toEqual(['curated'])
    expect(merged.species).toEqual([
      {
        id: 'cattle-bos-taurus',
        label: 'Bos taurus',
        commonName: 'Domestic cattle',
        searchTerms: ['Domestic cattle', 'cow', 'Bull']
      },
      {
        id: 'cattle-bison-bison',
        label: 'Bison bison',
        commonName: 'Bison',
        searchTerms: ['Bison']
      }
    ])
  })

  it('keeps the species of rows that share a group, and of rows no group matches', () => {
    const cat = row('cat', '01061900', [{ id: 'cat-felis', label: 'Felis' }])
    const dog = row('dog', '01061900', [{ id: 'dog-canis', label: 'Canis' }])
    const camel = row('camel', '010613', [{ id: 'camel-x', label: 'Camelus' }])

    const merged = realData.mergeCommodityGroups({
      rows: [cat, dog, camel],
      groups: [group('01061900', ['Felis catus', 'Cat'])],
      shapeAddedRow
    })

    expect(merged).toEqual([cat, dog, camel])
  })

  it('adds a group that matches no row after the rows, shaped by the function given', () => {
    const cattle = row('cattle', '0102', [])

    const merged = realData.mergeCommodityGroups({
      rows: [cattle],
      groups: [group('9999', ['Unknown unknown', 'Mystery'])],
      shapeAddedRow
    })

    expect(merged[1]).toEqual({
      id: '9999',
      name: '9999',
      code: '9999',
      searchTerms: [],
      identifiers: [],
      added: true,
      species: [
        {
          id: '9999-unknown-unknown',
          label: 'Unknown unknown',
          commonName: 'Mystery',
          searchTerms: ['Mystery']
        }
      ]
    })
  })
})

describe('reading the synced files', () => {
  it('throws, naming the file, when a synced file is missing', () => {
    const { dataDir } = writeSynced({})

    expect(() => realData.transporters({ dataDir })).toThrow(
      path.join(dataDir, 'transporters.json')
    )
  })
})

describe('the lifted data on the committed synced files', () => {
  const liftedData = (name) => require(`./lifted/data/${name}`)

  it('keeps every species a dashboard template or example notification names', () => {
    const { buildDashboardNotificationSnapshot } = liftedData(
      'dashboard-notification-snapshots'
    )
    const templateSpecies = [
      ...liftedData('dashboard-templates'),
      ...liftedData('dashboard-templates-germinal')
    ].flatMap((template) => template.review.selectedSpecies)
    const snapshotSpecies = [{}, { commodities: '010410' }].flatMap(
      (notification) =>
        buildDashboardNotificationSnapshot(notification).selectedSpecies
    )
    const speciesIds = [
      ...liftedData('commodities'),
      ...liftedData('commodities-germinal-products')
    ].flatMap((commodity) => commodity.species.map((species) => species.id))

    const lost = [...templateSpecies, ...snapshotSpecies].filter(
      (id) => !speciesIds.includes(id)
    )

    expect(templateSpecies.length).toBeGreaterThan(0)
    expect(snapshotSpecies.length).toBeGreaterThan(0)
    expect(lost).toEqual([])
  })

  it('lists every synced port of entry, seaports and rail included', () => {
    const syncedPorts = JSON.parse(
      fs.readFileSync(
        path.join(
          __dirname,
          '..',
          '..',
          'data',
          'animals',
          'ports-of-entry.json'
        ),
        'utf8'
      )
    )
    const firstOfType = (type) => syncedPorts.find((port) => port.type === type)

    for (const port of [firstOfType('seaport'), firstOfType('rail')]) {
      expect(liftedData('uk-airports')).toContainEqual({
        name: port.name,
        code: port.code
      })
    }
  })

  it('gives each role in a dashboard example the first synced record carrying it, the first approved transporter and the first synced airport', () => {
    const snapshot = liftedData(
      'dashboard-notification-snapshots'
    ).buildDashboardNotificationSnapshot()

    expect(snapshot.consignorAddressId).toBe(
      realData.partyWithRole('consignor').id
    )
    expect(snapshot.placeOfOriginAddressId).toBe(
      realData.partyWithRole('place-of-origin').id
    )
    expect(snapshot.consigneeAddressId).toBe(
      realData.partyWithRole('consignee').id
    )
    expect(snapshot.importerAddressId).toBe(
      realData.partyWithRole('importer').id
    )
    expect(snapshot.placeOfDestinationAddressId).toBe(
      realData.partyWithRole('place-of-destination').id
    )
    expect(snapshot.transporterId).toBe(realData.firstApprovedTransporter().id)
    expect(snapshot.portOfEntry).toBe(realData.firstAirportName())
    expect(liftedData('uk-airports').map(({ name }) => name)).toContain(
      snapshot.portOfEntry
    )
  })
})
