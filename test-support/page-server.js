const http = require('http')

const HEAD_PAGE = '<!doctype html><title>Page</title><h1>Page</h1>'

function bigCookies() {
  return Array.from(
    { length: 6 },
    (_, index) => `big${index}=${'a'.repeat(3000)}; Path=/`
  )
}

function holdsConnectionOpen(res) {
  res.writeHead(200, { 'content-type': 'text/event-stream' })
  res.write(':\n\n')
}

function pageThatKeepsAConnectionOpen() {
  return `${HEAD_PAGE}<script>fetch('/stream')</script>`
}

/**
 * A local server for one test: every path answers a small page that sets
 * large cookies and keeps a connection to /stream open, as a page with
 * live updates does.
 */
async function startPageServer() {
  const sockets = new Set()
  const server = http.createServer((req, res) => {
    if (req.url === '/stream') {
      holdsConnectionOpen(res)
      return
    }
    res.writeHead(200, {
      'content-type': 'text/html',
      'set-cookie': bigCookies()
    })
    res.end(pageThatKeepsAConnectionOpen())
  })
  server.on('connection', (socket) => {
    sockets.add(socket)
    socket.on('close', () => sockets.delete(socket))
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    async close() {
      for (const socket of sockets) {
        socket.destroy()
      }
      await new Promise((resolve) => server.close(resolve))
    }
  }
}

module.exports = { startPageServer }
