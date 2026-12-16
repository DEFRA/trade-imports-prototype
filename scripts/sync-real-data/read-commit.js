const { execFileSync } = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')
const {
  atStep,
  bareRepoOf,
  CACHE_ROOT,
  extractPin,
  fetchPin
} = require('../../app/lib/real-journeys/checkout')
const {
  resolveNodeRuntime
} = require('../../app/lib/real-journeys/node-runtime')

const READER = path.join(__dirname, 'stub-reader.mjs')

const subjectOf = ({ frontendKey, setId, commit }) =>
  `${frontendKey} ${setId ? `set ${setId}` : 'frontend-level data'} at ${commit}`

const readerArgumentsOf = ({ frontendKey, setId }) => [
  frontendKey,
  setId ? 'set' : 'frontend',
  ...(setId ? [setId] : [])
]

const runStubReader = ({ nodeBin, treeDir, outDir, readerArguments }) => {
  try {
    execFileSync(nodeBin, [READER, treeDir, outDir, ...readerArguments], {
      stdio: 'pipe'
    })
  } catch (error) {
    throw new Error(`The stub reader stopped: ${error.stderr}`, {
      cause: error
    })
  }
}

const filesUnder = (folder) =>
  Object.fromEntries(
    fs
      .readdirSync(folder, { withFileTypes: true, recursive: true })
      .filter((entry) => entry.isFile())
      .map((entry) => {
        const file = path.join(entry.parentPath, entry.name)
        return [
          path.relative(folder, file).split(path.sep).join('/'),
          fs.readFileSync(file, 'utf8')
        ]
      })
  )

const resolveRuntimeOf = ({
  treeDir,
  subject,
  cacheRoot = CACHE_ROOT,
  distUrl
}) =>
  atStep('node runtime', subject, () =>
    resolveNodeRuntime({
      cacheDir: cacheRoot,
      nvmrcText: fs.readFileSync(path.join(treeDir, '.nvmrc'), 'utf8'),
      distUrl
    })
  )

const readTree = async ({ runtime, treeDir, subject, readerArguments }) => {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'real-data-out-'))
  try {
    await atStep('stub reader', subject, () =>
      runStubReader({
        nodeBin: path.join(runtime.binDir, 'node'),
        treeDir,
        outDir,
        readerArguments
      })
    )
    return filesUnder(outDir)
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true })
  }
}

const readAtCommit = async ({
  frontendKey,
  cloneUrl,
  commit,
  setId,
  cacheRoot = CACHE_ROOT,
  distUrl
}) => {
  const subject = subjectOf({ frontendKey, setId, commit })
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'real-data-'))
  const treeDir = path.join(scratch, 'tree')
  try {
    const bareRepo = await atStep('fetch', subject, () =>
      fetchPin({
        bareRepo: bareRepoOf(cacheRoot, frontendKey),
        cloneUrl,
        commit
      })
    )
    await atStep('extract', subject, () =>
      extractPin({ bareRepo, pin: commit, checkoutDir: treeDir })
    )
    const runtime = await resolveRuntimeOf({
      treeDir,
      subject,
      cacheRoot,
      distUrl
    })
    return await readTree({
      runtime,
      treeDir,
      subject,
      readerArguments: readerArgumentsOf({ frontendKey, setId })
    })
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true })
  }
}

module.exports = {
  filesUnder,
  readAtCommit,
  readerArgumentsOf,
  readTree,
  resolveRuntimeOf,
  subjectOf
}
