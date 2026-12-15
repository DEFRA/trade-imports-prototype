const { loadJourney } = require('../journey-engine/loader')
const { buildContext, buildModel } = require('../journey-engine/router')
const { validatePage } = require('../journey-engine/validation')
const { readForm, readErrorSummary, putBodyInMain } = require('./real-page')
const { takenPageEnvironment } = require('./taken-page-environment')
const { overlaysDirOf, kitOnlyNamesOf, ownPagesOf } = require('./overlay-pages')
const { redirectAfterNewPage } = require('./new-page-redirect')
const {
  notificationPagePathOf,
  notificationPathOf
} = require('./notification-path')
const {
  fetchReal,
  postReal,
  isRedirectStatus
} = require('./real-frontend-request')
const { recordEvent, recordResponse } = require('./ledger')
const { mirrorAcceptedAnswers, NOT_ANSWERS } = require('./answers-mirror')
const { liveDataOf } = require('./live-data')
const { isLiveDataPage, readRegistry } = require('./registry')

const cookieValue = (cookieHeader = '', name) =>
  cookieHeader
    .split(';')
    .map((pair) => pair.trim())
    .find((pair) => pair.startsWith(`${name}=`))
    ?.slice(name.length + 1)

const emptyEntry = () => ({ answers: {}, mirror: {}, heldTarget: null })

const sessionEntryOf = (req, overlay, journeyId) => {
  req.session.overlayAnswers ??= {}
  req.session.overlayAnswers[overlay.id] ??= {}
  req.session.overlayAnswers[overlay.id][journeyId] ??= emptyEntry()
  return req.session.overlayAnswers[overlay.id][journeyId]
}

const entryOfRoute = (req, overlay, route) =>
  route.journeyId ? sessionEntryOf(req, overlay, route.journeyId) : emptyEntry()

const isTakenLiveDataPage = (overlay, route) =>
  route.via === 'taken-page' &&
  isLiveDataPage(readRegistry(), overlay.frontend, overlay.set, route.page.id)

const liveDataFor = ({ req, overlay, route, entry, path }) =>
  isTakenLiveDataPage(overlay, route)
    ? liveDataOf({ req, overlay, route, entry, path })
    : undefined

const saveSession = (req) =>
  new Promise((resolve, reject) => {
    req.session.save((error) => (error ? reject(error) : resolve()))
  })

const realValuesOf = (form) => {
  const values = {}
  for (const field of form.fields) {
    if (field.kind === 'radios' || field.kind === 'select') {
      values[field.name] = field.options.find(({ checked }) => checked)?.value
    } else if (field.kind === 'checkboxes') {
      values[field.name] = field.options
        .filter(({ checked }) => checked)
        .map(({ value }) => value)
    } else if (field.kind === 'date-parts') {
      Object.assign(values, field.values)
    } else {
      values[field.name] = field.value
    }
  }
  return values
}

const pageDataOf = ({ page, realValues, kitAnswers }) => {
  const data = { ...realValues, ...kitAnswers }
  if (page.type === 'form') {
    data[page.sessionKey] = Object.fromEntries(
      page.content.fields.map((field) => [field.key, data[field.name]])
    )
  }
  return data
}

const renderBody = ({ req, res, overlay, route, data, extra, liveData }) => {
  const overlaysDir = overlaysDirOf(overlay)
  const journey = loadJourney(overlay.id, { contentDir: overlaysDir })
  const { page } = route.page
  const context = buildContext(
    {
      session: { data },
      query: req.query,
      body: req.body ?? {},
      method: req.method
    },
    res,
    journey,
    page
  )
  const model = buildModel(context, extra)
  model.page = { ...model.page, path: req.originalUrl }
  model.liveData = liveData
  return {
    title: model.content.title,
    bodyHtml: takenPageEnvironment({ overlay, overlaysDir }).render(
      `${page.template}.html`,
      model
    )
  }
}

const relayCookies = (res, setCookies) => {
  if (setCookies.length) {
    res.append('Set-Cookie', setCookies)
  }
}

const relayRealResponse = ({ res, overlay, route, real }) => {
  const log = real.status >= 400 ? console.warn : console.log
  log(
    `Overlay ${overlay.id}, page ${route.page.id}, notification ${route.journeyId}: real ${real.status} relayed${real.location ? ` to ${real.location}` : ''}`
  )
  relayCookies(res, real.setCookies)
  if (real.location) {
    res.set('Location', real.location)
  }
  res.status(real.status).send(real.text)
}

const chromePathOf = ({ req, overlay, route, entry }) => {
  if (route.via === 'taken-page') {
    return req.originalUrl
  }
  return (
    entry.heldTarget ??
    notificationPagePathOf(
      overlay,
      route.journeyId,
      route.page.headRealPage.slug
    )
  )
}

const respondWithBody = ({ res, real, rendered, status = 200 }) => {
  relayCookies(res, real.setCookies)
  res.status(status).type('html').send(putBodyInMain(real.text, rendered))
}

const errorExtraOf = (shownNames, errors) => {
  const ownMessage = errors.find(({ field }) =>
    shownNames.includes(field)
  )?.message
  return {
    errors: errors.map(({ field, message }) => ({ field, message })),
    error: ownMessage ?? errors[0]?.message
  }
}

const recordRealGetOfTakenPage = ({ req, overlay, route, real }) => {
  if (route.via === 'taken-page') {
    recordResponse({
      overlay,
      method: 'GET',
      path: req.path,
      status: real.status,
      location: real.location
    })
  }
}

const recordAnswerNames = ({ overlay, route, kind, names }) => {
  if (names.length > 0) {
    recordEvent(overlay, {
      kind,
      page: route.page.id,
      detail: [...names].sort().join(', '),
      fields: [...names].sort(),
      journeyId: route.journeyId
    })
  }
}

const serveGet = async (req, res, route, overlay) => {
  const entry = entryOfRoute(req, overlay, route)
  const path = chromePathOf({ req, overlay, route, entry })
  const real = await fetchReal(overlay, path, req.headers.cookie)
  if (real.status !== 200) {
    recordRealGetOfTakenPage({ req, overlay, route, real })
    relayRealResponse({ res, overlay, route, real })
    return
  }
  const realValues =
    route.via === 'taken-page' ? realValuesOf(readForm(real.text)) : {}
  const data = pageDataOf({
    page: route.page.page,
    realValues,
    kitAnswers: entry.answers
  })
  respondWithBody({
    res,
    real,
    rendered: renderBody({
      req,
      res,
      overlay,
      route,
      data,
      extra: {},
      liveData: await liveDataFor({ req, overlay, route, entry, path })
    })
  })
}

const appendAll = (params, name, value) => {
  for (const each of [].concat(value)) {
    params.append(name, each)
  }
}

const writeThroughBody = ({ req, route, form, cookie }) => {
  const posted = req.body ?? {}
  const params = new URLSearchParams()
  params.append('crumb', cookieValue(cookie, 'crumb') ?? '')
  if (typeof form.concurrencyToken === 'string') {
    params.append('concurrencyToken', form.concurrencyToken)
  }
  for (const { name, value } of form.hiddenFields) {
    if (!NOT_ANSWERS.includes(name) && posted[name] === undefined) {
      params.append(name, value)
    }
  }
  const realNames = form.fields.flatMap((field) => field.controls)
  for (const name of realNames) {
    if (posted[name] !== undefined) {
      appendAll(params, name, posted[name])
    }
  }
  for (const [name, value] of Object.entries(route.page.placeholders)) {
    appendAll(params, name, value)
  }
  const pressed = form.submitControls.find(
    ({ name }) => name && posted[name] !== undefined
  )
  if (pressed) {
    params.append(pressed.name, pressed.value ?? '')
  }
  return params.toString()
}
const keepPostedAnswers = ({ overlay, route, entry, body = {}, names }) => {
  const postedNames = names.filter((name) => body[name] !== undefined)
  Object.assign(
    entry.answers,
    Object.fromEntries(postedNames.map((name) => [name, body[name]]))
  )
  recordAnswerNames({
    overlay,
    route,
    kind: 'kit-only-answer',
    names: postedNames
  })
}

const placeholderNames = (route) => Object.keys(route.page.placeholders)

const keepAndRecordPostedAnswers = ({ req, overlay, route, entry }) => {
  keepPostedAnswers({
    overlay,
    route,
    entry,
    body: req.body,
    names: kitOnlyNamesOf(route.page)
  })
  recordAnswerNames({
    overlay,
    route,
    kind: 'placeholder',
    names: placeholderNames(route)
  })
}

const recordRefusedAnswer = ({ overlay, route, errors, status }) => {
  recordEvent(
    overlay,
    {
      kind: 'refused-answer',
      page: route.page.id,
      detail: errors
        .map(({ field, message }) => `${field ?? 'page'}: ${message}`)
        .join('; '),
      journeyId: route.journeyId
    },
    { status }
  )
}

const isRefusedByRealService = ({ status }, errors) =>
  status >= 400 && status < 500 && errors.length > 0

const serveTakenPost = async (req, res, route, overlay) => {
  const entry = entryOfRoute(req, overlay, route)
  const { cookie } = req.headers
  const background = await fetchReal(overlay, req.originalUrl, cookie)
  if (background.status !== 200) {
    recordRealGetOfTakenPage({ req, overlay, route, real: background })
    relayRealResponse({ res, overlay, route, real: background })
    return
  }
  const form = readForm(background.text)
  keepAndRecordPostedAnswers({ req, overlay, route, entry })
  const real = await postReal(
    overlay,
    req.originalUrl,
    cookie,
    writeThroughBody({ req, route, form, cookie })
  )
  if (isRedirectStatus(real.status)) {
    if (route.journeyId) {
      mirrorAcceptedAnswers({
        entry,
        body: req.body,
        names: form.fields.flatMap((field) => field.controls),
        submitControlNames: form.submitControls.map(({ name }) => name)
      })
    } else {
      console.log(
        `Overlay ${overlay.id}, page ${route.page.id}: the real service accepted a post with no notification, so no answers were mirrored`
      )
    }
    await saveSession(req)
    relayRealResponse({ res, overlay, route, real })
    return
  }
  const errors = readErrorSummary(real.text)
  if (!isRefusedByRealService(real, errors)) {
    relayRealResponse({ res, overlay, route, real })
    return
  }
  const data = pageDataOf({
    page: route.page.page,
    realValues: realValuesOf(readForm(real.text)),
    kitAnswers: entry.answers
  })
  recordRefusedAnswer({ overlay, route, errors, status: real.status })
  await saveSession(req)
  respondWithBody({
    res,
    real,
    status: real.status,
    rendered: renderBody({
      req,
      res,
      overlay,
      route,
      data,
      extra: errorExtraOf(route.page.shownNames, errors),
      liveData: await liveDataFor({
        req,
        overlay,
        route,
        entry,
        path: req.originalUrl
      })
    })
  })
}

const serveNewPagePost = async (req, res, route, overlay) => {
  const entry = entryOfRoute(req, overlay, route)
  const { page } = route.page
  const result = validatePage(page, req.body ?? {})
  if (!result.ok) {
    const real = await fetchReal(
      overlay,
      chromePathOf({ req, overlay, route, entry }),
      req.headers.cookie
    )
    respondWithBody({
      res,
      real,
      status: 400,
      rendered: renderBody({
        req,
        res,
        overlay,
        route,
        data: pageDataOf({ page, realValues: {}, kitAnswers: entry.answers }),
        extra: { error: result.error, errors: result.errors }
      })
    })
    return
  }
  keepPostedAnswers({
    overlay,
    route,
    entry,
    body: req.body,
    names: route.page.shownNames
  })
  const next = redirectAfterNewPage({
    overlay,
    added: ownPagesOf(overlay).added,
    newPage: route.page,
    journeyId: route.journeyId
  })
  if (next) {
    await saveSession(req)
    console.log(
      `Overlay ${overlay.id}: new page ${route.page.id} sent notification ${route.journeyId} on to new page ${next.following.id}`
    )
    res.redirect(303, next.location)
    return
  }
  const target = entry.heldTarget
  entry.heldTarget = null
  await saveSession(req)
  if (target) {
    console.log(
      `Overlay ${overlay.id}: new page ${route.page.id} sent notification ${route.journeyId} on to ${target}`
    )
    res.redirect(303, target)
    return
  }
  const overview = notificationPathOf(overlay, route.journeyId)
  console.warn(
    `Overlay ${overlay.id}: new page ${route.page.id} found no held target for notification ${route.journeyId}, so it sent the participant to ${overview}`
  )
  res.redirect(303, overview)
}

const serveOwnPage = async (req, res, route, overlay) => {
  try {
    if (req.method === 'GET') {
      await serveGet(req, res, route, overlay)
    } else if (route.via === 'taken-page') {
      await serveTakenPost(req, res, route, overlay)
    } else {
      await serveNewPagePost(req, res, route, overlay)
    }
  } catch (error) {
    console.warn(
      `Overlay ${overlay.id} could not serve ${req.path} from its own page ${route.page.id}`,
      error
    )
    if (!res.headersSent) {
      res
        .status(502)
        .type('text/plain')
        .send(`The real ${overlay.id} journey is not answering`)
    }
  }
}

module.exports = { serveOwnPage, sessionEntryOf }
