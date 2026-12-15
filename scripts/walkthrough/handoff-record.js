const fs = require('fs')
const path = require('path')

const HANDOFF_FILE = 'handoff.json'
const LEDGER_FILE = 'ledger.json'
const PROTOTYPE_ONLY_FILE = 'prototype-only.json'
const NOTHING_PROTOTYPE_ONLY = Object.freeze({
  notBuiltYet: [],
  builtDifferently: []
})

const writeJson = (folder, file, value) =>
  fs.writeFileSync(
    path.join(folder, file),
    `${JSON.stringify(value, null, 2)}\n`
  )

const pageRecordOf = ({ id, datedUrl, changed }) => ({
  id,
  frozenUrl: datedUrl,
  changed
})

/**
 * Writes what a handoff walk was beside its trace set: the tag, the commit it
 * points at, each page handed over on that date with its dated frozen URL and
 * whether its content has changed since, and the real set's ledger and
 * prototype-only list.
 *
 * @param {object} args
 * @param {string} args.traceFolder - The handoff trace set's folder
 * @param {{tag: string, tagCommit: string, journeyId: string, date: string, set: string}} args.handoff
 * @param {object[]} args.handedOver - Handoffs of the journey, from journeyHandoffs
 * @param {object[]} [args.ledger] - The set's ledger entries
 * @param {{notBuiltYet: object[], builtDifferently: object[]}} [args.prototypeOnly]
 */
const writeHandoffRecord = ({
  traceFolder,
  handoff,
  handedOver,
  ledger = [],
  prototypeOnly = NOTHING_PROTOTYPE_ONLY
}) => {
  fs.mkdirSync(traceFolder, { recursive: true })
  writeJson(traceFolder, HANDOFF_FILE, {
    ...handoff,
    pages: handedOver.filter(({ on }) => on === handoff.date).map(pageRecordOf)
  })
  writeJson(traceFolder, LEDGER_FILE, ledger)
  writeJson(traceFolder, PROTOTYPE_ONLY_FILE, prototypeOnly)
}

module.exports = {
  HANDOFF_FILE,
  LEDGER_FILE,
  PROTOTYPE_ONLY_FILE,
  writeHandoffRecord
}
