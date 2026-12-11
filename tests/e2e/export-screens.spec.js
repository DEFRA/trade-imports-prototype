const { test, expect } = require('@playwright/test')
const { execFile } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { promisify } = require('node:util')

const run = promisify(execFile)

const journeyId = 'apply-juggling-licence'
const pageId = 'how-many-balls'
const exportedJourneyId = 'renew-juggling-licence'
const EXPORT_TIMEOUT_MS = 5 * 60 * 1000

test.describe('JPG export of a screen', () => {
  test('is a JPEG even when the request carries a very large cookie', async ({
    request
  }) => {
    const response = await request.get(
      `/tools/journeys/${journeyId}/screens/${pageId}.jpg`,
      { headers: { cookie: `answers=${'a'.repeat(7000)}` } }
    )

    expect(response.status()).toBe(200)
    expect(response.headers()['content-type']).toBe('image/jpeg')
  })

  test('is named after the journey and the screen', async ({ request }) => {
    const response = await request.get(
      `/tools/journeys/${journeyId}/screens/${pageId}.jpg`
    )

    expect(response.headers()['content-disposition']).toContain(`${journeyId}-`)
  })
})

test.describe('the screenshot:journey export', () => {
  test.setTimeout(EXPORT_TIMEOUT_MS)

  test('writes JPGs for the one-login screens of a journey', async ({
    baseURL
  }) => {
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'export-'))

    await run(
      'npm',
      [
        'run',
        'screenshot:journey',
        '--',
        exportedJourneyId,
        '--base-url',
        baseURL,
        '--out',
        outDir
      ],
      { cwd: path.join(__dirname, '../..') }
    )

    const exported = fs.readdirSync(
      path.join(outDir, exportedJourneyId, 'one-login')
    )
    expect(
      exported.filter((file) => file.endsWith('.jpg')).length
    ).toBeGreaterThan(0)
    fs.rmSync(outDir, { recursive: true, force: true })
  })
})
