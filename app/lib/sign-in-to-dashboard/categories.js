const isGerminalCategory = (categoryLabel) =>
  String(categoryLabel || '')
    .toLowerCase()
    .includes('germinal')

module.exports = { isGerminalCategory }
