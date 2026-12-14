#!/usr/bin/env node

const path = require('path')
const { readRegistry } = require('../../app/lib/real-journeys/registry')
const { pushSync } = require('./push')
const { DATA_ROOT, checkSync, commitsRead, syncAll } = require('./sync')

const REPO_ROOT = path.join(__dirname, '..', '..')

const runCheck = async (registry) => {
  const differences = await checkSync({ registry })
  differences.forEach((file) => console.log(`${file} differs from the sync`))
  return differences.length === 0 ? 0 : 1
}

const runSync = async ({ registry, push }) => {
  await syncAll({ registry })
  if (!push) {
    return 0
  }
  const { failed } = pushSync({
    repoRoot: REPO_ROOT,
    commitsRead: commitsRead(DATA_ROOT, registry)
  })
  return failed ? 1 : 0
}

const main = async (argv) => {
  const registry = readRegistry()
  if (argv.includes('--check')) {
    return runCheck(registry)
  }
  return runSync({ registry, push: argv.includes('--push') })
}

main(process.argv.slice(2)).then(
  (exitCode) => process.exit(exitCode),
  (error) => {
    console.error('The data sync stopped', error)
    process.exit(1)
  }
)
