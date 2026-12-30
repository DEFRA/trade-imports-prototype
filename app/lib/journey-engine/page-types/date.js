// From DEFRA/content-driven-prototype and DEFRA/nrf-prototypes (MIT/OGL, see LICENSES/)

const TYPE = 'date'
const COMPONENTS = ['govukDateInput', 'mojDatePicker']
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const SLASHED_DATE = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/

function isRealIsoDate(text) {
  if (!ISO_DATE.test(text)) {
    return false
  }
  const date = new Date(`${text}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text)
}

function boundAsWritten(bound) {
  return bound instanceof Date ? bound.toISOString().slice(0, 10) : bound
}

function resolveBound(bound, now) {
  return bound === 'today'
    ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(
        now
      )
    : bound
}

function toIsoDate({ day, month, year }) {
  const text = `${year.padStart(4, '0')}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
  return /^\d{1,2}$/.test(day) &&
    /^\d{1,2}$/.test(month) &&
    /^\d{4}$/.test(year) &&
    isRealIsoDate(text)
    ? text
    : null
}

function postedParts(page, body) {
  if (page.component === 'mojDatePicker') {
    const slashed = SLASHED_DATE.exec(String(body[page.field] || '').trim())
    return slashed
      ? { day: slashed[1], month: slashed[2], year: slashed[3] }
      : { day: String(body[page.field] || '').trim(), month: '', year: '' }
  }
  const part = (name) => String(body[`${page.field}-${name}`] || '').trim()
  return { day: part('day'), month: part('month'), year: part('year') }
}

function partsOfIsoDate(iso) {
  if (!isRealIsoDate(String(iso))) {
    return { day: '', month: '', year: '' }
  }
  const [year, month, day] = String(iso).split('-')
  return { day: String(Number(day)), month: String(Number(month)), year }
}

function asSlashed(iso) {
  const { day, month, year } = partsOfIsoDate(iso)
  return day ? `${day}/${month}/${year}` : ''
}

function settings({ entry, frontmatter, where, problems }) {
  const component = entry.component || frontmatter.component || COMPONENTS[0]
  if (!COMPONENTS.includes(component)) {
    problems.push(
      `${where}: unknown component '${component}' (expected one of ${COMPONENTS.join(', ')})`
    )
  }
  const bounds = {}
  for (const name of ['earliest', 'latest']) {
    const bound = boundAsWritten(
      entry[name] !== undefined ? entry[name] : frontmatter[name]
    )
    if (bound !== undefined && bound !== 'today' && !isRealIsoDate(bound)) {
      problems.push(
        `${where}: '${name}' should be a date written YYYY-MM-DD, or 'today' (not '${bound}')`
      )
    }
    bounds[name] = bound
  }
  if (
    isRealIsoDate(String(bounds.earliest)) &&
    isRealIsoDate(String(bounds.latest)) &&
    bounds.earliest > bounds.latest
  ) {
    problems.push(`${where}: 'earliest' is after 'latest'`)
  }
  return { page: { component, ...bounds } }
}

function validate(page, body, { message, now = new Date() }) {
  const parts = postedParts(page, body)
  const refuse = (key) => ({ ok: false, error: message(page, key) })
  if (!parts.day && !parts.month && !parts.year) {
    return refuse('required')
  }
  const value = toIsoDate(parts)
  if (!value) {
    return refuse('invalid')
  }
  if (page.earliest && value < resolveBound(page.earliest, now)) {
    return refuse('before')
  }
  if (page.latest && value > resolveBound(page.latest, now)) {
    return refuse('after')
  }
  return { ok: true, value }
}

function lenientValue(page, body, sample) {
  return toIsoDate(postedParts(page, body)) || sample
}

function content(page, ctx) {
  const posted = Object.keys(ctx.body || {}).some((name) =>
    name.startsWith(page.field)
  )
  const parts = posted
    ? postedParts(page, ctx.body)
    : partsOfIsoDate(ctx.data[page.sessionKey])
  const now = new Date()
  const bound = (name) =>
    page[name] ? asSlashed(resolveBound(page[name], now)) : undefined
  return {
    date: {
      component: page.component,
      parts,
      text: `${parts.day}${parts.month ? `/${parts.month}/${parts.year}` : ''}`,
      earliest: bound('earliest'),
      latest: bound('latest')
    }
  }
}

function modelEntries(page) {
  return page.type === TYPE && page.component === 'govukDateInput'
    ? { errorHref: `${page.field}-day` }
    : {}
}

module.exports = {
  TYPE,
  settings,
  validate,
  lenientValue,
  content,
  modelEntries
}
