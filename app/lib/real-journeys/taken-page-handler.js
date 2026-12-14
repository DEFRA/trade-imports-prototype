const { loadJourney } = require('../journey-engine/loader')
const { buildContext, buildModel } = require('../journey-engine/router')
const { validatePage } = require('../journey-engine/validation')
const { readForm, readErrorSummary, putBodyInMain } = require('./real-page')
const { takenPageEnvironment } = require('./taken-page-environment')
const { overlaysDirOf } = require('./overlay-pages')
const {
  notificationPagePathOf,
  notificationPathOf
} = require('./notification-path')
const { fetchReal, postReal } = require('./real-frontend-request')

const NOT_ANSWERS = ['crumb', 'concurrencyToken']

const cookieValue = (cookieHeader = '', name) =>
  cookieHeader
    .split(';')
    .map((pair) => pair.trim())
    .find((pair) => pair.startsWith(`${name}=`))
    ?.slice(name.length + 1)

const sessionEntryOf = (req, overlay, journeyId) => {
  req.session.overlayAnswers ??= {}
  req.session.overlayAnswers[overlay.id] ??= {}
  req.session.overlayAnswers[overlay.id][journeyId] ??= {
    answers: {},
    heldTarget: null
  }
  return req.session.overlayAnswers[overlay.id][journeyId]
}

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

const realControlNames = (record) =>
  (record?.fields ?? []).flatMap((field) => [field.name, ...field.controls])

const pageDataOf = ({ page, realValues, kitAnswers }) => {
  const data = { ...realValues, ...kitAnswers }
  if (page.type === 'form') {
    data[page.sessionKey] = Object.fromEntries(
      page.content.fields.map((field) => [field.key, data[field.name]])
    )
  }
  return data
}

const renderBody = ({ req, res, overlay, route, data, extra }) => {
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
  console.log(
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
    notificationPagePathOf(overlay, route.journeyId, route.page.afterSlug)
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

const serveGet = async (req, res, route, overlay) => {
  const entry = sessionEntryOf(req, overlay, route.journeyId)
  const real = await fetchReal(
    overlay,
    chromePathOf({ req, overlay, route, entry }),
    req.headers.cookie
  )
  if (real.status !== 200) {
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
    rendered: renderBody({ req, res, overlay, route, data, extra: {} })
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

const keepKitOnlyAnswers = ({ req, route, entry }) => {
  const realNames = realControlNames(route.page.record)
  for (const name of route.page.shownNames) {
    if (!realNames.includes(name) && req.body?.[name] !== undefined) {
      entry.answers[name] = req.body[name]
    }
  }
}

const placeholderNames = (route) => Object.keys(route.page.placeholders)

const serveTakenPost = async (req, res, route, overlay) => {
  const entry = sessionEntryOf(req, overlay, route.journeyId)
  const { cookie } = req.headers
  const background = await fetchReal(overlay, req.originalUrl, cookie)
  if (background.status !== 200) {
    relayRealResponse({ res, overlay, route, real: background })
    return
  }
  const form = readForm(background.text)
  keepKitOnlyAnswers({ req, route, entry })
  if (placeholderNames(route).length) {
    console.log(
      `Placeholders posted for overlay ${overlay.id}, page ${route.page.id}, notification ${route.journeyId}: ${placeholderNames(route).join(', ')}`
    )
  }
  const real = await postReal(
    overlay,
    req.originalUrl,
    cookie,
    writeThroughBody({ req, route, form, cookie })
  )
  if (real.status >= 300 && real.status < 400) {
    await saveSession(req)
    relayRealResponse({ res, overlay, route, real })
    return
  }
  const refused = readForm(real.text)
  const data = pageDataOf({
    page: route.page.page,
    realValues: realValuesOf(refused),
    kitAnswers: entry.answers
  })
  const errors = readErrorSummary(real.text)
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
      extra: errorExtraOf(route.page.shownNames, errors)
    })
  })
}

const serveNewPagePost = async (req, res, route, overlay) => {
  const entry = sessionEntryOf(req, overlay, route.journeyId)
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
  for (const name of route.page.shownNames) {
    if (req.body?.[name] !== undefined) {
      entry.answers[name] = req.body[name]
    }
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
