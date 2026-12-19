const { trimmed } = require('../converted-heroku/posted-values')

const PART_PATTERNS = {
  county: /^\d{1,2}$/,
  parish: /^\d{1,3}$/,
  holding: /^\d{1,4}$/
}
const PARTS = Object.keys(PART_PATTERNS)

const partsOf = (cphNumber) => {
  const pieces = trimmed(cphNumber).split('/')
  const formsNumber =
    pieces.length === PARTS.length &&
    PARTS.every((part, index) => PART_PATTERNS[part].test(pieces[index]))
  return Object.fromEntries(
    PARTS.map((part, index) => [part, formsNumber ? pieces[index] : ''])
  )
}

const numberOf = (parts) =>
  PARTS.every((part) => PART_PATTERNS[part].test(parts[part]))
    ? PARTS.map((part) => parts[part]).join('/')
    : ''

const cphNumberPage = {
  get(ctx, model) {
    model.cphNumberParts = partsOf(ctx.data.cphNumber)
  },

  validate(ctx) {
    const parts = Object.fromEntries(
      PARTS.map((part) => [part, trimmed(ctx.body[`cphNumber-${part}`])])
    )
    const cphNumber = numberOf(parts)
    if (!cphNumber && PARTS.some((part) => parts[part])) {
      console.warn('CPH number parts do not form a number, stored empty', {
        journeyId: ctx.journey.id,
        pageId: ctx.page.id
      })
    }
    return { ok: true, value: { cphNumber } }
  },

  process(ctx, { cphNumber }) {
    ctx.data.cphNumber = cphNumber
  }
}

module.exports = { cphNumberPage }
