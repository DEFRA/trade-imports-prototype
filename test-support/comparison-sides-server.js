const http = require('http')

const DIFFERENT_ADDRESS_POSTCODE = 'BT1 1AA'
const ADDRESSES = ['1 High Street', '2 High Street']
const OVERLAY =
  '<div data-walkthrough-overlay style="position:fixed;pointer-events:none;top:0;left:0;width:400px;height:400px;background:#000"></div>'
const LARGE_BLOCK = '<div style="height:300px;background:#000"></div>'
const SMALL_BLOCK = '<div style="width:10px;height:10px;background:#000"></div>'

const page = ({ before = '', heading, body = '' }) =>
  `<!doctype html><html lang="en"><head><title>${heading}</title></head><body>${before}<main id="main-content"><h1>${heading}</h1>${body}</main></body></html>`

const continueForm = (action) =>
  `<form method="post" action="${action}"><input type="submit" value="Continue"></form>`

const pagesOf = (side) => {
  const isConverted = side === 'converted'
  const root = `/${side}`
  return {
    '/start': () =>
      page({
        heading: 'Start page',
        body: `<p>Begin here.</p>${continueForm(`${root}/text`)}`
      }),
    '/text': () =>
      page({
        heading: isConverted ? 'Where is it going to?' : 'Where is it going?',
        body: continueForm(`${root}/picture`)
      }),
    '/picture': () =>
      page({
        heading: 'A picture page',
        body: `${isConverted ? LARGE_BLOCK : ''}${continueForm(`${root}/small`)}`
      }),
    '/small': () =>
      page({
        heading: 'A small difference',
        body: `${isConverted ? SMALL_BLOCK : ''}${continueForm(`${root}/overlay`)}`
      }),
    '/overlay': () =>
      page({
        before: isConverted ? OVERLAY : '',
        heading: 'An overlay page',
        body: continueForm(`${root}/end`)
      }),
    '/end': () => page({ heading: 'The end' }),
    '/extra': () =>
      page({
        heading: 'Extra page',
        body: isConverted ? continueForm(`${root}/extra-two`) : ''
      }),
    '/extra-two': () => page({ heading: 'A page only the converted side has' }),
    '/postcode': () =>
      page({
        heading: 'Find an address',
        body: `<form method="post" action="${root}/postcode"><label for="postcode">Postcode</label><input id="postcode" name="postcode" type="text"><input type="submit" value="Continue"></form>`
      })
  }
}

const addressesPage = ({ side, postcode }) => {
  const differs =
    side === 'converted' && postcode === DIFFERENT_ADDRESS_POSTCODE
  const addresses = differs ? ['9 Low Street'] : ADDRESSES
  return page({
    heading: `Addresses for ${postcode}`,
    body: `<ul>${addresses.map((address) => `<li>${address}</li>`).join('')}</ul>`
  })
}

const postedPostcode = (request) =>
  new Promise((resolve) => {
    let body = ''
    request.on('data', (chunk) => {
      body += chunk
    })
    request.on('end', () => resolve(new URLSearchParams(body).get('postcode')))
  })

const sendHtml = (response, html) => {
  response.writeHead(200, { 'content-type': 'text/html' })
  response.end(html)
}

const redirect = (response, location) => {
  response.writeHead(303, { location })
  response.end()
}

const handle = async (request, response) => {
  const url = new URL(request.url, 'http://localhost')
  const [, side, ...rest] = url.pathname.split('/')
  const pagePath = `/${rest.join('/')}`
  if (request.method === 'POST' && pagePath === '/postcode') {
    const postcode = await postedPostcode(request)
    redirect(
      response,
      `/${side}/addresses?postcode=${encodeURIComponent(postcode)}`
    )
    return
  }
  if (request.method === 'POST') {
    redirect(response, `/${side}${pagePath}`)
    return
  }
  if (pagePath === '/addresses') {
    sendHtml(
      response,
      addressesPage({ side, postcode: url.searchParams.get('postcode') })
    )
    return
  }
  const render = pagesOf(side)[pagePath]
  if (!render) {
    response.writeHead(404)
    response.end()
    return
  }
  sendHtml(response, render())
}

/**
 * A local server for the comparison tests, answering two copies of a small
 * journey, one under /lifted and one under /converted. Each page of the
 * converted copy differs from its lifted twin in one way the comparison must
 * catch or ignore: a changed heading, a large block, a small block, an
 * element the walk hides, an extra page, or (for one postcode) a different
 * address. Answers its origin and a way to close it.
 */
async function startComparisonSidesServer() {
  const server = http.createServer(handle)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return {
    origin: `http://127.0.0.1:${server.address().port}`,
    close: () => {
      server.closeAllConnections()
      return new Promise((resolve) => server.close(resolve))
    }
  }
}

module.exports = { startComparisonSidesServer, DIFFERENT_ADDRESS_POSTCODE }
