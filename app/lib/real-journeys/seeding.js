const { execFile } = require('child_process')
const path = require('path')
const { promisify } = require('util')
const { sessionCookieNameOf } = require('./frontend-environment')
const { readRegistry, setOf, frontendKeyOfSet } = require('./registry')

const execFileAsync = promisify(execFile)

const RUNNER = path.join(__dirname, 'seeding-runner.mjs')

const cookiesOfHeader = (cookieHeader = '') =>
  cookieHeader
    .split(';')
    .map((pair) => pair.trim())
    .filter(Boolean)
    .map((pair) => ({
      name: pair.slice(0, pair.indexOf('=')),
      value: pair.slice(pair.indexOf('=') + 1)
    }))

const lighthouseFile = (overlay, name) =>
  path.join(overlay.checkoutDir, 'scripts', 'lighthouse', name)

const seederFileOf = (overlay) => {
  const registry = readRegistry()
  const keptSeeder = setOf(
    registry,
    frontendKeyOfSet(registry, overlay.set),
    overlay.set
  )?.keptSeeder
  return keptSeeder
    ? path.join(__dirname, keptSeeder)
    : lighthouseFile(overlay, 'seed-notification.js')
}

const jobOf = (overlay, cookieHeader) => ({
  baseUrl: `http://127.0.0.1:${overlay.port}`,
  cookies: cookiesOfHeader(cookieHeader),
  sessionCookieName: sessionCookieNameOf(overlay),
  seederFile: seederFileOf(overlay),
  clientFile: lighthouseFile(overlay, 'journey-client.js')
})

const outcomeOf = (output) => JSON.parse(output)

const seedExamples = async ({ overlay, cookieHeader }) => {
  try {
    const { stdout } = await execFileAsync(
      overlay.nodeBin,
      [RUNNER, JSON.stringify(jobOf(overlay, cookieHeader))],
      { cwd: overlay.checkoutDir, maxBuffer: 10 * 1024 * 1024 }
    )
    const outcome = outcomeOf(stdout)
    console.log(
      `Seeded ${outcome.seeded.map(({ name }) => name).join(', ')} for overlay ${overlay.id}`
    )
    return outcome
  } catch (error) {
    if (!error.stdout) {
      console.warn(`Seeding overlay ${overlay.id} did not run`, error)
      throw error
    }
    const outcome = outcomeOf(error.stdout)
    console.warn(
      `Seeding overlay ${overlay.id} failed: ${outcome.failure}`,
      error
    )
    return outcome
  }
}

module.exports = { seedExamples, cookiesOfHeader, seederFileOf }
