const fs = require('fs')
const os = require('os')
const path = require('path')
const {
  fetchPin,
  extractPin,
  atStep,
  READY_MARKER
} = require('../real-journeys/checkout')

const POSTCODE_FOLDER_IN_HEROKU = 'app/data/generated/postcode-addresses'
const FETCHED_FOLDER = 'app/lib/heroku/lifted/data/generated/postcode-addresses'
const FETCHED_DIR = path.join(__dirname, '..', '..', '..', FETCHED_FOLDER)

const isReadyAt = (targetDir, commit) => {
  const marker = path.join(targetDir, READY_MARKER)
  return (
    fs.existsSync(marker) && fs.readFileSync(marker, 'utf8').trim() === commit
  )
}

const prepareHerokuPostcodeData = async ({
  record,
  targetDir = FETCHED_DIR,
  workRoot = os.tmpdir()
}) => {
  if (isReadyAt(targetDir, record.commit)) {
    return
  }
  const subject = `Heroku postcode data (${record.repository} at ${record.commit})`
  const workDir = fs.mkdtempSync(path.join(workRoot, 'heroku-postcodes-'))
  try {
    const bareRepo = await atStep('fetch', subject, () =>
      fetchPin({
        bareRepo: path.join(workDir, 'heroku.git'),
        cloneUrl: record.repository,
        commit: record.commit
      })
    )
    fs.rmSync(targetDir, { recursive: true, force: true })
    await atStep('extract', subject, () =>
      extractPin({
        bareRepo,
        pin: record.commit,
        checkoutDir: targetDir,
        pathInPin: POSTCODE_FOLDER_IN_HEROKU
      })
    )
    fs.writeFileSync(path.join(targetDir, READY_MARKER), `${record.commit}\n`)
  } finally {
    fs.rmSync(workDir, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 100
    })
  }
}

module.exports = {
  prepareHerokuPostcodeData,
  POSTCODE_FOLDER_IN_HEROKU,
  FETCHED_FOLDER
}
