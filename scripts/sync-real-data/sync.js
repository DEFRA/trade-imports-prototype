const fs = require('fs')
const path = require('path')
const { headOf } = require('../../app/lib/real-journeys/git-remote')
const {
  chooseOverlayPin
} = require('../../app/lib/real-journeys/overlay-command')
const {
  frontendOf,
  keptExampleNotificationOf
} = require('../../app/lib/real-journeys/registry')
const { filesUnder, readAtCommit } = require('./read-commit')

const DATA_ROOT = path.join(__dirname, '..', '..', 'app', 'data')
const RECORD_FILE = 'record.json'
const EXAMPLE_NOTIFICATION = 'happy-path.json'

const frontendDirOf = (outRoot, frontendKey) => path.join(outRoot, frontendKey)

const readRecord = (outRoot, frontendKey) => {
  const file = path.join(frontendDirOf(outRoot, frontendKey), RECORD_FILE)
  return fs.existsSync(file)
    ? JSON.parse(fs.readFileSync(file, 'utf8'))
    : undefined
}

const writeRecord = (outRoot, frontendKey, record) => {
  const dir = frontendDirOf(outRoot, frontendKey)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(
    path.join(dir, RECORD_FILE),
    `${JSON.stringify(record, null, 2)}\n`
  )
}

const readFrontendPart = async (context, frontendKey, commit) => ({
  commit,
  files: await readAtCommit({
    frontendKey,
    cloneUrl: frontendOf(context.registry, frontendKey).cloneUrl,
    commit,
    cacheRoot: context.cacheRoot,
    distUrl: context.distUrl
  })
})

const readSetPart = async (context, frontendKey, setId, choice) => ({
  commit: choice.pin,
  source: choice.source,
  files: await readAtCommit({
    frontendKey,
    cloneUrl: frontendOf(context.registry, frontendKey).cloneUrl,
    commit: choice.pin,
    setId,
    cacheRoot: context.cacheRoot,
    distUrl: context.distUrl
  })
})

const writeFiles = (dir, files) => {
  for (const [file, text] of Object.entries(files)) {
    const target = path.join(dir, file)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, text)
  }
}

const writeFrontendPart = ({ frontendDir, record, part }) => {
  for (const file of record.frontend?.files ?? []) {
    fs.rmSync(path.join(frontendDir, file), { force: true })
  }
  writeFiles(frontendDir, part.files)
  return {
    ...record,
    frontend: { commit: part.commit, files: Object.keys(part.files).sort() }
  }
}

const writeSetPart = ({ frontendDir, record, setId, part }) => {
  const setDir = path.join(frontendDir, setId)
  fs.rmSync(setDir, { recursive: true, force: true })
  writeFiles(setDir, part.files)
  return {
    ...record,
    sets: {
      ...record.sets,
      [setId]: {
        commit: part.commit,
        source: part.source,
        files: Object.keys(part.files).sort(),
        exampleNotification: part.files[EXAMPLE_NOTIFICATION]
          ? EXAMPLE_NOTIFICATION
          : null
      }
    }
  }
}

const applyParts = ({
  outRoot,
  frontendKey,
  cloneUrl,
  frontendPart,
  setParts
}) => {
  const frontendDir = frontendDirOf(outRoot, frontendKey)
  fs.mkdirSync(frontendDir, { recursive: true })
  const earlier = readRecord(outRoot, frontendKey)
  let record = {
    cloneUrl,
    frontend: earlier?.frontend,
    sets: earlier?.sets ?? {}
  }
  if (frontendPart) {
    record = writeFrontendPart({ frontendDir, record, part: frontendPart })
  }
  for (const { setId, part } of setParts) {
    record = writeSetPart({ frontendDir, record, setId, part })
  }
  writeRecord(outRoot, frontendKey, record)
}

const planFrontend = async (context, frontendKey) => {
  const { cloneUrl, sets } = frontendOf(context.registry, frontendKey)
  const frontendPart = await readFrontendPart(
    context,
    frontendKey,
    headOf(cloneUrl, 'main')
  )
  const setParts = []
  for (const setId of Object.keys(sets)) {
    const choice = chooseOverlayPin({ cloneUrl, set: sets[setId] })
    if (choice.source !== 'main') {
      context.print(
        `${setId}: read at ${choice.pin} from ${choice.source}. ${choice.reason}`
      )
    }
    setParts.push({
      setId,
      part: await readSetPart(context, frontendKey, setId, choice)
    })
  }
  return { frontendKey, cloneUrl, frontendPart, setParts }
}

const withDefaults = ({
  registry,
  outRoot = DATA_ROOT,
  cacheRoot,
  distUrl,
  print = console.log
}) => ({ registry, outRoot, cacheRoot, distUrl, print })

const syncAll = async (options) => {
  const context = withDefaults(options)
  const plans = []
  for (const frontendKey of Object.keys(context.registry.frontends)) {
    plans.push(await planFrontend(context, frontendKey))
  }
  for (const plan of plans) {
    applyParts({ outRoot: context.outRoot, ...plan })
  }
}

const syncOneSet = async ({ frontendKey, setId, choice, ...options }) => {
  const context = withDefaults(options)
  try {
    const setPart = await readSetPart(context, frontendKey, setId, choice)
    const frontendPart =
      choice.source === 'main'
        ? await readFrontendPart(context, frontendKey, choice.pin)
        : undefined
    applyParts({
      outRoot: context.outRoot,
      frontendKey,
      cloneUrl: frontendOf(context.registry, frontendKey).cloneUrl,
      frontendPart,
      setParts: [{ setId, part: setPart }]
    })
    return { synced: true }
  } catch (failure) {
    return { synced: false, failure }
  }
}

const filesRecordedFor = async (context, frontendKey, record) => {
  const expected = {
    ...(await readFrontendPart(context, frontendKey, record.frontend.commit))
      .files
  }
  for (const [setId, entry] of Object.entries(record.sets)) {
    const part = await readSetPart(context, frontendKey, setId, {
      pin: entry.commit,
      source: entry.source
    })
    for (const [file, text] of Object.entries(part.files)) {
      expected[`${setId}/${file}`] = text
    }
  }
  return expected
}

const differencesIn = ({ expected, actual, frontendKey }) =>
  [...new Set([...Object.keys(expected), ...Object.keys(actual)])]
    .filter((file) => expected[file] !== actual[file])
    .sort()
    .map((file) => `app/data/${frontendKey}/${file}`)

const filesOnDiskWithoutRecord = (frontendDir) =>
  Object.fromEntries(
    Object.entries(filesUnder(frontendDir)).filter(
      ([file]) => file !== RECORD_FILE
    )
  )

const checkSync = async (options) => {
  const context = withDefaults(options)
  const differences = []
  for (const frontendKey of Object.keys(context.registry.frontends)) {
    const record = readRecord(context.outRoot, frontendKey)
    if (!record) {
      differences.push(`app/data/${frontendKey}/${RECORD_FILE}`)
      continue
    }
    differences.push(
      ...differencesIn({
        expected: await filesRecordedFor(context, frontendKey, record),
        actual: filesOnDiskWithoutRecord(
          frontendDirOf(context.outRoot, frontendKey)
        ),
        frontendKey
      })
    )
  }
  return differences
}

const exampleNotificationFileOf = ({
  registry,
  frontendKey,
  setId,
  outRoot = DATA_ROOT
}) => {
  const synced = readRecord(outRoot, frontendKey)?.sets?.[setId]
    ?.exampleNotification
  return synced
    ? path.join(frontendDirOf(outRoot, frontendKey), setId, synced)
    : keptExampleNotificationOf(registry, frontendKey, setId)
}

const commitsRead = (outRoot, registry) =>
  Object.keys(registry.frontends).flatMap((frontendKey) => {
    const record = readRecord(outRoot, frontendKey)
    return record
      ? [
          `${frontendKey} ${record.frontend.commit}`,
          ...Object.entries(record.sets).map(
            ([setId, entry]) => `${setId} ${entry.commit} (${entry.source})`
          )
        ]
      : []
  })

module.exports = {
  DATA_ROOT,
  RECORD_FILE,
  syncAll,
  syncOneSet,
  checkSync,
  readRecord,
  exampleNotificationFileOf,
  commitsRead
}
