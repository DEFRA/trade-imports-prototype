const closeServer = (server) => new Promise((done) => server.close(done))

async function cleanUp({ removeAll, servers }) {
  removeAll()
  await Promise.all(servers.splice(0).map(closeServer))
}

module.exports = { cleanUp }
