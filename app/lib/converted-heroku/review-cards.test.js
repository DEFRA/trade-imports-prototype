import { describe, expect, it } from 'vitest'
import { journeyContext } from '../../../test-support/converted-journey-context'

const { reviewOf } = require('./review-cards')
const commodities = require('./commodities')
const { filled } = require('./filled-text')

const { completeSession, contextForPage, pageWordsOf } = journeyContext(
  'sign-in-to-dashboard'
)
const words = pageWordsOf('review-notification')

const identificationOptions = {
  speciesWithCommonName: true,
  identificationByFieldSet: true
}

const reviewOptions = {
  asksForContactAddress: false,
  identificationOptions
}

const reviewWith = (data, options) =>
  reviewOf(contextForPage('review-notification', { data }), {
    ...reviewOptions,
    ...options
  })

const cardsOf = ({ sections }) => sections.flatMap(({ cards }) => cards)

const cardWithId = (review, id) =>
  cardsOf(review).find((card) => card.id === id)

const germinalSession = () => {
  const data = {}
  const [commodity] = commodities.germinalCommodities()
  commodities.chooseSpecies(
    data,
    [commodity.species[0].id],
    identificationOptions
  )
  return Object.assign(data, {
    grossWeight: '12',
    storageTemperature: 'Frozen'
  })
}

describe('the review by commodity', () => {
  const byCommodity = { reviewLayout: 'by-commodity' }

  it('gives each commodity one card, its species holding their quantities and identification table', () => {
    const review = reviewWith(undefined, byCommodity)

    const [commodityCard] = cardsOf(review).filter(
      ({ kind }) => kind === 'commodity'
    )
    const [species] = commodityCard.speciesBlocks
    expect(species.rows[0]).toMatchObject({
      key: words.commodityCard.numberOfAnimals,
      value: '2'
    })
    expect(species.identification.headers[0]).toBe(words.species.animal)
    expect(species.identification.rows).toHaveLength(2)
    expect(cardsOf(review).some(({ kind }) => kind === 'species')).toBe(false)
  })

  it('puts transit countries inside the arrival card', () => {
    const review = reviewWith(undefined, byCommodity)

    const arrivalCard = cardWithId(review, 'review-arrival-details')
    expect(arrivalCard.subsections).toEqual([
      {
        heading: words.transitCountries.title,
        rows: [
          expect.objectContaining({
            key: words.transitCountries.countries,
            value: 'Belgium'
          })
        ]
      }
    ])
    expect(cardWithId(review, 'review-transit-countries')).toBeUndefined()
  })

  it('shows the weight and temperature of a germinal consignment', () => {
    const review = reviewWith(germinalSession(), byCommodity)

    const card = cardWithId(review, 'review-weight-and-temperature')
    expect(card.rows.map(({ key, value }) => [key, value])).toEqual([
      [words.goodsWeightAndTemperature.grossWeight, '12 kg'],
      [words.goodsWeightAndTemperature.temperature, 'Frozen']
    ])
  })

  it('shows the missing documents section error when action is required', () => {
    const review = reviewWith(undefined, {
      ...byCommodity,
      showsActionRequired: true
    })

    const documents = review.sections.find(({ id }) => id === 'documents')
    expect(documents).toMatchObject({
      error: words.documents.missing,
      cards: []
    })
  })

  it('leaves out the arrival date and the documents when shipment is not reviewed', () => {
    const review = reviewWith(undefined, {
      ...byCommodity,
      includesShipment: false
    })

    expect(review.sections.map(({ id }) => id)).toEqual([
      'about',
      'goods',
      'transport',
      'addresses'
    ])
    expect(
      cardWithId(review, 'review-arrival-details').rows.map(({ key }) => key)
    ).not.toContain(words.arrival.arrivalDate)
  })
})

describe('the documents of a review in a journey that lists the health certificate type', () => {
  const roundTwo = journeyContext('live-animals-research-round-2')

  it('shows a stored itahc document under the health certificate option text', () => {
    const data = Object.assign(roundTwo.completeSession(), {
      uploadedDocuments: [
        {
          id: 'doc-1',
          documentReference: 'ITAHC-1',
          documentType: 'itahc',
          dateOfIssue: '2026-01-01',
          fileName: 'certificate.pdf'
        }
      ]
    })
    const healthCertificate = roundTwo
      .pageWordsOf('upload-documents')
      .documentTypes.options.find(({ value }) => value === 'health-certificate')

    const review = reviewOf(
      roundTwo.contextForPage('review-notification', { data }),
      { ...reviewOptions, reviewLayout: 'by-commodity' }
    )

    const typeRow = cardWithId(review, 'review-uploaded-documents-1').rows.find(
      ({ key }) =>
        key === roundTwo.pageWordsOf('review-notification').documents.type
    )
    expect(typeRow.value).toBe(healthCertificate.text)
  })
})

describe('the errors of an incomplete review by commodity', () => {
  const incompleteSession = () => {
    const data = completeSession()
    commodities.chooseSpecies(
      data,
      ['cattle-bos-taurus', 'sheep-ovis-aries'],
      identificationOptions
    )
    return Object.assign(data, {
      numberOfAnimals: { 'cattle-bos-taurus': '1', 'sheep-ovis-aries': '1' },
      animalIdentifiers: {},
      countryOfOrigin: '',
      transporter: null
    })
  }

  it('links each error to a section heading, card or species block the review shows', () => {
    const review = reviewWith(incompleteSession(), {
      reviewLayout: 'by-commodity'
    })

    const shownIds = [
      ...review.sections.map(({ id }) => `review-section-${id}`),
      ...cardsOf(review).flatMap((card) => [
        card.id,
        ...(card.speciesBlocks ?? []).map(({ id }) => id)
      ])
    ]
    expect(review.errorList.length).toBeGreaterThan(0)
    expect(
      review.errorList.filter(({ href }) => !shownIds.includes(href.slice(1)))
    ).toEqual([])
  })

  it('lists a species below its identification minimum in the error list by its name, with no identification error on its block', () => {
    const review = reviewWith(incompleteSession(), {
      reviewLayout: 'by-commodity'
    })

    const [species] = cardsOf(review)
      .filter(({ kind }) => kind === 'commodity')
      .flatMap(({ speciesBlocks }) => speciesBlocks)
    expect(species.identificationError).toBeUndefined()
    expect(review.errorList).toContainEqual({
      text: filled(words.species.errors.identifier, {
        species: species.speciesLabel.toLowerCase()
      }),
      href: `#${species.id}`
    })
  })

  it('shows the identification error on the block of a species with no saved animal when action is required', () => {
    const review = reviewWith(incompleteSession(), {
      reviewLayout: 'by-commodity',
      showsActionRequired: true
    })

    const [species] = cardsOf(review)
      .filter(({ kind }) => kind === 'commodity')
      .flatMap(({ speciesBlocks }) => speciesBlocks)
    expect(species.identificationError).toBe(
      words.commodityCard.identificationMissing
    )
  })
})

describe('the review by part', () => {
  it('gives transit countries their own card when the session lists some with no transit flag', () => {
    const data = completeSession()
    delete data.needsTransitCountries

    const review = reviewWith(data, {})

    expect(cardWithId(review, 'review-transit-countries').rows).toEqual([
      expect.objectContaining({
        key: words.transitCountries.countries,
        value: 'Belgium'
      })
    ])
  })

  it('gives the goods a commodity details card and a card for each species, and transit countries their own card', () => {
    const review = reviewWith(undefined, {})

    expect(cardWithId(review, 'review-commodity-details')).toBeDefined()
    expect(cardsOf(review).some(({ kind }) => kind === 'species')).toBe(true)
    expect(cardWithId(review, 'review-transit-countries')).toBeDefined()
  })

  it('shows no errors on incomplete parts when errors are not shown', () => {
    const review = reviewWith({}, { showsErrors: false })

    expect(review.errorList).toEqual([])
    expect(cardsOf(review).some(({ hasError }) => hasError)).toBe(false)
  })
})

describe('the review as built', () => {
  const asBuiltJourney = journeyContext('first-notification-as-built')
  const asBuiltWords = asBuiltJourney.pageWordsOf('review-notification')
  const cattleSpeciesId = 'cattle-bos-taurus'
  const cattle = commodities.speciesMatchOf(cattleSpeciesId)
  const reviewAsBuilt = (data = asBuiltJourney.completeSession()) =>
    reviewOf(asBuiltJourney.contextForPage('review-notification', { data }), {
      asksForContactAddress: false,
      reviewLayout: 'as-built'
    })

  it('gives what you are importing separate commodity code, common name and species rows', () => {
    const review = reviewAsBuilt()

    expect(cardWithId(review, 'review-animal-details').rows).toEqual([
      {
        key: asBuiltWords.animalDetails.commodityCode,
        value: cattle.commodity.code
      },
      {
        key: asBuiltWords.animalDetails.commonName,
        value: commodities.commonNameOf(cattle)
      },
      { key: asBuiltWords.animalDetails.species, value: cattle.species.label }
    ])
  })

  it('gives the goods one card for each commodity code, each species holding its number of animals, number of packages and identification table, then the additional details', () => {
    const review = reviewAsBuilt()

    const goods = review.sections.find(({ id }) => id === 'goods')
    expect(goods.cards.map(({ id }) => id)).toEqual([
      `review-commodity-${cattle.commodity.id}`,
      'review-additional-animal-details'
    ])
    const [commodityCard] = goods.cards
    expect(commodityCard.title).toBe(cattle.commodity.code)
    const [species] = commodityCard.speciesBlocks
    expect(species.speciesLabel).toBe(cattle.species.label)
    expect(species.rows.map(({ key, value }) => ({ key, value }))).toEqual([
      { key: asBuiltWords.commodityCard.numberOfAnimals, value: '2' },
      {
        key: asBuiltWords.commodityCard.numberOfPackages,
        value: asBuiltWords.notApplicable
      }
    ])
    expect(species.identification.rows.map(({ values }) => values)).toEqual([
      ['UK123456789012', 'PP-0001'],
      ['UK123456789013', 'PP-0002']
    ])
  })

  it('names the species in the hidden words of its change links', () => {
    const [species] = cardsOf(reviewAsBuilt()).find(
      ({ kind }) => kind === 'commodity'
    ).speciesBlocks

    expect(species.rows[0].change.hiddenText).toBe(
      filled(asBuiltWords.commodityCard.changeNumberOfAnimals, {
        species: cattle.species.label
      })
    )
    expect(species.identification.change.hiddenText).toBe(
      filled(asBuiltWords.commodityCard.changeIdentification, {
        species: cattle.species.label
      })
    )
  })

  it('keeps the commodity details card while no commodity is chosen', () => {
    const review = reviewAsBuilt({})

    expect(review.sections.find(({ id }) => id === 'goods').cards[0].id).toBe(
      'review-commodity-details'
    )
  })
})

describe('the transport details card', () => {
  const countryShownFor = (approvalNumber) =>
    cardWithId(
      reviewWith({
        transporter: { name: 'Haulier', approvalNumber, type: 'Commercial' }
      }),
      'review-transport-details'
    ).rows.find((row) => row.key === words.transporter.country).value

  it.each([
    ['slashes', 'IE/GALWAY/T1/00092015'],
    ['dashes', 'IE-T1-00092015']
  ])(
    'names the country of an approval number written with %s',
    (_, approvalNumber) => {
      expect(countryShownFor(approvalNumber)).toBe(
        words.transporter.countries.IE
      )
    }
  )
})
