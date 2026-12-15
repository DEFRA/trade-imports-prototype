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

module.exports = { readRegistry, frontendOf }
