import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const {
  readHerokuOnlyData,
  dashboardNotificationExample
} = require('../converted-heroku/heroku-only-data')

const { liveCommodities } = require('../converted-heroku/commodities')
const { searchOptions } = require('../converted-heroku/address-search')

const liftedData = (name) => require(`./lifted/data/${name}`)

const ASSETS = path.join(__dirname, '..', '..', 'assets')

describe('the committed Heroku-only data against the lifted data modules it was taken from', () => {
  it.each([
    'contact-addresses',
    'dashboard-notifications',
    'dashboard-notifications-testing3',
    'dashboard-templates',
    'dashboard-templates-germinal',
    'dashboard-templates-testing3',
    'country-region-prefixes',
    'exit-border-control-posts',
    'transporters-northern-ireland',
    'transporters-great-britain'
  ])('holds exactly the values of the lifted %s', (name) => {
    expect(readHerokuOnlyData(name)).toEqual(liftedData(name))
  })

  it('holds exactly the contact details the lifted transporter type flow gives each transporter', () => {
    expect(readHerokuOnlyData('transporter-contact-details')).toEqual(
      liftedData('transporter-redesign-contact-details')
    )
  })

  it('holds the live commodity rows the lifted generated file holds', () => {
    expect(readHerokuOnlyData('live-commodity-rows')).toEqual(
      liftedData('generated/commodities-live.json')
    )
  })

  it('holds the germinal commodity rows the lifted generated file holds', () => {
    expect(readHerokuOnlyData('germinal-commodity-rows')).toEqual(
      liftedData('generated/commodities-germinal.json')
    )
  })

  it('holds the added live commodity rows the lifted live search adds', () => {
    expect(readHerokuOnlyData('added-live-commodity-rows')).toEqual(
      liftedData('commodities-testing3')
    )
  })

  it('holds the identification fields the lifted entry identifiers give each commodity and species', () => {
    const { getTesting3Identification } = liftedData(
      'commodity-identifiers-testing3'
    )
    const { fieldSets, fieldSetOfCommodityId, fieldSetOfSpeciesId } =
      readHerokuOnlyData('identification-field-definitions')
    const withoutCountsAsIdentifier = ({ perAnimal, fields }) => ({
      perAnimal,
      fields: fields.map(({ countsAsIdentifier, ...definition }) => definition)
    })

    Object.entries(fieldSetOfCommodityId).forEach(([commodityId, setName]) => {
      expect(fieldSets[setName]).toEqual(
        withoutCountsAsIdentifier(
          getTesting3Identification({ id: commodityId })
        )
      )
    })
    Object.entries(fieldSetOfSpeciesId).forEach(([speciesId, setName]) => {
      expect(fieldSets[setName]).toEqual(
        withoutCountsAsIdentifier(
          getTesting3Identification({ id: 'unlisted' }, { id: speciesId })
        )
      )
    })
    expect(fieldSets.default).toEqual(
      withoutCountsAsIdentifier(getTesting3Identification({ id: 'unlisted' }))
    )
  })

  it('lists the commodities whose lifted curated fields ask for packages', () => {
    const askingForPackages = Object.entries(liftedData('commodity-curated'))
      .filter(([, curated]) => curated.packagingFields?.length)
      .map(([commodityId]) => commodityId)

    expect(readHerokuOnlyData('commodities-asking-for-packages')).toEqual(
      askingForPackages
    )
  })

  it('lists the identifier field ids of each live commodity code as the lifted identifiers do', () => {
    const { commodityIdentifiersByCode } = liftedData('commodity-identifiers')
    const liveCodes = readHerokuOnlyData('live-commodity-rows').map(
      ({ code }) => code
    )
    const idsByLiveCode = Object.fromEntries(
      Object.entries(commodityIdentifiersByCode)
        .filter(([code]) => liveCodes.includes(code))
        .map(([code, fields]) => [code, fields.map(({ id }) => id)])
    )

    expect(readHerokuOnlyData('identifier-fields-by-commodity-code')).toEqual(
      idsByLiveCode
    )
  })

  it('lists the identifier field ids of each live commodity that has fields of its own as the lifted curated fields do', () => {
    const idsByCommodity = Object.fromEntries(
      Object.entries(liftedData('commodity-curated'))
        .filter(([, curated]) => curated.identifiers?.length)
        .map(([commodityId, curated]) => [
          commodityId,
          curated.identifiers.map(({ id }) => id)
        ])
    )

    expect(readHerokuOnlyData('identifier-fields-by-commodity')).toEqual(
      idsByCommodity
    )
  })

  it('lists the commodities whose lifted curated fields ask about unweaned animals', () => {
    const askingAboutUnweanedAnimals = Object.entries(
      liftedData('commodity-curated')
    )
      .filter(([, curated]) => curated.unweanedOptions?.length)
      .map(([commodityId]) => commodityId)

    expect(
      readHerokuOnlyData('commodities-asking-about-unweaned-animals')
    ).toEqual(askingAboutUnweanedAnimals)
  })

  it('lists the consignment address sections of each commodity code, and the default for an unknown code, as the lifted sections do', () => {
    const { getActiveConsignmentAddressSections } = liftedData(
      'consignment-address-sections'
    )
    const sectionIdsOf = (code) =>
      getActiveConsignmentAddressSections(code).map(({ id }) => id)
    const { byCommodityCode, default: defaultSectionIds } = readHerokuOnlyData(
      'consignment-address-section-ids-by-commodity-code'
    )

    expect(
      Object.fromEntries(
        Object.keys(byCommodityCode).map((code) => [code, sectionIdsOf(code)])
      )
    ).toEqual(byCommodityCode)
    expect(sectionIdsOf('unknown-code')).toEqual(defaultSectionIds)
  })

  it('lists the commodities whose lifted curated fields ask for a permanent address', () => {
    const askingForPermanentAddress = Object.entries(
      liftedData('commodity-curated')
    )
      .filter(([, curated]) => curated.requiresPermanentAddress)
      .map(([commodityId]) => commodityId)

    expect(
      readHerokuOnlyData('commodities-asking-for-permanent-address')
    ).toEqual(askingForPermanentAddress)
  })

  it('merges the live commodities as the lifted export does, leaving out the curated fields the converted journeys do not copy', () => {
    const projectionOf = ({
      identifiers,
      certificationPurposeOptions,
      unweanedOptions,
      requiresPermanentAddress,
      packagingFields,
      ...copiedFields
    }) => ({
      ...copiedFields,
      asksForPackages: Boolean(packagingFields?.length)
    })

    expect(liveCommodities()).toEqual(
      liftedData('commodities').map(projectionOf)
    )
  })
  it('holds the branch addresses the lifted address book lists, with their contact details', () => {
    const liftedBranches = liftedData('address-book').addresses.filter(
      ({ type }) => type === 'branch-address'
    )

    expect(
      liftedBranches.map(({ name, addressLines, country, details }) => ({
        name,
        addressLines,
        country,
        email: details.email,
        telephone: details.phone
      }))
    ).toEqual(
      readHerokuOnlyData('branch-addresses').map(
        ({ name, addressLines, country, email, telephone }) => ({
          name,
          addressLines,
          country,
          email,
          telephone
        })
      )
    )
  })

  it('lists the address search options the lifted address search lists, with the same labels and manual fields', () => {
    const optionOf = ({ id, label, manual }) => ({ id, label, manual })

    expect(searchOptions()).toEqual(
      liftedData('address-book-lookup-addresses').addresses.map(optionOf)
    )
  })

  it('holds the placeholder phone prefix the lifted address search gives each country it lists', () => {
    const { buildManualFieldsFromAddress } = liftedData(
      'address-book-lookup-addresses'
    )
    const { countries, phonePrefixes } = readHerokuOnlyData(
      'address-search-addresses'
    )

    expect(
      Object.fromEntries(
        countries.map((country) => [
          country,
          buildManualFieldsFromAddress(
            { name: 'x', addressLines: [], country },
            0
          ).phone.split(' ')[0]
        ])
      )
    ).toEqual(phonePrefixes)
  })

  it.each([
    ['a sheep and goat example', { commodities: '010410' }],
    ['a cattle example', {}],
    ['an action-required example', { reviewVariant: 'action-required' }],
    [
      'an example with the notification’s own reference, origin and dates',
      {
        reference: 'GBN-AG-26-TEST',
        origin: 'Spain',
        arrivalDate: '3 January 2027',
        documentDateOfIssue: '04/01/2027',
        commodities: '010420'
      }
    ]
  ])(
    'gives %s the session data the lifted builder gives',
    (_, notification) => {
      expect(dashboardNotificationExample(notification)).toEqual(
        liftedData(
          'dashboard-notification-snapshots'
        ).buildDashboardNotificationSnapshot(notification)
      )
    }
  )

  it('holds the common names file byte for byte as the lifted asset does', () => {
    expect(
      fs.readFileSync(
        path.join(ASSETS, 'converted-heroku', 'common-names-live.json')
      )
    ).toEqual(
      fs.readFileSync(path.join(ASSETS, 'data', 'common-names-live.json'))
    )
  })
})
