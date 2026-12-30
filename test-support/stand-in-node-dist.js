const crypto = require('crypto')
const { execFileSync } = require('child_process')
const fs = require('fs')
const http = require('http')
const os = require('os')
const path = require('path')

const DIST_VERSION = '9.9.9'

const tarballNameOf = (version) =>
  `node-v${version}-${os.platform()}-${os.arch()}.tar.gz`

/**
 * A tarball of a Node runtime that only prints its version, laid out as
 * nodejs.org lays out a release.
 */
const fakeRuntimeTarball = ({ tempDir, version = DIST_VERSION }) => {
  const source = tempDir('runtime-source')
  const root = path.join(source, `node-v${version}`)
  fs.mkdirSync(path.join(root, 'bin'), { recursive: true })
  fs.writeFileSync(
    path.join(root, 'bin', 'node'),
    `#!/bin/sh\necho v${version}\n`,
    { mode: 0o755 }
  )
  const archive = path.join(source, 'node.tar.gz')
  execFileSync('tar', ['-czf', archive, '-C', source, `node-v${version}`])
  return fs.readFileSync(archive)
}

/**
 * Serves one runtime release over HTTP and answers 404 to every other
 * request. The server is pushed onto `servers` for the caller to close.
 */
const startNodeDist = async ({
  tarball,
  checksum,
  servers,
  version = DIST_VERSION
}) => {
  const requests = []
  const server = http.createServer((req, res) => {
    requests.push(req.url)
    if (req.url === `/v${version}/${tarballNameOf(version)}`) {
      res.end(tarball)
    } else if (req.url === `/v${version}/SHASUMS256.txt`) {
      res.end(`${checksum}  ${tarballNameOf(version)}\n`)
    } else {
      res.statusCode = 404
      res.end()
    }
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  servers.push(server)
  return { url: `http://127.0.0.1:${server.address().port}`, requests }
}

const sha256 = (buffer) =>
  crypto.createHash('sha256').update(buffer).digest('hex')

module.exports = {
  DIST_VERSION,
  fakeRuntimeTarball,
  startNodeDist,
  sha256
}
