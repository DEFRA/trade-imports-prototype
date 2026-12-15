const fs = require('fs')
const path = require('path')

const HANDOFF_FILE = 'handoff.json'

const pageRecordOf = ({ id, datedUrl, changed }) => ({
  id,
  frozenUrl: datedUrl,
  changed
})

/**
 * Writes what a handoff walk was beside its trace set: the tag, the commit it
 * points at, and each page handed over on that date with its dated frozen URL
 * and whether its content has changed since.
 *
 * @param {object} args
 * @param {string} args.traceFolder - The handoff trace set's folder
 * @param {{tag: string, tagCommit: string, journeyId: string, date: string}} args.handoff
 * @param {object[]} args.handedOver - Handoffs of the journey, from journeyHandoffs
 */
const writeHandoffRecord = ({ traceFolder, handoff, handedOver }) => {
  fs.mkdirSync(traceFolder, { recursive: true })
  fs.writeFileSync(
    path.join(traceFolder, HANDOFF_FILE),
    `${JSON.stringify(
      {
        ...handoff,
        pages: handedOver
          .filter(({ on }) => on === handoff.date)
          .map(pageRecordOf)
      },
      null,
      2
    )}\n`
  )
}

module.exports = { HANDOFF_FILE, writeHandoffRecord }
