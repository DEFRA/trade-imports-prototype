#!/usr/bin/env node

const fs = require('fs')
const path = require('path')
const {
  readerArgumentsOf,
  readTree,
  resolveRuntimeOf,
  subjectOf
} = require('./read-commit')
const { writeAssets } = require('./stylesheet')

const DATA_FOLDER = 'data'
const ASSETS_FOLDER = 'assets'
const USAGE =
  'Usage: snapshot-read.js <treeDir> <outDir> <frontendKey> <setId> <commit>'

const refuseFilesWrittenByBothScopes = ({
  frontendFiles,
  setFiles,
  subject: { frontendKey, setId, commit }
}) => {
  const [clash] = Object.keys(setFiles).filter((file) => file in frontendFiles)
  if (clash) {
    throw new Error(
      `${frontendKey} frontend-level data and set ${setId} data both write ${clash} at ${commit}.`
    )
  }
}

const writeDataFiles = ({ dataDir, files }) => {
  fs.mkdirSync(dataDir, { recursive: true })
  Object.entries(files).forEach(([file, text]) => {
    const target = path.join(dataDir, file)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, text)
  })
}

const readSnapshotData = async ({
  treeDir,
  outDir,
  frontendKey,
  setId,
  commit,
  cacheRoot
}) => {
  const runtime = await resolveRuntimeOf({
    treeDir,
    subject: subjectOf({ frontendKey, setId, commit }),
    cacheRoot
  })
  const frontendFiles = await readTree({
    runtime,
    treeDir,
    subject: subjectOf({ frontendKey, commit }),
    readerArguments: readerArgumentsOf({ frontendKey })
  })
  const setFiles = await readTree({
    runtime,
    treeDir,
    subject: subjectOf({ frontendKey, setId, commit }),
    readerArguments: readerArgumentsOf({ frontendKey, setId })
  })
  refuseFilesWrittenByBothScopes({
    frontendFiles,
    setFiles,
    subject: { frontendKey, setId, commit }
  })
  writeDataFiles({
    dataDir: path.join(outDir, DATA_FOLDER),
    files: { ...frontendFiles, ...setFiles }
  })
  writeAssets({
    treeDir,
    assetsDir: path.join(outDir, ASSETS_FOLDER),
    journey: setId
  })
}

const main = async ([treeDir, outDir, frontendKey, setId, commit]) => {
  if (![treeDir, outDir, frontendKey, setId, commit].every(Boolean)) {
    console.error(USAGE)
    return 1
  }
  try {
    await readSnapshotData({ treeDir, outDir, frontendKey, setId, commit })
    return 0
  } catch (error) {
    console.error(
      `Snapshot read failed for ${frontendKey} set ${setId} at ${commit}`,
      error
    )
    return 1
  }
}

if (require.main === module) {
  main(process.argv.slice(2)).then((exitCode) => process.exit(exitCode))
}

module.exports = {
  main,
  readSnapshotData,
  refuseFilesWrittenByBothScopes
}
