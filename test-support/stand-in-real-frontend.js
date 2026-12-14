const http = require('http')
const zlib = require('zlib')

const readBody = (req) =>
  new Promise((resolve) => {
    const chunks = []
    req.on('data', (chunk) => chunks.push(chunk))
    req.on('end', () => resolve(Buffer.concat(chunks)))
  })

const SET_COOKIES = ['first=1; Path=/; HttpOnly', 'second=2; Path=/; Secure']

const JOURNEY_PAGE =
  /^\/high-risk-plants\/notifications\/([^/]+)\/(?:arrival-(?:status|details)|notification-view)/
const DASHBOARD_OR_HUB = /^\/high-risk-plants(?:\/notifications\/[^/]+)?$/
const NOTIFICATION_PATH = '/high-risk-plants/notifications/n1'
const NEXT_PAGE_PATH = `${NOTIFICATION_PATH}/arrival-details`
const EMPTY_ANSWER_MESSAGE = 'Select whether the consignment has arrived'

const journeyPageHtml = ({ token, answer, refused }) => `<!DOCTYPE html>
<html lang="en"><head><title>${refused ? 'Error: ' : ''}Has it arrived? - Notification - GOV.UK</title>
<link rel="stylesheet" href="/public/stylesheets/real.css"><script src="/public/javascripts/real.js"></script></head>
<body><header class="govuk-header">Real header</header>
<div class="govuk-phase-banner">Real phase banner</div>
<a class="govuk-back-link" href="/high-risk-plants/notifications/n1/commodity-type">Back</a>
<main class="govuk-main-wrapper" id="main-content">
${refused ? `<div class="govuk-error-summary"><ul class="govuk-error-summary__list"><li><a href="#arrivalStatus">${EMPTY_ANSWER_MESSAGE}</a></li></ul></div>` : ''}
<form method="post" novalidate>
<input type="hidden" name="crumb" value="abc">
<input type="hidden" name="concurrencyToken" value="${token}">
<div class="govuk-form-group"><fieldset class="govuk-fieldset"><legend class="govuk-fieldset__legend">Has it arrived?</legend>
<div class="govuk-radios">
<div class="govuk-radios__item"><input class="govuk-radios__input" id="arrivalStatus" name="arrivalStatus" type="radio" value="already-arrived"${answer === 'already-arrived' ? ' checked' : ''}><label class="govuk-label govuk-radios__label" for="arrivalStatus">Yes</label></div>
<div class="govuk-radios__item"><input class="govuk-radios__input" id="arrivalStatus-2" name="arrivalStatus" type="radio" value="not-yet-arrived"${answer === 'not-yet-arrived' ? ' checked' : ''}><label class="govuk-label govuk-radios__label" for="arrivalStatus-2">No</label></div>
</div></fieldset></div>
<button class="govuk-button" name="action" value="continue">Save and continue</button>
</form></main>
<footer class="govuk-footer">Real footer</footer></body></html>`

const createJourneyPage = () => {
  const state = {
    token: 0,
    answer: undefined,
    posts: [],
    gets: [],
    redirectGetsTo: undefined,
    failPostsWith: undefined,
    refusalStatus: 400,
    viewModel: undefined,
    viewModelBody: undefined
  }
  const serve = async (req, res) => {
    if (req.method === 'POST') {
      const body = new URLSearchParams((await readBody(req)).toString())
      state.posts.push({
        cookie: req.headers.cookie,
        url: req.url,
        fields: [...body.entries()]
      })
      if (state.failPostsWith) {
        res.writeHead(state.failPostsWith, { 'content-type': 'text/html' })
        res.end('<html><body>The real service failed</body></html>')
        return
      }
      const answer = body.get('arrivalStatus')
      if (!answer) {
        res.writeHead(state.refusalStatus, { 'content-type': 'text/html' })
        res.end(
          journeyPageHtml({
            token: state.token,
            answer: undefined,
            refused: true
          })
        )
        return
      }
      state.answer = answer
      res.writeHead(302, {
        location: NEXT_PAGE_PATH,
        'set-cookie': 'seen=1; Path=/'
      })
      res.end()
      return
    }
    if (state.redirectGetsTo) {
      res.writeHead(302, { location: state.redirectGetsTo })
      res.end()
      return
    }
    state.token += 1
    state.gets.push(req.url)
    res.writeHead(200, {
      'content-type': 'text/html',
      'set-cookie': 'crumb=abc; Path=/'
    })
    res.end(journeyPageHtml({ token: state.token, answer: state.answer }))
  }
  return { state, serve }
}

const answerFor = (journeyPage) => async (req, res) => {
  if (
    req.method === 'GET' &&
    req.headers['x-prototype-view-model'] === '1' &&
    (journeyPage.state.viewModel || journeyPage.state.viewModelBody)
  ) {
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(
      journeyPage.state.viewModelBody ??
        JSON.stringify(journeyPage.state.viewModel)
    )
  } else if (JOURNEY_PAGE.test(req.url) || DASHBOARD_OR_HUB.test(req.url)) {
    await journeyPage.serve(req, res)
  } else if (req.url.endsWith('/echo')) {
    const body = await readBody(req)
    res.setHeader('content-type', 'application/json')
    res.end(
      JSON.stringify({
        method: req.method,
        url: req.url,
        contentType: req.headers['content-type'],
        body: body.toString('base64')
      })
    )
  } else if (req.url.endsWith('/which')) {
    res.end(`answered by stand-in on port ${req.socket.localPort}`)
  } else if (req.url.endsWith('/guarded')) {
    res.writeHead(302, { location: `${NOTIFICATION_PATH}/commodity-type` })
    res.end()
  } else if (req.url.endsWith('/commodities')) {
    res.writeHead(302, { location: `${NOTIFICATION_PATH}/commodities/details` })
    res.end()
  } else if (req.url.endsWith('/entry-guarded')) {
    res.writeHead(302, { location: '/high-risk-plants' })
    res.end()
  } else if (req.url.endsWith('/cookies')) {
    res.writeHead(200, { 'set-cookie': SET_COOKIES })
    res.end('cookies')
  } else if (req.url === '/auth/stub-sign-in' || req.url === '/auth/sign-out') {
    res.writeHead(302, { location: '/' })
    res.end()
  } else if (req.url.endsWith('/gzip')) {
    res.writeHead(200, {
      'content-encoding': 'gzip',
      'content-type': 'text/plain'
    })
    res.end(zlib.gzipSync('compressed answer'))
  } else {
    res.end('stand-in real frontend')
  }
}

async function startStandInRealFrontend() {
  const sockets = new Set()
  const journeyPage = createJourneyPage()
  const server = http.createServer(answerFor(journeyPage))
  server.on('connection', (socket) => {
    sockets.add(socket)
    socket.on('close', () => sockets.delete(socket))
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return {
    port: server.address().port,
    journeyPage: journeyPage.state,
    async close() {
      for (const socket of sockets) {
        socket.destroy()
      }
      await new Promise((resolve) => server.close(resolve))
    }
  }
}

module.exports = {
  startStandInRealFrontend,
  SET_COOKIES,
  NEXT_PAGE_PATH,
  EMPTY_ANSWER_MESSAGE
}
