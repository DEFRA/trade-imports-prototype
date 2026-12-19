const { linkAddressOf } = require('../converted-heroku/page-links')

const isMissing = (value) => value == null || String(value).trim() === ''

const valueOf = (value, words) =>
  isMissing(value) ? words.notApplicable : value

const addressValueOf = (address, words) =>
  address
    ? { isAddress: true, name: address.name, lines: address.lines ?? [] }
    : words.notApplicable

const transporterAddressOf = (address, words) => {
  const lines = typeof address === 'string' ? address.split('\n') : address
  return lines?.length
    ? { isAddress: true, name: '', lines }
    : words.notApplicable
}

const commodityTitleOf = (review, words) =>
  review.commodityCode
    ? `${valueOf(review.commonName, words)} (${review.commodityCode})`
    : valueOf(review.commonName, words)

const row = (key, value, words) => ({ key, value: valueOf(value, words) })

function cardsOf(ctx, template, words) {
  const { review } = template
  const transporter = review.transporter ?? {}
  const card = (id, rows) => ({
    id: `template-${id}`,
    title: words.cards[id],
    changeHref: linkAddressOf(ctx, words.cards[id], {
      params: { templateId: template.id }
    }),
    rows
  })
  const rowLabels = words.rows
  return {
    importDetails: card('importDetails', [
      row(rowLabels.countryOfOrigin, review.countryOfOrigin, words),
      row(rowLabels.regionOfOriginCode, review.regionOfOriginCode, words),
      row(rowLabels.internalReference, review.internalReferenceNumber, words)
    ]),
    animalDetails: card('animalDetails', [
      row(rowLabels.commodityCode, commodityTitleOf(review, words), words),
      row(rowLabels.species, review.species, words)
    ]),
    importReason: card('importReason', [
      row(rowLabels.reasonForImport, review.reasonForImport, words),
      row(rowLabels.purposeInTheMarket, review.purposeInTheMarket, words)
    ]),
    commodity: card('commodity', [
      row(rowLabels.numberOfAnimals, review.numberOfAnimals, words),
      row(rowLabels.numberOfPackages, review.numberOfPackages, words)
    ]),
    arrivalDetails: card('arrivalDetails', [
      row(rowLabels.arrivalDate, review.arrivalDateAtPort, words),
      row(rowLabels.portOfEntry, review.portOfEntry, words),
      row(rowLabels.meansOfTransport, review.meansOfTransport, words),
      row(
        rowLabels.transportIdentification,
        review.transportIdentification,
        words
      ),
      row(rowLabels.transportDocument, review.transportDocumentReference, words)
    ]),
    transportDetails: card('transportDetails', [
      row(rowLabels.transporterName, transporter.name, words),
      {
        key: rowLabels.transporterAddress,
        value: transporterAddressOf(transporter.address, words)
      },
      row(rowLabels.transporterCountry, transporter.country, words),
      row(rowLabels.approvalNumber, transporter.approvalNumber, words),
      row(rowLabels.transporterType, transporter.type, words)
    ]),
    addresses: card(
      'addresses',
      rowLabels.parties.map((party) => ({
        key: party,
        value: addressValueOf(review.placeOfOrigin, words)
      }))
    )
  }
}

function templateReviewOf(ctx, template) {
  const words = ctx.page.content.text
  const cards = cardsOf(ctx, template, words)
  return [
    {
      id: 'about',
      heading: words.sections.about,
      cards: [cards.importDetails, cards.animalDetails, cards.importReason]
    },
    {
      id: 'goods',
      heading: words.sections.goods,
      cards: [cards.commodity]
    },
    {
      id: 'movement',
      heading: words.sections.movement,
      cards: [cards.arrivalDetails, cards.transportDetails]
    },
    {
      id: 'addresses',
      heading: words.sections.addresses,
      cards: [cards.addresses]
    }
  ]
}

module.exports = { templateReviewOf }
