const path = require('path')

const REGISTRY_FILE = path.join(
  __dirname,
  '..',
  '..',
  'config',
  'real-frontends.json'
)

const readRegistry = () => require(REGISTRY_FILE)

const frontendOf = (registry, frontendKey) => registry.frontends[frontendKey]

const setOf = (registry, frontendKey, setId) =>
  frontendOf(registry, frontendKey)?.sets[setId]

const frontendKeyOfSet = (registry, setId) =>
  Object.keys(registry.frontends).find(
    (frontendKey) => setOf(registry, frontendKey, setId) !== undefined
  )

const normalGetBranchesOf = (registry, frontendKey, setId) =>
  setOf(registry, frontendKey, setId)?.normalGetBranches ?? []

const hubOf = (registry, frontendKey, setId) =>
  setOf(registry, frontendKey, setId)?.hub ?? {
    id: 'hub',
    slug: '',
    location: 'notification'
  }

const smokeOf = (registry, frontendKey, setId) =>
  setOf(registry, frontendKey, setId)?.smoke

const keptFileOf = (registry, frontendKey, setId, key) => {
  const kept = setOf(registry, frontendKey, setId)?.[key]
  return kept ? path.join(__dirname, kept) : undefined
}

const keptExampleNotificationOf = (registry, frontendKey, setId) =>
  keptFileOf(registry, frontendKey, setId, 'keptExampleNotification')

const isLiveDataPage = (registry, frontendKey, setId, pageId) =>
  (setOf(registry, frontendKey, setId)?.liveDataPages ?? []).includes(pageId) ||
  pageId === hubOf(registry, frontendKey, setId).id

module.exports = {
  readRegistry,
  frontendOf,
  setOf,
  frontendKeyOfSet,
  normalGetBranchesOf,
  isLiveDataPage,
  hubOf,
  smokeOf,
  keptFileOf,
  keptExampleNotificationOf
}
