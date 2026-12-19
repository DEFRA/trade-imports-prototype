const date = require('./date')
const reveal = require('./reveal')
const taskList = require('./task-list')
const addAnother = require('./add-another')

const PAGE_TYPES = [date, taskList, addAnother, reveal]
const pageTypeOf = (type) =>
  PAGE_TYPES.find((candidate) => candidate.TYPE === type)
const handles = (pageType, page) =>
  pageType.TYPE === page.type ||
  Boolean(pageType.APPLIES_TO?.includes(page.type))

const TYPES = PAGE_TYPES.filter((pageType) => pageType.TYPE).map(
  (pageType) => pageType.TYPE
)
const QUESTION_TYPES = [date.TYPE, addAnother.TYPE]
const TEMPLATE_BY_TYPE = Object.fromEntries(
  TYPES.map((type) => [type, `journey-engine/page-types/${type}`])
)

function firstResult(run) {
  for (const pageType of PAGE_TYPES) {
    const result = run(pageType)
    if (result !== undefined && result !== false) {
      return result
    }
  }
  return undefined
}

function pageSettings(type, context) {
  const pageType = pageTypeOf(type)
  const { page = {}, content = {} } = pageType ? pageType.settings(context) : {}
  return { page, content }
}

function linkJourney(journey) {
  PAGE_TYPES.forEach((pageType) => pageType.linkJourney?.(journey))
}

function checkJourney(journey, problems) {
  PAGE_TYPES.forEach((pageType) => pageType.checkJourney?.(journey, problems))
}

function validate(page, body, context) {
  return pageTypeOf(page.type).validate(page, body, context)
}

function validateRevealed(page, body, chosenValue, helpers) {
  return (
    firstResult((pageType) =>
      pageType.validateRevealed?.(page, body, chosenValue, helpers)
    ) || { ok: true }
  )
}

function storeRevealed(result, data) {
  PAGE_TYPES.forEach((pageType) => pageType.storeRevealed?.(result, data))
}

function content(page, ctx, helpers) {
  return Object.assign(
    {},
    ...PAGE_TYPES.filter((pageType) => handles(pageType, page)).map(
      (pageType) => pageType.content?.(page, ctx, helpers)
    )
  )
}

function modelEntries(page, ctx) {
  return Object.assign(
    {},
    ...PAGE_TYPES.map((pageType) => pageType.modelEntries?.(page, ctx))
  )
}

function hasLenientValue(page) {
  return Boolean(pageTypeOf(page.type)?.lenientValue)
}

function lenientValue(page, body, sample) {
  return pageTypeOf(page.type).lenientValue(page, body, sample)
}

function beforeValidation(page, ctx) {
  return firstResult((pageType) => pageType.beforeValidation?.(page, ctx))
}

function loadRedirect(page, ctx) {
  return firstResult((pageType) => pageType.loadRedirect?.(page, ctx))
}

function claimWrite(page, ctx, result) {
  return PAGE_TYPES.some((pageType) => pageType.claimWrite?.(page, ctx, result))
}

function afterWrite(page, result) {
  return firstResult((pageType) => pageType.afterWrite?.(page, result))
}

module.exports = {
  TYPES,
  QUESTION_TYPES,
  TEMPLATE_BY_TYPE,
  pageSettings,
  linkJourney,
  checkJourney,
  validate,
  validateRevealed,
  storeRevealed,
  content,
  modelEntries,
  hasLenientValue,
  lenientValue,
  beforeValidation,
  loadRedirect,
  claimWrite,
  afterWrite
}
