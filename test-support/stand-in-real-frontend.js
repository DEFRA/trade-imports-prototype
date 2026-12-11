const http = require('http')
const zlib = require('zlib')

const readBody = (req) =>
  new Promise((resolve) => {
    const chunks = []
    req.on('data', (chunk) => chunks.push(chunk))
    req.on('end', () => resolve(Buffer.concat(chunks)))
  })

const SET_COOKIES = ['first=1; Path=/; HttpOnly', 'second=2; Path=/; Secure']

const answerFor = async (req, res) => {
  if (req.url.endsWith('/echo')) {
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

/**
 * A local server standing in for one real frontend: it echoes request
 * bodies, sets cookies, redirects to / and answers gzip. Returns its port.
 */
async function startStandInRealFrontend() {
  const sockets = new Set()
  const server = http.createServer(answerFor)
  server.on('connection', (socket) => {
    sockets.add(socket)
    socket.on('close', () => sockets.delete(socket))
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return {
    port: server.address().port,
    async close() {
      for (const socket of sockets) {
        socket.destroy()
      }
      await new Promise((resolve) => server.close(resolve))
    }
  }
}

module.exports = { startStandInRealFrontend, SET_COOKIES }
