const commodities = require('./commodities')

/**
 * The quantity label of a notification type: the germinal quantity words for
 * germinal products, else the live animals quantity words.
 *
 * @param {string} notificationType a notification type id, such as live-animals
 * @param {{ germinalQuantity: string, liveAnimalsQuantity: string }} words
 * @returns {string}
 */
const quantityLabelOf = (notificationType, words) =>
  notificationType === 'germinal-products'
    ? words.germinalQuantity
    : words.liveAnimalsQuantity

/**
 * The fields a notification card and a submitted record show from a
 * notification's answers: its type, category, commodities, quantity and
 * origin. The quantity value is nothing when no quantity is given.
 *
 * @param {object} answers a notification's answers
 * @param {{ notificationTypeNames: object, germinalQuantity: string, liveAnimalsQuantity: string, notApplicable: string }} words the category label of each notification type id, the quantity words and the not applicable words
 * @returns {{ notificationType: string, categoryLabel: string, commodityLabel: string, quantityLabel: string, quantityValue: (string|null), origin: string }}
 */
function cardFieldsOfAnswers(answers, words) {
  const isGerminal = commodities.hasGerminalProductsOnly(answers)
  const notificationType = isGerminal ? 'germinal-products' : 'live-animals'
  const total = isGerminal
    ? commodities.totalNumberOfPackages(answers)
    : commodities.totalNumberOfAnimals(answers)
  return {
    notificationType,
    categoryLabel: words.notificationTypeNames[notificationType],
    commodityLabel: commodities
      .chosenCommoditiesOf(answers)
      .map(({ name }) => name)
      .join(', '),
    quantityLabel: quantityLabelOf(notificationType, words),
    quantityValue: total > 0 ? String(total) : null,
    origin: answers.countryOfOrigin || words.notApplicable
  }
}

module.exports = { cardFieldsOfAnswers, quantityLabelOf }
