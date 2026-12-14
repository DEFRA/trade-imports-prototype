const { readLedger } = require('./ledger')
const { prototypeOnlyOf } = require('./prototype-only')

const REFUSED_KINDS = ['refused-answer', 'guard-redirect']

const answeredCountOf = (entries, item) =>
  entries
    .filter(
      (entry) =>
        entry.kind === 'kit-only-answer' &&
        entry.page === item.pageId &&
        entry.fields?.includes(item.name)
    )
    .reduce((total, entry) => total + entry.count, 0)

const refusalOf = (entry) => ({
  ...entry,
  what:
    entry.kind === 'guard-redirect'
      ? `Sent back to ${entry.detail}`
      : `Answer refused${entry.detail ? `: ${entry.detail}` : ''}`
})

/**
 * What the ledger page shows for a running overlay, under the pin it runs:
 * answers and redirects the real service refused, placeholders the prototype
 * answered, answers the real service has no field for, and pages engineering
 * built differently.
 */
const ledgerPageOf = (overlay) => {
  const entries = readLedger(overlay).filter(({ pin }) => pin === overlay.pin)
  const { notBuiltYet, builtDifferently } = prototypeOnlyOf(overlay)
  return {
    refused: entries
      .filter(({ kind }) => REFUSED_KINDS.includes(kind))
      .map(refusalOf),
    answeredByPrototype: entries.filter(({ kind }) => kind === 'placeholder'),
    notBuiltYet: notBuiltYet.map((item) => ({
      ...item,
      answered: answeredCountOf(entries, item)
    })),
    builtDifferently
  }
}

module.exports = { ledgerPageOf }
