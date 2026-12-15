const { limitsOf } = require('../limits')

const POSITION_KEY = '_item'
const REMOVE_KEY = '_remove'

const isCount = (value) => Number.isInteger(value) && value >= 0

function optionsOf(frontmatter) {
  return (frontmatter.options || []).map((option) =>
    typeof option === 'string'
      ? { label: option, value: option }
      : {
          label: option.label,
          value: String(
            option.value !== undefined ? option.value : option.label
          )
        }
  )
}

function settings({ entry, frontmatter, where, problems }) {
  if (!entry.item) {
    problems.push(`${where}: add-another pages need an 'item' page id`)
  }
  const { min, max } = limitsOf({ entry, frontmatter })
  if (!isCount(min)) {
    problems.push(
      `${where}: add-another pages need 'min', the smallest number of items, as a whole number from 0`
    )
  }
  if (!isCount(max)) {
    problems.push(
      `${where}: add-another pages need 'max', the largest number of items, as a whole number from 0`
    )
  }
  if (isCount(min) && isCount(max) && min > max) {
    problems.push(`${where}: 'min' is above 'max'`)
  }
  for (const name of ['summary', 'question']) {
    if (!frontmatter[name]) {
      problems.push(`${where}: needs '${name}' in the page file`)
    }
  }
  const text = frontmatter.text || {}
  for (const name of ['change', 'remove']) {
    if (!text[name]) {
      problems.push(`${where}: needs text '${name}' in the page file`)
    }
  }
  const options = optionsOf(frontmatter)
  const yes = options.find((option) => option.value === 'yes')
  if (!yes || !options.some((option) => option.value === 'no')) {
    problems.push(
      `${where}: needs options with the values 'yes' and 'no' in the page file`
    )
  }
  return {
    page: {
      itemPage: entry.item ? String(entry.item) : undefined,
      min,
      max
    },
    content: {
      summary: frontmatter.summary,
      question: frontmatter.question,
      addLabel: yes ? yes.label : undefined
    }
  }
}

function checkJourney(journey, problems) {
  for (const list of journey.pages.filter((p) => p.type === 'add-another')) {
    const item = journey.byId.get(list.itemPage)
    const where = `pages.${list.id}`
    if (!item) {
      problems.push(`${where}: unknown item page '${list.itemPage}'`)
      continue
    }
    if (item.type !== 'form') {
      problems.push(
        `${where}: item page '${item.id}' must be a 'form' page, not '${item.type}'`
      )
      continue
    }
    if (!item.sessionKey) {
      problems.push(
        `${where}: item page '${item.id}' needs a 'sessionKey' to store the list under`
      )
      continue
    }
    withCopyVariants(list).forEach((listVersion) => {
      listVersion.itemSessionKey = item.sessionKey
    })
    list.links = [
      ...(list.links || []),
      { goto: item.id, text: list.content.addLabel }
    ]
    withCopyVariants(item).forEach((itemVersion) => {
      itemVersion.listPage = list.id
      itemVersion.back = itemVersion.back || list.id
      itemVersion.next = itemVersion.next || [{ goto: list.id }]
    })
  }
}

function withCopyVariants(page) {
  return [page, ...page.copyVariants.map((variant) => variant.page)]
}

function itemsStoredBy(page, data) {
  const stored = data[page.itemSessionKey]
  return Array.isArray(stored) ? stored : []
}

function positionInList(items, raw) {
  return /^\d+$/.test(String(raw)) && Number(raw) < items.length
    ? Number(raw)
    : null
}

function listPageOf(page, journey) {
  return journey.byId.get(page.listPage)
}

function warnStalePosition(ctx, list, raw) {
  console.warn(
    `⚠ journey '${ctx.journey.id}': page '${list.id}' has no item at position '${raw}'`
  )
}

function warnListFull(ctx, list) {
  console.warn(
    `⚠ journey '${ctx.journey.id}': page '${list.id}' is at its largest number of items (${list.max}); the new item was not added`
  )
}

function listOfItemPage(page, ctx) {
  const list = listPageOf(page, ctx.journey)
  return { list, items: itemsStoredBy(list, ctx.data) }
}

function validate(page, body, { message, answers }) {
  const items = itemsStoredBy(page, answers)
  if (items.length >= page.max) {
    return { ok: true }
  }
  const value = body[page.field]
  if (value !== 'yes' && value !== 'no') {
    return { ok: false, error: message(page, 'required') }
  }
  if (value === 'no' && items.length < page.min) {
    return { ok: false, error: message(page, 'tooFew') }
  }
  return { ok: true, value }
}

function beforeValidation(page, ctx) {
  const { body } = ctx
  if (page.type === 'add-another' && body[REMOVE_KEY] !== undefined) {
    const items = itemsStoredBy(page, ctx.data)
    const position = positionInList(items, body[REMOVE_KEY])
    if (position === null) {
      warnStalePosition(ctx, page, body[REMOVE_KEY])
    } else {
      ctx.data[page.itemSessionKey] = items.filter((_, i) => i !== position)
    }
    return page.id
  }
  if (page.listPage && body[POSITION_KEY] !== undefined) {
    const { list, items } = listOfItemPage(page, ctx)
    if (positionInList(items, body[POSITION_KEY]) === null) {
      warnStalePosition(ctx, list, body[POSITION_KEY])
      return list.id
    }
  }
  return undefined
}

function loadRedirect(page, ctx) {
  const raw = ctx.query[POSITION_KEY]
  if (!page.listPage || raw === undefined) {
    return undefined
  }
  const { list, items } = listOfItemPage(page, ctx)
  if (positionInList(items, raw) === null) {
    warnStalePosition(ctx, list, raw)
    return list.id
  }
  return undefined
}

function claimWrite(page, ctx, result) {
  if (page.type === 'add-another') {
    return true
  }
  if (!page.listPage) {
    return false
  }
  const { list, items } = listOfItemPage(page, ctx)
  const position = positionInList(items, ctx.body[POSITION_KEY])
  if (position !== null) {
    ctx.data[page.sessionKey] = items.map((item, i) =>
      i === position ? result.value : item
    )
  } else if (items.length < list.max) {
    ctx.data[page.sessionKey] = [...items, result.value]
  } else {
    warnListFull(ctx, list)
  }
  return true
}

function afterWrite(page, result) {
  return page.type === 'add-another' && result.value === 'yes'
    ? page.itemPage
    : undefined
}

function content(page, ctx, { interpolate, destinationUrl }) {
  const items = itemsStoredBy(page, ctx.data)
  return {
    addAnother: {
      removeKey: REMOVE_KEY,
      rows: items.map((item, position) => ({
        position,
        summary: interpolate(page.content.summary, { item }),
        changeHref: destinationUrl(page.itemPage, `${POSITION_KEY}=${position}`)
      })),
      asksQuestion: items.length < page.max,
      question: interpolate(page.content.question, ctx.data)
    }
  }
}

function modelEntries(page, ctx) {
  if (!page.listPage) {
    return {}
  }
  const { items } = listOfItemPage(page, ctx)
  const position = positionInList(
    items,
    ctx.query[POSITION_KEY] !== undefined
      ? ctx.query[POSITION_KEY]
      : ctx.body[POSITION_KEY]
  )
  if (position === null) {
    return {}
  }
  const values = {}
  for (const field of page.content.fields) {
    values[field.name] = items[position][field.key]
  }
  return { values, itemPosition: position, itemPositionKey: POSITION_KEY }
}

function lenientValue() {
  return undefined
}

module.exports = {
  TYPE: 'add-another',
  settings,
  checkJourney,
  validate,
  beforeValidation,
  loadRedirect,
  claimWrite,
  afterWrite,
  content,
  modelEntries,
  lenientValue
}
