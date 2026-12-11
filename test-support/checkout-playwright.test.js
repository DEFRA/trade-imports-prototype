import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect, afterEach } from 'vitest'

const { trackTempDirs } = require('./content-folder')
const { runCheckoutSpec, browsersPathFor } = require('./checkout-playwright')

const CALLS_FILE = 'playwright-calls.jsonl'
const { tempDir, removeAll } = trackTempDirs()

const checkoutWithFakePlaywright = (version) => {
  const checkoutDir = tempDir('checkout')
  const packageDir = path.join(
    checkoutDir,
    'node_modules',
    '@playwright',
    'test'
  )
  fs.mkdirSync(packageDir, { recursive: true })
  fs.writeFileSync(
    path.join(packageDir, 'package.json'),
    JSON.stringify({ name: '@playwright/test', version })
  )
  fs.writeFileSync(
    path.join(packageDir, 'cli.js'),
    `require('node:fs').appendFileSync(
      ${JSON.stringify(path.join(checkoutDir, CALLS_FILE))},
      JSON.stringify({
        args: process.argv.slice(2),
        browsersPath: process.env.PLAYWRIGHT_BROWSERS_PATH,
        url: process.env.LIGHT_TOOL_URL
      }) + '\\n'
    )`
  )
  return checkoutDir
}

const callsOf = (checkoutDir) =>
  fs
    .readFileSync(path.join(checkoutDir, CALLS_FILE), 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line))

afterEach(removeAll)

describe('#runCheckoutSpec', { timeout: 30000 }, () => {
  it('installs Chromium, then runs the spec, both with a browsers folder named by the checkout Playwright version', () => {
    const checkoutDir = checkoutWithFakePlaywright('9.9.9')
    const cacheRoot = tempDir('cache')
    const browsersPath = browsersPathFor(cacheRoot, '9.9.9')

    const run = runCheckoutSpec({
      checkoutDir,
      nodeBin: process.execPath,
      cacheRoot,
      configFile: '/config.js',
      specFile: 'smoke.fit.spec.js',
      env: { LIGHT_TOOL_URL: 'http://light-tool' }
    })

    expect(run.version).toBe('9.9.9')
    expect(run.browsersPath).toBe(browsersPath)
    const [install, test] = callsOf(checkoutDir)
    expect(install.args).toEqual(['install', 'chromium'])
    expect(install.browsersPath).toBe(browsersPath)
    expect(test).toEqual({
      args: ['test', '--config', '/config.js', 'smoke.fit.spec.js'],
      browsersPath,
      url: 'http://light-tool'
    })
  })
})
