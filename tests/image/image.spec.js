const { execFileSync } = require('child_process')
const { test, expect, request } = require('@playwright/test')

const container = () => process.env.IMAGE_CONTAINER

const inContainer = (...command) =>
  execFileSync('docker', ['exec', container(), ...command], {
    encoding: 'utf8'
  }).trim()

const runtimeRecord = () =>
  JSON.parse(inContainer('cat', '/home/node/.real-frontends/runtime.json'))

const connectionResult = (address, port) =>
  inContainer(
    'node',
    '-e',
    `require('net').connect(${port}, '${address}').on('connect', () => { console.log('connected'); process.exit(0) }).on('error', () => { console.log('refused'); process.exit(0) })`
  )

test('opens a real plants journey page through the light tool with the password', async ({
  page
}) => {
  await page.goto('/manage-prototype/password')
  await page.getByLabel('Password').fill(process.env.PROTOTYPE_TEST_PASSWORD)
  await page.getByRole('button', { name: 'Continue' }).click()

  await page.goto('/high-risk-plants')
  await page.goto('/auth/stub-sign-in')

  await expect(page).toHaveURL(/\/high-risk-plants(\/|$)/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})

test('refuses a connection to each real frontend port on the container address', async () => {
  const address = inContainer('hostname', '-i').split(/\s+/)[0]

  for (const overlay of runtimeRecord().overlays.filter(
    (entry) => !entry.error
  )) {
    expect(connectionResult(address, overlay.port), overlay.id).toBe('refused')
    expect(connectionResult('127.0.0.1', overlay.port), overlay.id).toBe(
      'connected'
    )
  }
})

test('asks a request with no password for the password', async ({
  baseURL
}) => {
  const anonymous = await request.newContext({ baseURL })

  for (const path of ['/high-risk-plants', '/auth/stub-sign-in']) {
    const response = await anonymous.get(path, { maxRedirects: 0 })
    expect(response.status(), path).toBe(302)
    expect(response.headers().location, path).toMatch(
      /^\/manage-prototype\/password/
    )
  }
})
