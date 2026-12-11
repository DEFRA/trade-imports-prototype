const { execFileSync, spawnSync } = require('child_process')
const fs = require('fs')
const path = require('path')

const CLI = path.join('node_modules', '@playwright', 'test', 'cli.js')

const playwrightVersionOf = (checkoutDir) =>
  JSON.parse(
    fs.readFileSync(
      path.join(
        checkoutDir,
        'node_modules',
        '@playwright',
        'test',
        'package.json'
      ),
      'utf8'
    )
  ).version

const browsersPathFor = (cacheRoot, version) =>
  path.join(cacheRoot, 'playwright-browsers', version)

const installChromium = ({ checkoutDir, nodeBin, browsersPath }) =>
  execFileSync(nodeBin, [CLI, 'install', 'chromium'], {
    cwd: checkoutDir,
    stdio: 'pipe',
    env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: browsersPath }
  })

/**
 * Runs one spec of a checkout with that checkout's own Playwright and its own
 * browser, installed into a folder named by the checkout's Playwright version.
 * Returns the exit status, the output, the version and the browsers folder.
 */
const runCheckoutSpec = ({
  checkoutDir,
  nodeBin,
  cacheRoot,
  configFile,
  specFile,
  titleFilter,
  env
}) => {
  const version = playwrightVersionOf(checkoutDir)
  const browsersPath = browsersPathFor(cacheRoot, version)
  installChromium({ checkoutDir, nodeBin, browsersPath })
  const titleArguments = titleFilter ? ['-g', titleFilter] : []
  const result = spawnSync(
    nodeBin,
    [CLI, 'test', '--config', configFile, specFile, ...titleArguments],
    {
      cwd: checkoutDir,
      encoding: 'utf8',
      env: {
        ...process.env,
        ...env,
        PLAYWRIGHT_BROWSERS_PATH: browsersPath,
        CHECKOUT_TEST_DIR: checkoutDir
      }
    }
  )
  return {
    status: result.status,
    output: `${result.stdout}${result.stderr}`,
    version,
    browsersPath
  }
}

module.exports = { runCheckoutSpec, playwrightVersionOf, browsersPathFor }
