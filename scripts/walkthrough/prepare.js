const { execFileSync } = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { SITE_DIR } = require('../../app/lib/walkthroughs/site')

const REPOSITORY = 'DEFRA/trade-imports-prototype'
const RELEASE_TAG = 'walkthroughs'
const ASSET_NAME = 'walkthroughs-site.tgz'

const assetUrlOf = ({
  repository = REPOSITORY,
  tag = RELEASE_TAG,
  asset = ASSET_NAME
} = {}) => `https://github.com/${repository}/releases/download/${tag}/${asset}`

const extractArchive = (archiveFile, siteDir) => {
  fs.mkdirSync(siteDir, { recursive: true })
  execFileSync('tar', ['-xzf', archiveFile, '-C', siteDir])
}

const prepareSite = async ({
  fetchAsset = fetch,
  extract = extractArchive,
  siteDir = SITE_DIR,
  url = assetUrlOf(),
  skip = false
} = {}) => {
  if (skip) {
    console.info('Walkthroughs site left out of this build.')
    return { prepared: false, reason: 'left out' }
  }
  let response
  try {
    response = await fetchAsset(url)
  } catch (error) {
    console.warn(
      'Walkthroughs site not prepared from release',
      RELEASE_TAG,
      error
    )
    return { prepared: false, reason: 'fetch failed' }
  }
  if (!response.ok) {
    console.warn(
      `No walkthroughs site at ${url} (status ${response.status}), so /walkthroughs will say there is none.`
    )
    return { prepared: false, reason: `status ${response.status}` }
  }
  const workFolder = fs.mkdtempSync(path.join(os.tmpdir(), 'walkthroughs-'))
  try {
    const archiveFile = path.join(workFolder, ASSET_NAME)
    fs.writeFileSync(archiveFile, Buffer.from(await response.arrayBuffer()))
    fs.rmSync(siteDir, { recursive: true, force: true })
    extract(archiveFile, siteDir)
    return { prepared: true, reason: null }
  } finally {
    fs.rmSync(workFolder, { recursive: true, force: true })
  }
}

module.exports = { ASSET_NAME, RELEASE_TAG, assetUrlOf, prepareSite }
