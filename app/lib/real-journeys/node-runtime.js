const crypto = require('crypto')
const { execFileSync } = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')

const NODE_DIST_URL = 'https://nodejs.org/dist'

const versionNamedBy = (nvmrcText) => nvmrcText.trim().replace(/^v/, '')

const runtimeDirOf = (cacheDir, version) =>
  path.join(cacheDir, 'node', `v${version}`)

const reportedVersion = (runtimeDir) =>
  execFileSync(path.join(runtimeDir, 'bin', 'node'), ['--version'], {
    encoding: 'utf8'
  })
    .trim()
    .replace(/^v/, '')

const tarballName = (version) =>
  `node-v${version}-${os.platform()}-${os.arch()}.tar.gz`

const download = async (url) => {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`${url} answered ${response.status}`)
  }
  return Buffer.from(await response.arrayBuffer())
}

const expectedChecksum = (shasums, name) => {
  const line = shasums.split('\n').find((entry) => entry.endsWith(`  ${name}`))
  if (!line) {
    throw new Error(`SHASUMS256.txt has no entry for ${name}`)
  }
  return line.split(/\s+/)[0]
}

const extract = (tarball, destination) => {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'node-runtime-'))
  try {
    const archive = path.join(scratch, 'node.tar.gz')
    fs.writeFileSync(archive, tarball)
    fs.mkdirSync(destination, { recursive: true })
    execFileSync('tar', [
      '-xzf',
      archive,
      '-C',
      destination,
      '--strip-components',
      '1'
    ])
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true })
  }
}

const downloadRuntime = async ({ version, runtimeDir, distUrl }) => {
  const name = tarballName(version)
  const baseUrl = `${distUrl}/v${version}`
  const tarball = await download(`${baseUrl}/${name}`)
  const shasums = (await download(`${baseUrl}/SHASUMS256.txt`)).toString()
  const actual = crypto.createHash('sha256').update(tarball).digest('hex')
  if (actual !== expectedChecksum(shasums, name)) {
    throw new Error(`The checksum of ${baseUrl}/${name} does not match`)
  }
  extract(tarball, runtimeDir)
  console.log(`Downloaded Node ${version} from ${baseUrl}/${name}`)
}

const refuseWrongVersion = (runtimeDir, version) => {
  const reported = reportedVersion(runtimeDir)
  if (reported !== version) {
    throw new Error(
      `The runtime at ${runtimeDir} reports Node ${reported}, but .nvmrc names ${version}`
    )
  }
}

const refuseVersionOtherThanImage = (version) => {
  const imageVersion = process.env.IMAGE_FRONTEND_NODE_VERSION
  if (imageVersion && imageVersion !== version) {
    throw new Error(
      `.nvmrc names Node ${version}, but the image carries Node ${imageVersion}: change the Dockerfile's FRONTEND_NODE_VERSION ARG`
    )
  }
}

const resolveNodeRuntime = async ({
  cacheDir,
  nvmrcText,
  distUrl = NODE_DIST_URL
}) => {
  const version = versionNamedBy(nvmrcText)
  refuseVersionOtherThanImage(version)
  const runtimeDir = runtimeDirOf(cacheDir, version)
  if (!fs.existsSync(path.join(runtimeDir, 'bin', 'node'))) {
    try {
      await downloadRuntime({ version, runtimeDir, distUrl })
    } catch (error) {
      fs.rmSync(runtimeDir, { recursive: true, force: true })
      throw error
    }
  }
  refuseWrongVersion(runtimeDir, version)
  return { version, runtimeDir, binDir: path.join(runtimeDir, 'bin') }
}

module.exports = { resolveNodeRuntime, runtimeDirOf, versionNamedBy }
